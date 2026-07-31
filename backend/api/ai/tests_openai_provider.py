"""
Tests for OpenAIProvider — the translation between OpenAI's Chat Completions
format and the Anthropic block shape the agent loop expects.

Hermetic: a stub client replaces the OpenAI SDK, so no key, network, or billing
is involved. What is verified here is the wiring that would otherwise only break
in production: tool schemas, message translation both ways, streamed tool-call
assembly, and provider selection.
"""

import json
from types import SimpleNamespace
from unittest.mock import patch

from django.test import SimpleTestCase, override_settings

from api.ai.providers import (
    AnthropicProvider,
    FakeProvider,
    OpenAIProvider,
    _messages_to_openai,
    _tools_to_openai,
    build_provider,
)


# ── stub streaming chunks ─────────────────────────────────────────────────────

def _chunk(content=None, tool_calls=None, finish_reason=None, usage=None):
    delta = SimpleNamespace(content=content, tool_calls=tool_calls)
    choice = SimpleNamespace(delta=delta, finish_reason=finish_reason)
    return SimpleNamespace(choices=[choice], usage=usage)


def _usage_chunk(prompt, completion):
    return SimpleNamespace(
        choices=[],
        usage=SimpleNamespace(prompt_tokens=prompt, completion_tokens=completion),
    )


def _tool_call(index, cid=None, name=None, arguments=None):
    return SimpleNamespace(
        index=index,
        id=cid,
        function=SimpleNamespace(name=name, arguments=arguments),
    )


class StubCompletions:
    def __init__(self, chunks, recorder):
        self._chunks = chunks
        self._recorder = recorder

    def create(self, **kwargs):
        self._recorder.update(kwargs)
        return iter(self._chunks)


def stub_provider(chunks):
    """An OpenAIProvider whose client returns the given stream chunks."""
    provider = OpenAIProvider(api_key='sk-test', model='test-model')
    recorder = {}
    provider._client = lambda: SimpleNamespace(
        chat=SimpleNamespace(completions=StubCompletions(chunks, recorder))
    )
    provider.recorded = recorder
    return provider


TOOLS = [{
    'name': 'daily_summary',
    'description': 'Focus summary for a day.',
    'input_schema': {'type': 'object', 'properties': {'date': {'type': 'string'}}},
}]


# ── schema + message translation ──────────────────────────────────────────────

class TranslationTests(SimpleTestCase):
    def test_tool_schema_translation(self):
        out = _tools_to_openai(TOOLS)
        self.assertEqual(out[0]['type'], 'function')
        self.assertEqual(out[0]['function']['name'], 'daily_summary')
        self.assertEqual(out[0]['function']['parameters'], TOOLS[0]['input_schema'])

    def test_system_prompt_leads_the_message_list(self):
        out = _messages_to_openai([{'role': 'user', 'content': 'hi'}], 'SYS')
        self.assertEqual(out[0], {'role': 'system', 'content': 'SYS'})
        self.assertEqual(out[1], {'role': 'user', 'content': 'hi'})

    def test_assistant_tool_use_becomes_openai_tool_calls(self):
        history = [
            {'role': 'user', 'content': 'how was today?'},
            {'role': 'assistant', 'content': [
                {'type': 'text', 'text': 'Checking. '},
                {'type': 'tool_use', 'id': 'call_1', 'name': 'daily_summary',
                 'input': {'date': '2026-07-31'}},
            ]},
        ]
        out = _messages_to_openai(history, 'SYS')
        assistant = out[2]
        self.assertEqual(assistant['role'], 'assistant')
        self.assertEqual(assistant['content'], 'Checking. ')
        call = assistant['tool_calls'][0]
        self.assertEqual(call['id'], 'call_1')
        self.assertEqual(call['function']['name'], 'daily_summary')
        self.assertEqual(json.loads(call['function']['arguments']), {'date': '2026-07-31'})

    def test_tool_result_becomes_tool_role_message(self):
        history = [
            {'role': 'user', 'content': [
                {'type': 'tool_result', 'tool_use_id': 'call_1',
                 'content': json.dumps({'focus_score': 72})},
            ]},
        ]
        out = _messages_to_openai(history, 'SYS')
        self.assertEqual(out[1]['role'], 'tool')
        self.assertEqual(out[1]['tool_call_id'], 'call_1')
        self.assertEqual(json.loads(out[1]['content']), {'focus_score': 72})

    def test_non_string_tool_result_is_json_encoded(self):
        history = [{'role': 'user', 'content': [
            {'type': 'tool_result', 'tool_use_id': 'c1', 'content': {'a': 1}},
        ]}]
        out = _messages_to_openai(history, 'SYS')
        self.assertEqual(json.loads(out[1]['content']), {'a': 1})


