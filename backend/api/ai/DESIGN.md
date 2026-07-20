# AI layer — design

The `api/ai` package is a small **tool-using agent** that acts as a productivity
coach. It answers questions about the user's focus, deep-work, tasks, and habits
by calling read-only data tools and streaming a grounded reply over SSE.

> **Grounding is the whole point.** The model is told it has *no* knowledge of the
> user's data except what the tools return, and must never invent a statistic.
> Every number in a reply comes from a tool result in the same conversation.

## Components

```
client ──POST /api/ai/chat/──▶ views.ai_chat ──▶ agent.run_agent ──▶ providers ──▶ Claude
                                     │                  │
                                     │                  └─▶ tools.execute_tool (ORM, scoped to user)
                                     └─ SSE: data: {event}\n\n ... data: [DONE]\n\n
```

### `tools.py` — the data layer
Read-only functions over the user's own rows only (every handler takes `user`
as its first arg and filters by it). Each is exposed to the model as an
Anthropic tool schema.

| Tool | Returns |
|------|---------|
| `list_tasks(date?, status?, type?, limit?)` | tasks on the plan |
| `daily_summary(date?)` | focus score + task/deep-work breakdown for a day |
| `weekly_stats(week_start?)` | per-day scores + weekly totals |
| `list_focus_sessions(date?, limit?)` | logged pomodoro/deep sessions |
| `habit_status(date?)` | habit entries for a day |
| `productivity_trend(days?)` | focus score per day for the last N days |

`TOOL_SCHEMAS` is the list handed to the model; `execute_tool(user, name, input)`
dispatches a call, scoped to the user, and returns a JSON-serialisable dict.
Argument errors are returned as `{"error": ...}` rather than raised, so one bad
call can't crash the turn.

### `providers.py` — model access
A provider turns `(messages, system, tools)` into normalised events:

- `{"type": "text_delta", "text": "..."}` — incremental assistant text
- `{"type": "message", "message": {role, content, stop_reason}}` — the final
  assistant turn, with `content` in Anthropic block shape (text + `tool_use`),
  ready to append to the history.

`AnthropicProvider` uses the **streaming Messages API with tools**
(`client.messages.stream(...)`), forwarding text deltas live and reading the
assembled message (and `stop_reason`) via `stream.get_final_message()`.

`FakeProvider` is a deterministic offline stand-in used when `ANTHROPIC_API_KEY`
is unset: it drives one real tool call (`daily_summary`) and then streams a reply
built **only** from that tool result — so the endpoint (and the curl test below)
works with no key or network while still exercising the full loop and staying
grounded. `build_provider()` picks the real provider when a key is present.

### `agent.py` — the loop
`run_agent(user, messages)` is a synchronous generator:

1. Build the coach **system prompt** (strict grounding rules).
2. Up to `MAX_ITERATIONS = 5` times:
   - stream the model with `TOOL_SCHEMAS`; forward `text` events;
   - append the assistant turn to history;
   - if `stop_reason == "tool_use"`: for each `tool_use` block emit a
     `tool_call` event, run `execute_tool(user, ...)`, emit a `tool_result`
     event, and append the results as a `tool_result` user message; loop again;
   - otherwise stop.
3. Emit `done`.

Emitted event types: `text`, `tool_call`, `tool_result`, `error`, `done`.

### `views.py` — the endpoint
`POST /api/ai/chat/`, JWT-authenticated (DRF default `IsAuthenticated`).
The client sends the message history: `{"messages": [{"role","content"}, ...]}`.
The view scopes every tool call to `request.user` and streams agent events as
Server-Sent Events (`data: <json>\n\n`), terminated by `data: [DONE]\n\n`.
A permissive `EventStreamRenderer` lets DRF content-negotiation accept
`Accept: text/event-stream`.

## Configuration

Loaded from the environment / `.env` via `python-dotenv` (`settings.py`):

| Setting | Env var | Default |
|---------|---------|---------|
| `ANTHROPIC_API_KEY` | `ANTHROPIC_API_KEY` | `""` (→ offline FakeProvider) |
| `ANTHROPIC_MODEL` | `ANTHROPIC_MODEL` | `claude-3-5-sonnet-latest` |

