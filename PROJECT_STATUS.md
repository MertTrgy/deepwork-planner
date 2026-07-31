# Project Status & Orientation — July 2026

You've been away from these projects for a while. This is the "where am I?" document:
what exists, how to read it, how to run it, and how to check it still works.

Everything below was verified by reading the code and running it on 31 July 2026 —
not from memory or the old roadmaps.

---

## 1. TL;DR — what's actually built

Both projects are **much further along than `OPUS_ROADMAP.md` assumes**. Most of
Track A (Finance refactor) and all of Track B (DeepWork AI) are already done.

| | Finance Dashboard | DeepWork Planner |
|---|---|---|
| Backend | Django + DRF + JWT, **6 domain packages**, async I/O | Django + DRF + JWT, single `api/` app + `ai/` package |
| Tests | **139 passing** | **27 passing** |
| DB | Postgres (SQLite fallback added today) | SQLite (Postgres via `DATABASE_URL`) |
| Frontend | React 18 CRA + design system (`src/ds/`) | React 19 CRA + design system (`src/ds/`) |
| AI | 4 providers, streaming chat, context-stuffing | 4-tool agent loop, streaming, insights, usage logging |
| Mobile | — | — |

**Verified working today:** both test suites, both servers boot, register/login/JWT,
`/api/summary/`, the DeepWork AI agent loop end-to-end (tool call → real DB query →
grounded answer), and the new OpenAI provider on both apps.

---

## 2. How to read the projects (in this order)

Don't start at `App.js`. Read in this sequence — roughly 45–60 minutes each and you'll
have the whole model back in your head.

### DeepWork Planner (start here — it's smaller)

1. **`backend/api/models.py`** (197 lines) — the entire data model in one file.
   Five entities: `Task` (type deep/shallow, status, scheduled_date/hour, duration),
   `DailyPlan` (per-day notes, mood, focus_score), `DeepWorkSession` (pomodoro/deep
   timer records), `HabitEntry` (habit + date + completed), `WeeklyReview`. Plus
   `AIUsage` for token logging.
2. **`backend/api/urls.py`** (33 lines) — every endpoint on one screen. Five router
   ViewSets + `summary/`, `weekly-stats/`, `ai/chat/`, `ai/insight/`.
3. **`backend/api/views.py`** — read `daily_summary` and `weekly_stats` specifically;
   the focus-score aggregation there is the heart of the product.
4. **`backend/api/ai/DESIGN.md`** — the AI architecture, written before the code.
   Read this before any AI file.
5. **`backend/api/ai/tools.py`** → **`agent.py`** → **`providers.py`** — in that order.
   Tools are what the model can *see*; the agent is the loop; providers are the
   model connections. `agent.py`'s docstring lists the event protocol.
6. **`frontend/src/ds/`** — the design system: 15 components (Alert, AppShell, Badge,
   Button, Card, ChartContainer, EmptyState, ErrorBoundary, Input, Modal, Pagination,
   SegmentedControl, Skeleton, StatCard, Toast) plus `tokens.css`. `ds/Demo/Demo.jsx`
   renders every component — run the app and look at it rather than reading the CSS.
   **The Finance app has a byte-identical `src/ds/`**, so learning it once covers both.
7. **`frontend/src/pages/Dashboard.js`** → `components/dashboard/` — the day view,
   pomodoro timer, quick-add, habits panel.

### Finance Dashboard

1. **`backend/api/ARCHITECTURE.md`** — read this first. It explains the per-domain
   package convention and has a table mapping each domain to its endpoints.
2. **`backend/api/models.py`** — Category, Transaction, ReceiptLineItem,
   StockHolding, Budget, RecurringTransaction.
3. **`backend/api/urls.py`** — all endpoints, grouped by section with comments.
4. Then one domain package at a time; each is self-contained (`service.py` +
   `views.py` + `tests/`):
   - `core/` — auth, transactions, categories, budgets, recurring, summary
   - `receipts/` — the OCR pipeline: `engines/` (tesseract, claude_vision, auto) →
     `parser.py` → `schemas.py` → `service.py`. The cleanest code in either project;
     read it as the reference pattern.
   - `market/` — yfinance quotes, portfolio, spending↔market correlation
   - `ml/` — forecast, anomalies, category suggestion (scikit-learn)
   - `ai/` — the assistant (`service.py` builds a financial context string and
     streams from the selected provider)
   - `exports/` — CSV and PDF