# ── streaming ─────────────────────────────────────────────────────────────────

class StreamingTests(SimpleTestCase):
    def test_text_only_turn(self):
        provider = stub_provider([
            _chunk(content='Hello '),
            _chunk(content='there.'),
            _chunk(finish_reason='stop'),
            _usage_chunk(11, 4),
        ])
        events = list(provider.stream([{'role': 'user', 'content': 'hi'}], 'SYS', TOOLS))

        deltas = [e['text'] for e in events if e['type'] == 'text_delta']
        self.assertEqual(deltas, ['Hello ', 'there.'])

        message = next(e['message'] for e in events if e['type'] == 'message')
        self.assertEqual(message['stop_reason'], 'end_turn')
        self.assertEqual(message['content'], [{'type': 'text', 'text': 'Hello there.'}])

        usage = next(e for e in events if e['type'] == 'usage')
        self.assertEqual((usage['input_tokens'], usage['output_tokens']), (11, 4))
        self.assertEqual(usage['model'], 'test-model')

    def test_streamed_tool_call_is_assembled_into_anthropic_block(self):
        """Arguments arrive split across chunks — they must be concatenated."""
        provider = stub_provider([
            _chunk(content='One sec. '),
            _chunk(tool_calls=[_tool_call(0, cid='call_9', name='daily_summary', arguments='{"da')]),
            _chunk(tool_calls=[_tool_call(0, arguments='te": "2026-07-31"}')]),
            _chunk(finish_reason='tool_calls'),
            _usage_chunk(30, 12),
        ])
        events = list(provider.stream([{'role': 'user', 'content': 'today?'}], 'SYS', TOOLS))

        message = next(e['message'] for e in events if e['type'] == 'message')
        self.assertEqual(message['stop_reason'], 'tool_use')
        block = message['content'][1]
        self.assertEqual(block['type'], 'tool_use')
        self.assertEqual(block['id'], 'call_9')
        self.assertEqual(block['name'], 'daily_summary')
        self.assertEqual(block['input'], {'date': '2026-07-31'})

    def test_parallel_tool_calls_keep_their_own_slots(self):
        provider = stub_provider([
            _chunk(tool_calls=[_tool_call(0, cid='c0', name='daily_summary', arguments='{}')]),
            _chunk(tool_calls=[_tool_call(1, cid='c1', name='weekly_stats', arguments='{}')]),
            _chunk(finish_reason='tool_calls'),
        ])
        events = list(provider.stream([{'role': 'user', 'content': 'x'}], 'SYS', TOOLS))
        message = next(e['message'] for e in events if e['type'] == 'message')
        names = [b['name'] for b in message['content'] if b['type'] == 'tool_use']
        self.assertEqual(names, ['daily_summary', 'weekly_stats'])

    def test_malformed_arguments_degrade_to_empty_input(self):
        provider = stub_provider([
            _chunk(tool_calls=[_tool_call(0, cid='c0', name='daily_summary', arguments='{not json')]),
            _chunk(finish_reason='tool_calls'),
        ])
        events = list(provider.stream([{'role': 'user', 'content': 'x'}], 'SYS', TOOLS))
        message = next(e['message'] for e in events if e['type'] == 'message')
        self.assertEqual(message['content'][0]['input'], {})

    def test_tools_are_passed_to_the_api(self):
        provider = stub_provider([_chunk(content='hi'), _chunk(finish_reason='stop')])
        list(provider.stream([{'role': 'user', 'content': 'x'}], 'SYS', TOOLS))
        self.assertEqual(provider.recorded['model'], 'test-model')
        self.assertTrue(provider.recorded['stream'])
        self.assertEqual(provider.recorded['tools'][0]['function']['name'], 'daily_summary')


