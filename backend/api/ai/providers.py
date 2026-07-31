"""
api/ai/providers.py — model providers.

A provider turns (messages, system, tools) into a stream of normalised events
that the agent loop consumes. Two events are emitted:

    {"type": "text_delta", "text": "..."}          incremental assistant text
    {"type": "message", "message": {               the final assistant turn
        "role": "assistant",
        "content": [ <content blocks> ],           text + tool_use blocks
        "stop_reason": "end_turn" | "tool_use",
    }}

``content`` uses Anthropic's block shape so it can be appended straight back
into the message history for the next iteration.

AnthropicProvider talks to the real Claude streaming Messages API.
OpenAIProvider talks to the OpenAI Chat Completions API (and any
OpenAI-compatible server via OPENAI_BASE_URL), translating between OpenAI's
tool-call format and the Anthropic block shape the agent loop expects — so the
agent loop itself is provider-agnostic. FakeProvider is a deterministic offline
stand-in (used when no key is configured) so the endpoint — and the curl SSE
test — works without network or credentials, while still exercising the full
tool loop and staying grounded in real tool results.

Which provider is used is decided by ``build_provider()``: the AI_PROVIDER
setting picks the family, and the matching key must be present.
"""

from __future__ import annotations

import json

from django.conf import settings


DEFAULT_MODEL = 'claude-3-5-sonnet-latest'
DEFAULT_OPENAI_MODEL = 'gpt-5.6-terra'
MAX_TOKENS = 1024


class Provider:
    """Interface: yield normalised streaming events."""

    def stream(self, messages, system, tools):  # pragma: no cover - interface
        raise NotImplementedError


# ── Anthropic (real) ───────────────────────────────────────────────────────────

class AnthropicProvider(Provider):
    """Streaming Claude Messages API with tool support."""

    def __init__(self, api_key: str, model: str | None = None, max_tokens: int = MAX_TOKENS):
        if not api_key:
            raise ValueError("AnthropicProvider requires an API key")
        self.api_key = api_key
        self.model = model or getattr(settings, 'ANTHROPIC_MODEL', DEFAULT_MODEL)
        self.max_tokens = max_tokens

    def stream(self, messages, system, tools):
        import anthropic

        client = anthropic.Anthropic(api_key=self.api_key)

        kwargs = {
            'model': self.model,
            'max_tokens': self.max_tokens,
            'system': system,
            'messages': messages,
        }
        if tools:
            kwargs['tools'] = tools

        with client.messages.stream(**kwargs) as stream:
            for event in stream:
                if (event.type == 'content_block_delta'
                        and getattr(event.delta, 'type', None) == 'text_delta'):
                    yield {'type': 'text_delta', 'text': event.delta.text}
            final = stream.get_final_message()

        yield {
            'type': 'message',
            'message': {
                'role': 'assistant',
                'content': [block.model_dump() for block in final.content],
                'stop_reason': final.stop_reason,
            },
        }

        usage = getattr(final, 'usage', None)
        yield {
            'type': 'usage',
            'input_tokens': getattr(usage, 'input_tokens', 0) or 0,
            'output_tokens': getattr(usage, 'output_tokens', 0) or 0,
            'model': self.model,
        }


# ── OpenAI (real) ──────────────────────────────────────────────────────────────
#
# Chat Completions rather than the Responses API: it is the stable, widely
# implemented protocol, so the same code also drives Azure OpenAI, OpenRouter,
# LM Studio and Ollama's /v1 shim by changing OPENAI_BASE_URL.
#
# Requires a pay-as-you-go key from platform.openai.com. A ChatGPT Plus/Pro
# subscription is a separate product and does NOT grant API access.

def _tools_to_openai(tools):
    """Anthropic tool schemas → OpenAI function-tool schemas."""
    return [
        {
            'type': 'function',
            'function': {
                'name': t['name'],
                'description': t.get('description', ''),
                'parameters': t.get('input_schema', {'type': 'object', 'properties': {}}),
            },
        }
        for t in (tools or [])
    ]