Add the key to `backend/.env`:

```
ANTHROPIC_API_KEY=sk-ant-...
```

## Verify with curl (SSE)

Run the dev server and stream a chat. With no `ANTHROPIC_API_KEY` set this uses
the offline provider and needs no network.

```bash
# 1. start the server
python manage.py runserver 127.0.0.1:8000

# 2. get a JWT (or use an existing account)
TOKEN=$(curl -s -X POST http://127.0.0.1:8000/api/auth/login/ \
  -H 'Content-Type: application/json' \
  -d '{"username":"demo","password":"demopass123"}' | python -c 'import sys,json;print(json.load(sys.stdin)["access"])')

# 3. stream the coach reply (-N disables curl buffering)
curl -N -X POST http://127.0.0.1:8000/api/ai/chat/ \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: text/event-stream" \
  -d '{"messages":[{"role":"user","content":"How was my focus today?"}]}'
```

Example output (offline provider, against seeded demo data):

```
data: {"type": "text", "text": "Let me pull up your numbers first. "}
data: {"type": "tool_call", "name": "daily_summary", "input": {}}
data: {"type": "tool_result", "name": "daily_summary", "ok": true}
data: {"type": "text", "text": "On 2026-07-13 your focus score is 50.0/100. You completed 2 of 3 tasks (66.7%), including 1 of 2 deep-work blocks, and logged 0.4h of focus across 1 pomodoros. Protect one more deep block tomorrow to push the score up."}
data: {"type": "done"}
data: [DONE]
```

Every figure above (`50.0`, `2 of 3`, `1 of 2`, `0.4h`, `1 pomodoro`) comes from
the `daily_summary` tool result — nothing is invented.

Auth / validation behaviour:

```bash
# no token → 401
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8000/api/ai/chat/ \
  -H 'Content-Type: application/json' -d '{"messages":[{"role":"user","content":"hi"}]}'
# 401

# empty messages → 400
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8000/api/ai/chat/ \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"messages":[]}'
# 400
```

## Daily insight — `GET /api/ai/insight/`

A one-shot, non-streaming counterpart to chat. It runs the agent with a **fixed
internal prompt** asking for a single actionable observation from the last 7 days
of sessions, habits, and task completion, then returns the text as JSON:

```json
{ "insight": "…", "date": "2026-07-16", "generated_at": "…", "cached": false }
```

- **Cached per user per day** via Django's cache (key `ai_insight:<user>:<date>`,
  TTL = seconds until local midnight). A cached hit does **not** re-run the agent.
- `?refresh=1` bypasses the cache and regenerates.
- Collected with `agent.run_agent_text(user, messages)`, which drains `run_agent`
  into `{text, usage, error}`.
- The frontend renders it as a dismissible dashboard card (dismissal is remembered
  per day in `localStorage`).

## Rate limiting — `POST /api/ai/chat/`

Chat is protected by a per-user DRF throttle (`api/ai/throttles.py:AIChatThrottle`,
scope `ai_chat`). The rate is `DEFAULT_THROTTLE_RATES['ai_chat']`, default
`20/min`, overridable via the `AI_CHAT_RATE` env var. Exceeding it returns `429`.
The throttle reads its rate from `api_settings` at call time so tests can override
it. Throttle state lives in Django's cache.

## Token-usage logging — `AIUsage`

Both endpoints emit a `usage` event per model call (`input_tokens`,
`output_tokens`, `model`): real counts from the Anthropic response, estimated
(~4 chars/token) for the offline provider. The view accumulates usage across the
turn — filtered out of the client-facing SSE stream — and writes one `AIUsage`
row per request via `api/ai/usage.py:log_usage`. Rows are browsable in the admin.

## Notes / limits

- **Read-only.** Tools only query; the agent cannot modify the user's data.
- **Bounded.** At most 5 tool iterations per request, then it stops with an error
  event — no unbounded loops or runaway token spend.
- **User isolation.** Tools always filter by the authenticated user; a request
  can never read another user's rows.
- **Sync.** The project runs under WSGI (gunicorn), so the agent and its ORM tool
  calls are synchronous; SSE is served with a plain streaming generator.