5. **`frontend/src/ds/`** then `src/pages/` then `src/components/`.

**Fastest way to re-orient without reading anything:** run both apps (section 3),
click through every page, then read the code behind whatever surprised you.

---

## 3. Running everything

### Prerequisites
- Python 3.11+ with each backend's `venv`
- Node 18+
- Finance only: Postgres running (or use the SQLite fallback below)

**Ports matter — each frontend has its backend's port baked into its default
`REACT_APP_API_URL`:** DeepWork's frontend calls `localhost:8001`, Finance's calls
`localhost:8000`. So run **DeepWork backend on 8001** and **Finance backend on 8000**,
or override with `REACT_APP_API_URL`.

### DeepWork Planner

```bash
# Terminal 1 — backend on 8001
cd ~/Projects/deepwork-planner/backend
source venv/bin/activate
pip install -r requirements.txt          # openai was just added
python manage.py migrate
python manage.py runserver 8001

# Terminal 2 — frontend on 3000
cd ~/Projects/deepwork-planner/frontend
npm install
npm start
```

### Finance Dashboard

```bash
# Terminal 3 — backend on 8000 (async, so prefer uvicorn)
cd ~/Projects/PersonalFinanceDashboard/finance-dashboard/backend
source venv/bin/activate
pip install -r requirements.txt          # openai was just added
python manage.py migrate
uvicorn backend.asgi:application --port 8000 --reload
# plain `python manage.py runserver 8000` also works, but the AI/market
# endpoints are async and only get their concurrency benefit under ASGI

# Terminal 4 — frontend (3000 is taken by DeepWork, so use another port)
cd ~/Projects/PersonalFinanceDashboard/finance-dashboard/frontend
npm install
PORT=3002 npm start
```

**No Postgres?** As of today the Finance backend falls back to SQLite instead of
crashing. Force it with:

```bash
USE_SQLITE=1 python manage.py migrate
USE_SQLITE=1 uvicorn backend.asgi:application --port 8001
```

(Previously `settings.py` did `os.environ['DB_PASSWORD']`, which raised a KeyError
on a fresh clone. Fixed — see section 6.)

### Run the tests

```bash
# DeepWork — expect: Ran 27 tests ... OK
cd ~/Projects/deepwork-planner/backend && python manage.py test api

# Finance — expect: Ran 139 tests ... OK
cd ~/Projects/PersonalFinanceDashboard/finance-dashboard/backend && python manage.py test api
# or without Postgres:  USE_SQLITE=1 python manage.py test api
```

---

## 4. Manual test scenarios

Work through these to confirm both apps behave. `✅` = verified working on 31 July 2026
by running it; unmarked = worth checking in the browser yourself.

### A. DeepWork Planner — API (curl)

```bash
BASE=http://localhost:8001/api

# A1 ✅ Register + login
curl -X POST $BASE/auth/register/ -H 'Content-Type: application/json' \
  -d '{"username":"testuser","password":"testpass12345","email":"t@example.com"}'
TOK=$(curl -s -X POST $BASE/auth/login/ -H 'Content-Type: application/json' \
  -d '{"username":"testuser","password":"testpass12345"}' | python3 -c "import sys,json;print(json.load(sys.stdin)['access'])")

# A2 ✅ Today's summary (focus score, tasks, sessions, habits)
curl -s -H "Authorization: Bearer $TOK" $BASE/summary/

# A3 Create a deep-work task for today
curl -X POST $BASE/tasks/ -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' \
  -d '{"title":"Write report","type":"deep","priority":"high","scheduled_date":"2026-07-31","scheduled_hour":9,"duration_minutes":90}'

# A4 Log a focus session
curl -X POST $BASE/sessions/ -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' \
  -d '{"session_type":"pomodoro","start_time":"2026-07-31T09:00:00Z","end_time":"2026-07-31T09:25:00Z","duration_minutes":25}'

# A5 ✅ AI chat — watch the tool loop in the SSE stream
curl -N -X POST $BASE/ai/chat/ -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"How was my focus today?"}]}'
# expect: text deltas → tool_call daily_summary → tool_result → grounded answer → done

# A6 ✅ Daily insight (cached per user per day — call twice, second says cached:true)
curl -s -H "Authorization: Bearer $TOK" $BASE/ai/insight/

# A7 Rate limit — 21 rapid chat calls should return 429 on the last one
for i in $(seq 1 21); do curl -s -o /dev/null -w "%{http_code} " -X POST $BASE/ai/chat/ \
  -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"hi"}]}'; done

# A8 User isolation — a second user must NOT see testuser's tasks
```

