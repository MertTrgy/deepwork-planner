# Opus Roadmap — 3 Tracks, Sequenced

Master plan for running the three big jobs with Claude Opus, one session per phase.
Grounded in the actual code as of 2026-07-06.

## Recommended order

1. **Track A — Finance Dashboard: OCR module refactor (+ service layer)** — most self-contained; establishes the service/test patterns reused later.
2. **Track B — DeepWork Planner: AI assistant layer** — reuses the multi-provider AI pattern already proven in Finance (`ai_service.py`), but adds tool use over habit/focus data.
3. **Track C — Cross-project design system** — last, because A and B stabilize the two main frontends before you extract shared components.

Rule of thumb: **one phase = one Opus session = one git commit/branch.** Paste the phase prompt verbatim, let Opus read the listed files first, and don't merge two phases into one session.

---

## Ground truth (current state)

### Finance Dashboard (`~/Projects/PersonalFinanceDashboard/finance-dashboard`)
- **Backend:** Django ≥4.2 + DRF + SimpleJWT, SQLite. Single flat `backend/api/` app, ~3,800 lines across 18 files. Services and views mixed at one level: `receipt_ocr.py` (288 ln, Tesseract + regex-heuristic parser), `receipt_views.py` (250 ln: `scan_receipt`, `save_receipt`, `receipt_items`), `ai_service.py` (369 ln, streaming Claude/Gemini/Ollama), `market_service.py`/`market_views.py`, `ml_service.py`, `pdf_service.py`, `correlation_service.py`, `currency_service.py`, `test.py` (382 ln).
- **Models:** Category, Transaction, ReceiptLineItem, StockHolding, Budget, RecurringTransaction.
- **Frontend:** React 18 CRA, `src/components/` (Toast, Pagination, ErrorBoundary, ReceiptScanner, SummaryCards, SpendingChart, TransactionForm/List/Filters, MarketWidget, HoldingsTable, AIAssistant, etc.) + `src/pages/` (Dashboard, Insights, Portfolio, Categories, Recurring, AISettings, Auth). Per-component CSS files.

### DeepWork Planner (`~/Projects/deepwork-planner`)
- **Backend:** Django + DRF + SimpleJWT. `backend/api/` is small (~590 ln): models Task, DailyPlan, DeepWorkSession, HabitEntry, WeeklyReview; ViewSets for tasks/plans/sessions/habits/reviews plus `summary/` and `weekly-stats/`. **No AI dependencies yet.**
- **Frontend:** React 19 CRA. Only `src/pages/` (Dashboard, Login, Monthlystats, Weeklystats), `context/AuthContext.js`, `hooks/useTasks.js`, `services/api.js`. **No components directory** — pages are monolithic.

### Portfolio (github.com/MertTurgay, 11 repos)
- Frontend-relevant: TaskManagerV1.0 (Vue), WeatherApp (JS), react-Advance-trials (JS). Others: twitter-bot (Python), Patika.dev-SQL, it-cert-automation-practice (fork). No dedicated portfolio-site repo visible — Track C phase C0 decides which repos are in scope.

---

## Track A — Finance Dashboard: OCR refactor + service layer

Goal: clean architecture for the receipt pipeline (strategy-pattern OCR engines, service layer, typed results, tests), then generalize the layering to the rest of `api/`. Async Django migration is an optional A4.

### A1 — Restructure receipt module into a package
**Done when:** `backend/api/receipts/` package exists (`engines/` with `base.py` + `tesseract.py`, `parser.py`, `service.py`, `schemas.py` dataclasses); `receipt_views.py` is thin (validate → call service → serialize); old files deleted; all 3 receipt endpoints behave identically (manual smoke test with a sample image).

**Opus prompt:**
```
In finance-dashboard/backend/api/, refactor the receipt OCR module into a clean package.
Read first: receipt_ocr.py, receipt_views.py, models.py (ReceiptLineItem, Transaction), urls.py, serializers.py.
Create api/receipts/ with: engines/base.py (OCREngine ABC: extract_text(image_bytes) -> str),
engines/tesseract.py (current pytesseract code incl. preprocessing), parser.py (the regex
heuristics, pure functions), schemas.py (dataclasses: ParsedReceipt, ParsedLineItem — replace
the ad-hoc dicts), service.py (ReceiptService orchestrating engine -> parser -> persistence).
Rewrite receipt_views.py to be thin views calling ReceiptService. Keep the URL contract
(/receipt/scan|save|items/) and response JSON shapes byte-identical — the React ReceiptScanner
component must not need changes. Delete receipt_ocr.py when done. No behavior changes in this phase.
```