# ── provider selection ────────────────────────────────────────────────────────

class BuildProviderTests(SimpleTestCase):
    def test_requires_a_key(self):
        with self.assertRaises(ValueError):
            OpenAIProvider(api_key='')

    @override_settings(AI_PROVIDER='openai', OPENAI_API_KEY='sk-test', ANTHROPIC_API_KEY='')
    def test_openai_selected_when_configured(self):
        self.assertIsInstance(build_provider(), OpenAIProvider)

    @override_settings(AI_PROVIDER='claude', OPENAI_API_KEY='sk-test', ANTHROPIC_API_KEY='ant-key')
    def test_claude_preferred_when_both_keys_present(self):
        self.assertIsInstance(build_provider(), AnthropicProvider)

    @override_settings(AI_PROVIDER='openai', OPENAI_API_KEY='sk-test', ANTHROPIC_API_KEY='ant-key')
    def test_openai_preferred_when_both_keys_present(self):
        self.assertIsInstance(build_provider(), OpenAIProvider)

    @override_settings(AI_PROVIDER='openai', OPENAI_API_KEY='', ANTHROPIC_API_KEY='ant-key')
    def test_falls_back_to_the_other_configured_provider(self):
        self.assertIsInstance(build_provider(), AnthropicProvider)

    @override_settings(AI_PROVIDER='openai', OPENAI_API_KEY='', ANTHROPIC_API_KEY='')
    def test_falls_back_to_offline_stub_without_keys(self):
        self.assertIsInstance(build_provider(), FakeProvider)

    @override_settings(AI_PROVIDER='openai', OPENAI_API_KEY='sk-test',
                       OPENAI_MODEL='gpt-test', OPENAI_BASE_URL='http://localhost:11434/v1')
    def test_model_and_base_url_come_from_settings(self):
        provider = build_provider()
        self.assertEqual(provider.model, 'gpt-test')
        self.assertEqual(provider.base_url, 'http://localhost:11434/v1')


# ── agent loop integration ────────────────────────────────────────────────────

class AgentWithOpenAITests(SimpleTestCase):
    """The agent loop must drive OpenAIProvider exactly as it drives Anthropic."""

    def test_agent_runs_tool_loop_against_openai_provider(self):
        from api.ai import agent as agent_module

        turn_one = stub_provider([
            _chunk(content='Checking. '),
            _chunk(tool_calls=[_tool_call(0, cid='c1', name='daily_summary', arguments='{}')]),
            _chunk(finish_reason='tool_calls'),
        ])
        turn_two = stub_provider([
            _chunk(content='Your focus score is 72.'),
            _chunk(finish_reason='stop'),
        ])
        streams = [turn_one, turn_two]

        class Sequenced:
            def stream(self, messages, system, tools):
                return streams.pop(0).stream(messages, system, tools)

        with patch.object(agent_module, 'build_provider', lambda: Sequenced()), \
             patch.object(agent_module, 'execute_tool',
                          lambda user, name, args: {'focus_score': 72}):
            events = list(agent_module.run_agent(user=None, messages=[
                {'role': 'user', 'content': 'how was today?'}
            ]))

        types = [e['type'] for e in events]
        self.assertIn('tool_call', types)
        self.assertIn('tool_result', types)
        self.assertEqual(types[-1], 'done')
        text = ''.join(e['text'] for e in events if e['type'] == 'text')
        self.assertIn('focus score is 72', text)