### B. Finance Dashboard — API (curl)

```bash
BASE=http://localhost:8000/api
TOK=...   # same login flow as A1

# B1 ✅ AI provider status — shows all four providers and which is active
curl -s -H "Authorization: Bearer $TOK" $BASE/ai/providers/

# B2 ✅ Switch provider at runtime
curl -X POST $BASE/ai/providers/ -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' \
  -d '{"provider":"openai","openai_key":"sk-proj-...","openai_model":"gpt-5.6-terra"}'

# B3 ✅ AI chat (SSE)
curl -N -X POST $BASE/ai/chat/ -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"How am I doing this month?"}]}'

# B4 What the AI can see about you (debug)
curl -s -H "Authorization: Bearer $TOK" "$BASE/ai/context/?month=2026-07"

# B5 Receipt scan — needs Tesseract installed (brew install tesseract).
# NOTE: this endpoint takes a base64 image in a JSON body, NOT a multipart upload.
python3 -c "import base64,json;print(json.dumps({'image':base64.b64encode(open('/path/to/receipt.jpg','rb').read()).decode(),'mime_type':'image/jpeg'}))" > /tmp/r.json
curl -X POST $BASE/receipt/scan/ -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d @/tmp/r.json

# B6 Monthly summary / ML forecast / anomalies
curl -s -H "Authorization: Bearer $TOK" "$BASE/summary/?month=2026-07"
curl -s -H "Authorization: Bearer $TOK" $BASE/ml/forecast/
curl -s -H "Authorization: Bearer $TOK" $BASE/ml/anomalies/
```

### C. Browser walkthrough (both apps)

| # | Scenario | What good looks like |
|---|---|---|
| C1 | Log in, wrong password | Clear error, no crash, no infinite spinner |
| C2 | DeepWork: add task → start pomodoro → let it finish | Timer counts down, session is saved, focus score moves |
| C3 | DeepWork: open the AI panel, ask "how was my week?" | Streams in, shows tool activity, numbers match the stats page |
| C4 | DeepWork: Weekly/Monthly stats | Charts render, heatmap matches the sessions you logged |
| C5 | Finance: add a transaction, check Dashboard | Summary cards + spending chart update |
| C6 | Finance: AI Settings → pick each provider | Cards show availability; unconfigured ones say why |
| C7 | Finance: scan a receipt photo | Line items parsed, editable, save creates transactions |
| C8 | Finance: Portfolio → add a holding | Live quote appears; refresh updates it |
| C9 | Either app: stop the backend, click around | Friendly error states, no white screen |
| C10 | Either app: leave a tab open 20+ min, then act | Token auto-refreshes rather than logging you out |

C9 and C10 are the two most likely to be weak — they're what roadmap phase R3 targets.

---

## 5. Can you use your ChatGPT subscription in these apps?

**No — and this is a common misunderstanding worth being precise about.**

A ChatGPT Plus/Pro subscription covers the ChatGPT apps (chat.openai.com and the
desktop/mobile clients). It grants **no API access**. The OpenAI API is a separate
product with its own key, its own billing, and pay-as-you-go per-token pricing —
your £/$20 a month does not carry over, and there is no way to drive your subscription
from your own code.

Your options, cheapest first:

| Option | Cost | Notes |
|---|---|---|
| **Ollama** (already supported) | Free | Runs locally. `brew install ollama && ollama pull llama3`. Best for development; quality is well below the hosted models. |
| **Gemini** (already supported) | Free tier | Currently the Finance app's default. Generous free quota, rate-limited. |
| **OpenAI API** (added today) | Pay-as-you-go | Separate key from platform.openai.com + credit on the Billing page. Per the July 2026 lineup, the cheap tier (Luna) is ~$0.20/M input tokens and the mid tier (Terra) ~$2/M — a chat turn in these apps is well under a cent. |
| **Anthropic Claude** (already supported) | Pay-as-you-go | Same model of billing. |