### A2 — Tests + AI-fallback OCR engine
**Done when:** pytest (or Django test) suite covers parser heuristics with 5+ real-ish receipt text fixtures and service-layer logic with a fake engine; a second engine `engines/claude_vision.py` (uses the existing `anthropic` dep to parse receipt images when Tesseract confidence is low or binary missing) is selectable via env var; tests pass.

**Opus prompt:**
```
In finance-dashboard/backend/api/receipts/ (created in a previous session — read the whole package
first, plus ai_service.py for how the anthropic client is configured):
1) Add tests: parser tests with fixture receipt texts (UK-style £ prices, qty patterns, totals,
   dates), service tests using a FakeOCREngine. Put them in api/receipts/tests/.
2) Add engines/claude_vision.py: an OCREngine that sends the image to Claude via the anthropic SDK
   and returns structured JSON directly (skipping the regex parser when used). Engine selection via
   RECEIPT_OCR_ENGINE env var (tesseract|claude|auto — auto falls back to claude when tesseract
   is unavailable or returns <N chars). Update service.py accordingly. Run the tests and make them pass.
```

### A3 — Generalize the layering across `api/`
**Done when:** `api/` is reorganized into `services/` (ai, market, ml, pdf, currency, correlation) and `views/` modules (or domain packages, Opus's call — decide once, apply consistently); `urls.py` updated; `test.py` split alongside; server boots and every endpoint in `urls.py` still resolves (`manage.py check` + smoke test).

**Opus prompt:**
```
finance-dashboard/backend/api/ is a flat 18-file module. The receipts/ package (already done) is
the target pattern. Read urls.py fully to inventory all endpoints, then reorganize the remaining
code into that structure: either api/services/ + api/views/ split, or per-domain packages
(market/, ai/, ml/, exports/) — pick ONE convention, state it in a short api/ARCHITECTURE.md,
and apply it consistently. Update imports and urls.py. Zero URL or response-shape changes.
Split test.py to live next to what it tests. Finish by running manage.py check and the test suite.
```

### A4 (optional) — Async migration
**Done when:** I/O-bound endpoints (market data via `requests`, AI streaming, OCR) use async views + `httpx`; sync ORM access wrapped correctly (`sync_to_async` / `a`-prefixed ORM methods); runs under uvicorn/ASGI; existing tests pass.

**Opus prompt:**
```
Migrate finance-dashboard's Django backend to async where it pays off. Read backend/backend/settings.py,
asgi.py, api/services/* first. Convert the I/O-bound paths: market data fetches (requests -> httpx.AsyncClient),
AI streaming endpoints, receipt scan. Use async views (DRF supports them via adrf or plain async Django views —
evaluate and pick, documenting why). Wrap ORM calls properly. Add uvicorn to requirements and a run instruction
to the README. Do NOT convert simple CRUD ViewSets — not worth it. All tests must pass under ASGI.
```

---

## Track B — DeepWork Planner: AI assistant layer

Goal: end-to-end AI assistant grounded in the user's tasks/sessions/habits, with real tool use (not just context-stuffing), streaming chat API, and a frontend panel. The Finance `ai_service.py` is the reference implementation to improve on.

### B1 — Design doc + data-access tool layer
**Done when:** `backend/api/ai/DESIGN.md` written (provider abstraction, context strategy, tool-use loop, safety/limits); `backend/api/ai/tools.py` implements 5–6 read tools as plain functions with JSON-schema definitions (get_tasks, get_daily_plan, get_sessions_stats, get_habit_streaks, get_weekly_review) + unit tests against fixture data.

**Opus prompt:**
```
In deepwork-planner/backend/, design and start the AI assistant layer.
Read first: api/models.py (Task, DailyPlan, DeepWorkSession, HabitEntry, WeeklyReview), api/views.py
(daily_summary, weekly_stats — reuse their aggregation logic), api/serializers.py.
Also read finance-dashboard/backend/api/ai_service.py as prior art: multi-provider streaming
(Claude/Gemini/Ollama) — we keep that idea but its context-stuffing approach is what we're improving
on with tool use.
1) Write api/ai/DESIGN.md: architecture (provider adapter, agentic tool-use loop with max-iterations,
   how tools scope to request.user, token budget, error handling).
2) Implement api/ai/tools.py: functions get_tasks(status, date_range), get_daily_plan(date),
   get_session_stats(period), get_habit_streaks(), get_weekly_reviews(limit) — each returns compact
   JSON-serializable dicts, each with an Anthropic tool-schema dict. All queries filtered by user.
3) Tests for each tool with factory-created fixture data.
No endpoints yet.
```

### B2 — Provider adapter + agentic loop + chat endpoint
**Done when:** `api/ai/providers.py` (Anthropic first; interface leaves room for others), `api/ai/agent.py` (tool-use loop: model call → execute requested tools → feed results back → repeat, capped), `POST /api/ai/chat/` streaming endpoint (SSE) with conversation history from the client; `anthropic` added to requirements; works end-to-end via curl.

**Opus prompt:**
```
Continue deepwork-planner's AI layer. Read api/ai/DESIGN.md and api/ai/tools.py first (built previously).
Implement: api/ai/providers.py (AnthropicProvider: streaming messages API with tool support),
api/ai/agent.py (run_agent(user, messages) -> event generator; loop: call model with tool schemas,
execute tool calls via tools.py scoped to user, append results, repeat max 5 iterations, yield text
deltas and tool-activity events), api/ai/views.py (POST /api/ai/chat/, JWT-authed, SSE streaming;
client sends message history). System prompt: productivity coach grounded ONLY in tool results —
never invent stats. Add anthropic + ANTHROPIC_API_KEY handling via python-dotenv to requirements.txt
and settings. Wire into api/urls.py. Verify with a curl SSE test against dev server and document it
in DESIGN.md.
```

### B3 — Frontend assistant panel
**Done when:** `frontend/src/components/AIAssistant/` (chat panel: streaming rendering, tool-activity indicators like "checking your habit streaks…", suggested starter prompts such as "Plan my day" / "How were my focus sessions this week?"), reachable from Dashboard; auth token reused from AuthContext; graceful error states.

**Opus prompt:**
```
In deepwork-planner/frontend/ (React 19, CRA, plain CSS per component), build the AI assistant UI.
Read first: src/services/api.js, src/context/AuthContext.js, src/pages/Dashboard.js, and the backend
contract in backend/api/ai/views.py (SSE stream: text deltas + tool-activity events).
Create src/components/AIAssistant/ (first components dir in this app — establish the convention):
collapsible chat panel on Dashboard, fetch-based SSE consumption with JWT header, streamed markdown-ish
rendering, subtle "using tool: session stats" indicators, 3 starter-prompt chips, error/retry states.
Match the existing visual style in Dashboard.css. No new dependencies unless essential.
```

### B4 — Proactive insights + hardening
**Done when:** a daily-insight endpoint (`GET /api/ai/insight/`) generates one short grounded observation (cached per user/day); shown as a card on Dashboard; rate limiting on chat; token-usage logging; README section on the AI layer.

**Opus prompt:**
```
Finish deepwork-planner's AI layer. Read api/ai/* first. Add: (1) GET /api/ai/insight/ — runs the
agent with a fixed internal prompt ("one actionable observation from the last 7 days of sessions,
habits, and task completion"), cached per user per day (Django cache), rendered as a dismissible
Dashboard card; (2) simple per-user rate limit on /ai/chat/ (e.g., DRF throttle); (3) log token usage
per request to a new AIUsage model; (4) README section: setup, env vars, architecture summary
linking DESIGN.md. Update tests.
```

---

## Track C — Cross-project design system

Goal: one component library used by Finance Dashboard, DeepWork Planner, and chosen portfolio projects.

### C0 — Scope decision (you, 10 minutes)
Decide which portfolio repos participate. Realistic: **Finance + DeepWork are the core**; TaskManagerV1.0 is Vue (either port it to React or exclude it — porting is its own project). Recommendation: unify Finance + DeepWork first, treat a future portfolio site as the third consumer. Clone whichever repos are in scope next to the other two.

### C1 — Audit + design-token spec
**Done when:** `design-system/AUDIT.md` inventories every component and its duplicates/near-duplicates across repos (both apps have per-component CSS; DeepWork has zero shared components); `design-system/tokens.css` defines the unified palette, spacing, typography, radii as CSS variables, derived from what the apps already use.

**Opus prompt:**
```
Audit two React codebases for design-system extraction:
finance-dashboard/frontend/src (components/ + pages/, React 18, per-component CSS) and
deepwork-planner/frontend/src (pages only, monolithic, React 19).
Read every .css and the main components. Produce design-system/AUDIT.md: (1) component inventory
table — name, repo(s), duplication level, extraction priority; (2) inconsistencies (colors, spacing,
button styles, form patterns, toast/error handling); (3) proposed shared component list
(Button, Input, Card, Modal, Toast, Pagination, ErrorBoundary, StatCard, ChartContainer, Layout/Nav).
Then create design-system/tokens.css: CSS custom properties reconciling both apps' current styles —
propose one coherent palette, note every visual change it implies.
```

### C2 — Build the shared library
**Done when:** a `design-system/` package (npm workspace or local `file:` dependency — pick the simplest that works with two separate CRA apps; git submodule/copy-sync acceptable fallback given CRA's restrictions) containing the agreed components + tokens, with a small demo page (Storybook optional; a plain demo route is fine).

**Opus prompt:**
```
Implement the shared library specified in design-system/AUDIT.md and tokens.css (read both first).
Constraint: two separate CRA apps (react-scripts 5) must consume it — evaluate npm workspaces vs
file: dependency vs a synced src/shared/ folder; CRA can't import outside src/ without ejecting,
so pick the pragmatic option and document it in design-system/README.md. Build the components
(JS + CSS modules or plain CSS with token variables, no styling libs), each with sensible props
mirroring current usage in both apps. Add a demo page rendering every component in every state.
React 18/19 compatible (no version-specific APIs).
```

### C3 — Migrate Finance Dashboard
**Done when:** Finance frontend consumes the library; duplicated local components (Toast, Pagination, ErrorBoundary, buttons/forms/cards styling) replaced; per-page CSS shrunk to page-specific rules; visual parity confirmed page by page; app builds clean.

**Opus prompt:**
```
Migrate finance-dashboard/frontend to the shared design-system library (read design-system/README.md
+ AUDIT.md first). Replace local Toast, Pagination, ErrorBoundary and ad-hoc buttons/inputs/cards
with library components, page by page: Dashboard, Insights, Portfolio, Categories, Recurring,
AISettings, Auth. Import tokens.css globally, strip now-redundant CSS. Keep behavior identical.
After each page, run npm run build to catch breakage early. List any visual changes in a
MIGRATION_NOTES.md.
```

### C4 — Migrate DeepWork Planner (+ decompose pages)
**Done when:** DeepWork's monolithic pages are decomposed into components built from the library; Monthlystats/Weeklystats charts use the shared ChartContainer; same look-and-feel as Finance; build clean.

**Opus prompt:**
```
Migrate deepwork-planner/frontend to the shared design-system (read design-system/README.md first).
This app has no components/ dir — decompose Dashboard.js, Monthlystats.js, Weeklystats.js into
src/components/ built on the library (Card, StatCard, ChartContainer, Button, forms), including the
AIAssistant panel from the earlier AI track. Delete superseded CSS. Result should be visually
consistent with the migrated finance-dashboard. npm run build must pass.
```

---

## Running these sessions with Opus — practical notes

- **Start every session with:** "Read `OPUS_ROADMAP.md`, we're on phase X" plus the phase prompt. Give it both project folders when a phase spans repos (B1, C1–C4).
- **One branch per phase** (`refactor/a1-receipt-package`, etc.); review the diff yourself before merging — that's your checkpoint between sessions.
- **If a session drifts** (starts touching out-of-phase files), stop it and restate the "Done when" line.
- **Update this file** after each phase: check it off, note deviations — the next session reads it as ground truth.

### Progress
- [ ] A1  - [ ] A2  - [ ] A3  - [ ] A4 (optional)
- [ ] B1  - [ ] B2  - [ ] B3  - [ ] B4
- [ ] C0  - [ ] C1  - [ ] C2  - [ ] C3  - [ ] C4