def _messages_to_openai(messages, system):
    """
    Anthropic-shaped history → OpenAI chat messages.

    Anthropic keeps tool results inside a user message's content blocks; OpenAI
    needs them as separate {"role": "tool", "tool_call_id": ...} messages, and
    assistant tool requests as a ``tool_calls`` array. This maps between them.
    """
    out = [{'role': 'system', 'content': system}]

    for msg in messages:
        role = msg.get('role')
        content = msg.get('content')

        if isinstance(content, str):
            out.append({'role': role, 'content': content})
            continue

        if not isinstance(content, list):
            continue

        if role == 'assistant':
            text_parts, tool_calls = [], []
            for block in content:
                if not isinstance(block, dict):
                    continue
                if block.get('type') == 'text':
                    text_parts.append(block.get('text', ''))
                elif block.get('type') == 'tool_use':
                    tool_calls.append({
                        'id': block.get('id'),
                        'type': 'function',
                        'function': {
                            'name': block.get('name'),
                            'arguments': json.dumps(block.get('input') or {}),
                        },
                    })
            entry = {'role': 'assistant', 'content': ''.join(text_parts) or None}
            if tool_calls:
                entry['tool_calls'] = tool_calls
            out.append(entry)
            continue

        # user turn: tool_result blocks become individual tool messages
        text_parts = []
        for block in content:
            if not isinstance(block, dict):
                continue
            if block.get('type') == 'tool_result':
                raw = block.get('content')
                out.append({
                    'role': 'tool',
                    'tool_call_id': block.get('tool_use_id'),
                    'content': raw if isinstance(raw, str) else json.dumps(raw, default=str),
                })
            elif block.get('type') == 'text':
                text_parts.append(block.get('text', ''))
        if text_parts:
            out.append({'role': 'user', 'content': ''.join(text_parts)})

    return out


class OpenAIProvider(Provider):
    """Streaming OpenAI Chat Completions with tool support."""

    def __init__(self, api_key: str, model: str | None = None,
                 base_url: str | None = None, max_tokens: int = MAX_TOKENS):
        if not api_key:
            raise ValueError("OpenAIProvider requires an API key")
        self.api_key = api_key
        self.model = model or getattr(settings, 'OPENAI_MODEL', DEFAULT_OPENAI_MODEL)
        self.base_url = base_url or getattr(settings, 'OPENAI_BASE_URL', '') or None
        self.max_tokens = max_tokens

    def _client(self):
        from openai import OpenAI
        return OpenAI(api_key=self.api_key, base_url=self.base_url)

    def stream(self, messages, system, tools):
        kwargs = {
            'model': self.model,
            'messages': _messages_to_openai(messages, system),
            'max_completion_tokens': self.max_tokens,
            'stream': True,
            'stream_options': {'include_usage': True},
        }
        if tools:
            kwargs['tools'] = _tools_to_openai(tools)

        text_parts = []
        calls = {}          # index → {id, name, arguments}
        finish_reason = None
        usage = None

        for chunk in self._client().chat.completions.create(**kwargs):
            if getattr(chunk, 'usage', None):
                usage = chunk.usage
            if not chunk.choices:
                continue
            choice = chunk.choices[0]
            delta = choice.delta

            text = getattr(delta, 'content', None)
            if text:
                text_parts.append(text)
                yield {'type': 'text_delta', 'text': text}

            for call in (getattr(delta, 'tool_calls', None) or []):
                slot = calls.setdefault(call.index, {'id': None, 'name': '', 'arguments': ''})
                if call.id:
                    slot['id'] = call.id
                fn = getattr(call, 'function', None)
                if fn is not None:
                    if getattr(fn, 'name', None):
                        slot['name'] = fn.name
                    if getattr(fn, 'arguments', None):
                        slot['arguments'] += fn.arguments

            if choice.finish_reason:
                finish_reason = choice.finish_reason

        # Rebuild the turn in Anthropic block shape for the agent loop.
        content = []
        joined = ''.join(text_parts)
        if joined:
            content.append({'type': 'text', 'text': joined})
        for _, call in sorted(calls.items()):
            try:
                parsed = json.loads(call['arguments'] or '{}')
            except json.JSONDecodeError:
                parsed = {}
            content.append({
                'type': 'tool_use',
                'id': call['id'] or f"call_{call['name']}",
                'name': call['name'],
                'input': parsed,
            })

        yield {
            'type': 'message',
            'message': {
                'role': 'assistant',
                'content': content,
                'stop_reason': 'tool_use' if calls else 'end_turn',
            },
        }

        yield {
            'type': 'usage',
            'input_tokens': getattr(usage, 'prompt_tokens', 0) or 0,
            'output_tokens': getattr(usage, 'completion_tokens', 0) or 0,
            'model': self.model,
        }
        _ = finish_reason  # kept for debugging; tool presence decides stop_reason


