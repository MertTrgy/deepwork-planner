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

AnthropicProvider talks to the real Claude streaming Messages API. FakeProvider
is a deterministic offline stand-in (used when ANTHROPIC_API_KEY is unset) so the
endpoint — and the curl SSE test — works without network or credentials, while
still exercising the full tool loop and staying grounded in real tool results.
"""

from __future__ import annotations

import json

from django.conf import settings


DEFAULT_MODEL = 'claude-3-5-sonnet-latest'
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
    Pick a provider from settings: real Anthropic when ANTHROPIC_API_KEY is set,
    otherwise the offline FakeProvider so the endpoint always works in dev.
    """
    api_key = getattr(settings, 'ANTHROPIC_API_KEY', '')
    if api_key:
        return AnthropicProvider(api_key=api_key)
    return FakeProvider()