So: yes, you can use OpenAI's models — you just need an API key, not your subscription.

### Using the OpenAI provider (now implemented in both apps)

```bash
# 1. Create a key at https://platform.openai.com/api-keys
# 2. Add credit under Billing (a key alone won't work — you'll get insufficient_quota)
# 3. Check which models your account can actually use:
curl https://api.openai.com/v1/models -H "Authorization: Bearer $OPENAI_API_KEY"
# 4. Put it in each backend's .env:
#      AI_PROVIDER=openai
#      OPENAI_API_KEY=sk-proj-...
#      OPENAI_MODEL=gpt-5.6-terra     # ← set this to a model ID from step 3
```

In Finance you can also do it at runtime: **AI Settings → OpenAI**, paste key, pick model.

**Bonus:** because the provider speaks the OpenAI Chat Completions protocol, setting
`OPENAI_BASE_URL` points it at any OpenAI-compatible server — Azure OpenAI, OpenRouter,
LM Studio, or Ollama's `/v1` shim — without any code change.

---

## 6. What changed today

All changes verified by running the suites: Finance 139 passed, DeepWork 27 passed.

**Finance Dashboard**
- `backend/api/ai/service.py` — added the `openai` provider: `_stream_openai` (sync),
  `_astream_openai` (async), config helper, `PROVIDERS` tuple, actionable error mapping
  (bad key → explains the subscription/API distinction; quota → points at billing or
  Ollama; unknown model → shows the `/v1/models` command), and dispatch in both the
  sync and async entry points.
- `backend/api/ai/views.py` — `/api/ai/providers/` accepts `openai` plus
  `openai_key` / `openai_model` / `openai_url`; validation now derives from `PROVIDERS`.
- `backend/backend/settings.py` — `OPENAI_API_KEY` / `OPENAI_MODEL` / `OPENAI_BASE_URL`;
  **and the DB fix**: SQLite fallback when `DB_PASSWORD` is unset or `USE_SQLITE=1`,
  replacing the `KeyError` crash on a fresh clone.
- `backend/api/ai/tests/test_openai_provider.py` — **20 new tests** (config, streaming,
  error messages, sync + async dispatch, `/ai/providers/` contract).
- `frontend/src/pages/AISettings.js`, `src/hooks/useAISettings.js` — OpenAI card with
  key/model/base-URL fields; the description states the subscription caveat.
- `requirements.txt`, `.env.example` — `openai>=1.50` and documented env vars.

**DeepWork Planner**
- `backend/api/ai/providers.py` — new `OpenAIProvider` with **full tool-use support**,
  translating both directions between OpenAI's `tool_calls` format and the Anthropic
  block shape the agent loop uses (so `agent.py` is untouched and provider-agnostic).
  Handles arguments split across stream chunks and parallel tool calls.
  `build_provider()` now honours `AI_PROVIDER` with fallback: selected → other
  configured → offline stub.
- `backend/api/ai/tests_openai_provider.py` — **18 new tests** including an agent-loop
  integration test that drives the whole tool cycle through the OpenAI provider.
- `backend/backend/settings.py`, `.env.example`, `requirements.txt` — OpenAI config.

**How it was verified beyond unit tests:** a local OpenAI-compatible mock server was
run and both apps were pointed at it via `OPENAI_BASE_URL`, driving the real `openai`
SDK end to end. DeepWork produced: text → `tool_call daily_summary` → real DB query →
grounded reply. Finance streamed an async SSE response. Neither app's existing tests
regressed.

**Not changed:** no endpoint paths, response shapes, or existing behaviour. Existing
Gemini/Claude/Ollama setups keep working exactly as before.

---

## 7. Where to go next

`OPUS_ROADMAP.md` (Tracks A/B/C) is largely complete — see `OPUS_ROADMAP_MOBILE.md`
for the corrected status table and the remaining work: robustness (R) then the
combined mobile app (M).

Suggested next session: **R1** (Finance backend hardening — the SQLite fallback landed
today, the rest of the phase is logging, error handling, and `check --deploy`).
