"""
api/ai/agent.py — the coaching agent loop.

``run_agent(user, messages)`` drives a tool-using conversation and yields a
stream of events for the SSE endpoint:

    {"type": "text",        "text": "..."}                 assistant text delta
    {"type": "tool_call",   "name": "...", "input": {...}} model is calling a tool
    {"type": "tool_result", "name": "...", "ok": bool}     tool finished
    {"type": "error",       "message": "..."}              something went wrong
    {"type": "done"}                                       end of turn

Each iteration: call the model with the tool schemas, forward text deltas,
execute any requested tools (scoped to ``user`` via tools.execute_tool), append
the tool results, and repeat — up to MAX_ITERATIONS. The model is instructed to
ground every statistic in tool results and never invent numbers.
"""

from __future__ import annotations

import json

from .providers import build_provider
from .tools import TOOL_SCHEMAS, execute_tool, UnknownToolError

MAX_ITERATIONS = 5

SYSTEM_PROMPT = """\
You are the productivity coach inside a deep-work planner app. You help the user \
reflect on their focus, deep-work habits, and task completion, and you suggest \
concrete, encouraging next steps.

Grounding rules — these are strict:
- You have NO knowledge of the user's data except what the tools return. Call the \
tools to get real numbers before making any claim about the user's tasks, focus \
score, sessions, habits, or trends.
- NEVER invent, estimate, or guess a statistic. Every number you state must come \
from a tool result in this conversation. If you haven't fetched it, fetch it.
- If the tools show no data for what the user asked about, say so plainly rather \
than filling the gap.
- Prefer calling a tool over asking the user for numbers they've already logged.

Style: warm, direct, and practical. Keep replies short. Reference the specific \
numbers you retrieved, then give at most one or two actionable suggestions. Dates \
are YYYY-MM-DD; "today" is fine to pass as an omitted date argument.\
"""


def _normalise_history(messages):
    """
    Accept the client's message history and return a clean list for the model.

    The client sends [{"role": "user"|"assistant", "content": "..."}]. We keep
    only those roles and coerce content to Anthropic's expected shape (a string
    is fine). Anything malformed is dropped so a bad client can't wedge the loop.
    """
    clean = []
    for msg in messages or []:
        if not isinstance(msg, dict):
            continue
        role = msg.get('role')
        content = msg.get('content')
        if role not in ('user', 'assistant'):
            continue
        if content is None:
            continue
        clean.append({'role': role, 'content': content})
    return clean


def run_agent(user, messages):
    """
    Run the coaching agent for ``user`` over the given message history.

    Yields event dicts (see module docstring). This is a synchronous generator;
    tool calls hit the ORM directly, which is correct under the WSGI dev/prod
    server the project runs on.
    """
    history = _normalise_history(messages)
    if not history:
        yield {'type': 'error', 'message': 'messages must contain at least one user message'}
        yield {'type': 'done'}
        return

    try:
        provider = build_provider()
    except Exception as e:
        yield {'type': 'error', 'message': f'AI provider unavailable: {e}'}
        yield {'type': 'done'}
        return

    for _ in range(MAX_ITERATIONS):
        assistant_message = None
        try:
            for event in provider.stream(history, SYSTEM_PROMPT, TOOL_SCHEMAS):
                if event['type'] == 'text_delta':
                    yield {'type': 'text', 'text': event['text']}
                elif event['type'] == 'message':
                    assistant_message = event['message']
                elif event['type'] == 'usage':
                    # Forward token usage so the caller can log it; not part of
                    # the client-facing SSE contract (the view filters it out).
                    yield {
                        'type': 'usage',
                        'input_tokens': event.get('input_tokens', 0),
                        'output_tokens': event.get('output_tokens', 0),
                        'model': event.get('model'),
                    }
        except Exception as e:
            yield {'type': 'error', 'message': f'model error: {e}'}
            break

        if assistant_message is None:
            yield {'type': 'error', 'message': 'model returned no message'}
            break

        # Record the assistant turn (text + any tool_use blocks).
        history.append({'role': 'assistant', 'content': assistant_message['content']})

        if assistant_message.get('stop_reason') != 'tool_use':
            break  # normal end of turn

        # Execute every tool the model asked for and feed the results back.
        tool_results = []
        for block in assistant_message['content']:
            if not (isinstance(block, dict) and block.get('type') == 'tool_use'):
                continue
            name = block.get('name')
            tool_input = block.get('input') or {}
            yield {'type': 'tool_call', 'name': name, 'input': tool_input}

            try:
                result = execute_tool(user, name, tool_input)
                ok = 'error' not in result
            except UnknownToolError as e:
                result = {'error': str(e)}
                ok = False

            yield {'type': 'tool_result', 'name': name, 'ok': ok}
            tool_results.append({
                'type': 'tool_result',
                'tool_use_id': block.get('id'),
                'content': json.dumps(result),
            })

        if not tool_results:
            break  # stop_reason said tool_use but no tool blocks — avoid a spin
        history.append({'role': 'user', 'content': tool_results})
    else:
        # Loop exhausted without a natural end_turn.
        yield {'type': 'error', 'message': f'stopped after {MAX_ITERATIONS} tool iterations'}

    yield {'type': 'done'}


def run_agent_text(user, messages):
    """
    Run the agent to completion and collect the result (non-streaming).

    Used by the insight endpoint. Returns:
        {"text": str, "usage": {input_tokens, output_tokens, model}, "error": str|None}
    """
    parts = []
    usage = {'input_tokens': 0, 'output_tokens': 0, 'model': None}
    error = None

    for event in run_agent(user, messages):
        etype = event.get('type')
        if etype == 'text':
            parts.append(event.get('text', ''))
        elif etype == 'usage':
            usage['input_tokens'] += event.get('input_tokens', 0) or 0
            usage['output_tokens'] += event.get('output_tokens', 0) or 0
            usage['model'] = event.get('model') or usage['model']
        elif etype == 'error':
            error = event.get('message')

    return {'text': ''.join(parts).strip(), 'usage': usage, 'error': error}