# ── Fake (offline / no key) ────────────────────────────────────────────────────

class FakeProvider(Provider):
    """
    Deterministic offline provider.

    Turn 1 (no tool result yet): streams a short intro and requests the
    ``daily_summary`` tool. Turn 2 (a tool_result is present): streams a coaching
    reply built *only* from the numbers in that tool result — never invented.
    """

    def stream(self, messages, system, tools):
        tool_result = _last_tool_result(messages)
        input_tokens = _estimate_tokens(system) + _estimate_tokens(json.dumps(messages, default=str))

        if tool_result is None:
            intro = "Let me pull up your numbers first. "
            for piece in _chunk(intro):
                yield {'type': 'text_delta', 'text': piece}
            yield {
                'type': 'message',
                'message': {
                    'role': 'assistant',
                    'content': [
                        {'type': 'text', 'text': intro},
                        {'type': 'tool_use', 'id': 'fake_call_1',
                         'name': 'daily_summary', 'input': {}},
                    ],
                    'stop_reason': 'tool_use',
                },
            }
            yield {'type': 'usage', 'input_tokens': input_tokens,
                   'output_tokens': _estimate_tokens(intro), 'model': 'fake'}
            return

        reply = _coach_from_summary(tool_result)
        for piece in _chunk(reply):
            yield {'type': 'text_delta', 'text': piece}
        yield {
            'type': 'message',
            'message': {
                'role': 'assistant',
                'content': [{'type': 'text', 'text': reply}],
                'stop_reason': 'end_turn',
            },
        }
        yield {'type': 'usage', 'input_tokens': input_tokens,
               'output_tokens': _estimate_tokens(reply), 'model': 'fake'}


def _last_tool_result(messages):
    """Return the parsed content of the most recent tool_result block, if any."""
    for msg in reversed(messages):
        content = msg.get('content') if isinstance(msg, dict) else None
        if isinstance(content, list):
            for block in content:
                if isinstance(block, dict) and block.get('type') == 'tool_result':
                    raw = block.get('content')
                    if isinstance(raw, str):
                        try:
                            return json.loads(raw)
                        except json.JSONDecodeError:
                            return {}
                    return raw or {}
    return None


def _coach_from_summary(data: dict) -> str:
    """Build a grounded one-liner from a daily_summary result (no invented stats)."""
    if not isinstance(data, dict) or data.get('total_tasks', 0) == 0:
        return ("You have no tasks logged for that day, so there's nothing to score yet. "
                "Add a couple of deep-work blocks and I'll track your focus.")
    return (
        f"On {data.get('date')} your focus score is {data.get('focus_score')}/100. "
        f"You completed {data.get('done_tasks')} of {data.get('total_tasks')} tasks "
        f"({data.get('completion_rate')}%), including {data.get('deep_done')} of "
        f"{data.get('deep_tasks')} deep-work blocks, and logged "
        f"{data.get('deep_hours')}h of focus across {data.get('pomodoros')} pomodoros. "
        "Protect one more deep block tomorrow to push the score up."
    )


def _chunk(text: str, size: int = 24):
    """Split text so the fake stream arrives in several deltas, like a real one."""
    for i in range(0, len(text), size):
        yield text[i:i + size]


def _estimate_tokens(text: str) -> int:
    """Rough token estimate (~4 chars/token) for the offline provider."""
    return max(1, len(text or '') // 4)


# ── factory ────────────────────────────────────────────────────────────────────

def build_provider() -> Provider:
    """
    Pick a provider from settings.

    AI_PROVIDER selects the family ('claude'/'anthropic' or 'openai'); the
    matching key must be set. When the selected provider has no key, fall back to
    the other one if it is configured, and finally to the offline FakeProvider so
    the endpoint always works in dev without credentials.
    """
    preferred = (getattr(settings, 'AI_PROVIDER', '') or '').lower()
    anthropic_key = getattr(settings, 'ANTHROPIC_API_KEY', '')
    openai_key = getattr(settings, 'OPENAI_API_KEY', '')

    order = ['openai', 'anthropic'] if preferred == 'openai' else ['anthropic', 'openai']
    for family in order:
        if family == 'anthropic' and anthropic_key:
            return AnthropicProvider(api_key=anthropic_key)
        if family == 'openai' and openai_key:
            return OpenAIProvider(api_key=openai_key)

    return FakeProvider()
