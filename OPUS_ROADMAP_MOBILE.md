# Opus Roadmap 2 — Robustness + Combined Mobile App

**Revised 31 July 2026** against the actual state of both repos (see `PROJECT_STATUS.md`).
The first version of this file assumed far less was built. Roughly half of the
robustness track already exists — the phases below have been rewritten to cover
only what's genuinely missing.

Two tracks:

- **Track R — Robustness:** finish production-hardening both apps.
- **Track M — Mobile:** one React Native (Expo) app combining Finance Dashboard +
  DeepWork Planner, talking to both backends (kept separate, unified auth).

Track M needs R1+R2 done. Everything in `OPUS_ROADMAP.md` (Tracks A/B/C) is complete
except A4-partial and the portfolio side of C — see the status table below.

---

## Ground truth — verified 31 July 2026

Both suites pass: **Finance 139 tests, DeepWork 27 tests.**

| Roadmap 1 phase | State |
|---|---|
| A1 receipts package | ✅ `api/receipts/` with `engines/`, `parser.py`, `schemas.py`, `service.py` |
| A2 tests + AI fallback engine | ✅ incl. `engines/claude_vision.py` and `engines/auto.py` |
| A3 domain packages | ✅ `core/ market/ ai/ ml/ exports/ receipts/` + `ARCHITECTURE.md` |
| A4 async migration | ⚠️ partial — async AI + market I/O, `adrf`, uvicorn; not fully audited |
| B1–B4 DeepWork AI | ✅ `ai/` with `tools.py` (6 tools), `agent.py`, `providers.py`, `usage.py`, `throttles.py`, `DESIGN.md`, `insight` endpoint, `AIAssistant` + `InsightCard` UI |
| C1–C4 design system | ✅ both apps have an identical `src/ds/` (15 components + `tokens.css` + a Demo page); portfolio repos not included |
| **New (today)** | ✅ OpenAI provider in both apps (38 new tests), Finance SQLite fallback |

**Already done that Track R originally proposed:** env-driven settings + `.env.example`
(both), DRF throttling (both), custom exception handler + DB indexes (Finance),
`REACT_APP_API_URL` (both), axios 401→refresh→retry interceptors (both),
ErrorBoundary in `ds/` (both), AI usage logging (DeepWork).

**Still missing — this is what Track R now covers:** LOGGING config anywhere;
`check --deploy` / SECURE_* flags; `ALLOWED_HOSTS` hardcoded in Finance; DeepWork has
no custom exception handler (its error JSON differs from Finance's); no user-isolation
tests in DeepWork; no CI in either repo; single-flight refresh (concurrent 401s can
fire multiple refreshes); loading/empty/error state audit.

---

## The Session Preamble — paste this FIRST in every Opus session

This makes Opus work the way this plan was built: survey before editing, verify before
claiming done, log everything.

```
You are working on Barış's projects: finance-dashboard (Django/DRF/SimpleJWT + React 18 CRA,
async via adrf/uvicorn) and deepwork-planner (Django/DRF/SimpleJWT + React 19 CRA).
Operating rules — follow them strictly:

1. SURVEY FIRST. Before writing any code, read every file the phase prompt lists, plus
   anything they import that you'll touch. Never assume a function's shape — check it.
   Read PROJECT_STATUS.md and this roadmap for ground truth before starting.
2. ONE PHASE ONLY. Work only on the current phase. If you notice out-of-scope problems,
   list them under "Deferred findings" in the worklog instead of fixing them.
3. PRESERVE CONTRACTS. Existing URL paths, response JSON shapes, and auth flows must not
   change unless the phase explicitly says so.
4. VERIFY BEFORE DONE. Run the checks the phase's "Done when" lists (tests, manage.py check,
   npm build). Baselines to protect: finance 139 tests pass, deepwork 27 tests pass — both
   must still pass, and any new behaviour needs new tests. Never claim done with failures.
5. SMALL, EXPLAINED DECISIONS. When you must choose (library, pattern), state the choice
   and a one-line rationale in the worklog. Prefer boring, well-supported options; avoid
   new dependencies unless clearly justified.
6. MIRROR THE OTHER APP. These two codebases share conventions deliberately. When you add
   something one app already has, copy its pattern rather than inventing a second one.
7. LOG YOUR WORK. Before finishing, append to WORKLOG.md in the repo you worked in:
   ## <date> — Phase <ID>: <title>
   - What I did: (bullet per meaningful change, with file paths)
   - Decisions & why:
   - How I verified: (commands run + results)
   - Deferred findings:

Current phase: <PHASE ID>. The phase prompt follows.
```

Then paste the phase prompt. Those WORKLOG entries are your record of what each step did.

---

## Track R — Finish hardening

### R1 — Finance: logging, deploy checks, ALLOWED_HOSTS
Most of the original R1 is already done. What's left:

**Done when:** `LOGGING` configured (console + rotating file; INFO for `api.*`, WARNING for
third-party) and the external-call sites (market, AI providers, tesseract) log failures with
context; `ALLOWED_HOSTS` read from env; `SECURE_*` settings applied behind a `DJANGO_ENV=prod`
switch so `manage.py check --deploy` is clean in prod mode and quiet in dev; `.env.example`
updated; 139 tests still pass plus new tests for the env switch.

```
Phase R1. Finish production hardening of finance-dashboard/backend.
Read first: backend/backend/settings.py (note: env vars, throttling, custom exception
handler and SQLite fallback already exist — do NOT redo them), api/exceptions.py,
api/ARCHITECTURE.md, api/market/service.py, api/ai/service.py, api/receipts/engines/*.
Add: (1) LOGGING config — console + RotatingFileHandler, INFO for api.*, WARNING for
third-party; (2) replace silent excepts in the external-call paths (market fetches, AI
providers, tesseract) with logged warnings/errors carrying context, keeping the current
user-facing messages unchanged; (3) ALLOWED_HOSTS from env (comma-separated, default
localhost,127.0.0.1); (4) DJANGO_ENV=prod switch enabling SECURE_SSL_REDIRECT,
SECURE_HSTS_SECONDS, SESSION_COOKIE_SECURE, CSRF_COOKIE_SECURE, SECURE_PROXY_SSL_HEADER —
dev must stay untouched; (5) update .env.example. Verify: DJANGO_ENV=prod manage.py
check --deploy is clean, and `python manage.py test api` still reports 139 passing.
```

### R2 — DeepWork: match Finance's error contract + isolation tests
**Done when:** DeepWork has a custom exception handler producing the *same* error JSON shape
as Finance's `api/exceptions.py`; LOGGING mirrored from R1; `ALLOWED_HOSTS`/SECURE_* switch
mirrored; user-isolation tests for all five ViewSets (tasks, plans, sessions, habits, reviews)
proving user A cannot read or modify user B's rows — with any leak found and fixed; suite
grows from 27 and all pass.

```
Phase R2. Bring deepwork-planner/backend up to finance-dashboard's hardening level.
Read first: deepwork's backend/settings.py, api/views.py, api/urls.py, api/models.py, and
finance-dashboard's api/exceptions.py + settings.py LOGGING/SECURE blocks (from R1) —
mirror those conventions exactly so both backends behave identically.
Do: (1) port the custom exception handler (identical JSON error shape) and wire it into
REST_FRAMEWORK; (2) port the LOGGING config; (3) ALLOWED_HOSTS already comes from env —
add the DJANGO_ENV=prod SECURE_* switch to match; (4) write user-isolation tests for every
ViewSet: create two users with data, assert list/retrieve/update/delete cannot cross the
boundary. Inspect each get_queryset for a missing user filter and FIX any leak found —
report it prominently in the worklog. Verify: manage.py test api all green,
DJANGO_ENV=prod manage.py check --deploy clean.
```

### R3 — Frontend resilience audit + CI
The base is there (env URLs, refresh interceptors, ds/ErrorBoundary). What's missing is
correctness under concurrency and failure, plus automation.

**Done when:** the 401 interceptor in both apps uses a single in-flight refresh with a
queue (concurrent 401s must not fire N refreshes or log the user out); `ErrorBoundary`
actually wraps the app root in both; every data-fetching page has loading, empty and
error states (using `ds/Skeleton`, `ds/EmptyState`, `ds/Alert`); a `ci.yml` per repo runs
backend tests + `npm run build`; both frontends build clean.

```
Phase R3. Harden both frontends and add CI.
Read first, in both apps: src/services/api.js, src/context/AuthContext.js, src/ds/index.js,
src/ds/ErrorBoundary/, and every page under src/pages/.
Do: (1) rewrite the 401 refresh path as a single-flight refresh — one refresh promise
shared by all queued requests, all retried on success, all rejected + logout on failure;
add a test or a documented manual check with two parallel expired-token requests;
(2) ensure ErrorBoundary wraps the router in both apps; (3) audit every page for
loading / empty / error UI and fill gaps using the existing ds components (Skeleton,
EmptyState, Alert, Toast) — no new styling patterns; (4) add .github/workflows/ci.yml to
each repo: set up Python, install requirements, run manage.py test api (finance uses
USE_SQLITE=1), then npm ci && CI=true npm run build. Verify both builds pass locally.
```

### R4 — Finish the async audit (optional, was A4)
**Done when:** every remaining blocking I/O call in a request path is either async or
documented as deliberately sync; `requests` usage replaced by `httpx` where it sits in a
request path; ASGI run instructions in the README; 139 tests pass under ASGI.

```
Phase R4. Complete the async migration in finance-dashboard/backend (partially done).
Read first: api/ARCHITECTURE.md, backend/asgi.py, api/market/service.py, api/ai/service.py,
api/currency_service.py, api/exports/service.py, and api/market/tests/test_async_market.py
to see the established pattern. Inventory every blocking I/O call reachable from a request:
convert the ones worth converting to httpx/async (currency_service still uses requests),
and for each one left sync write a one-line justification in ARCHITECTURE.md. Do not
convert CRUD ViewSets. Add the uvicorn run command to backend/README.md.
Verify: manage.py test api green, and the app serves under uvicorn.
```

---

## Track M — One mobile app for both

**Architecture (decided):** Expo (React Native, TypeScript) + React Navigation tabs. Both
Django backends stay separate. The app holds **two JWT sessions** — one per backend —
behind a single login screen, tokens in `expo-secure-store`, one API-client factory per
backend mirroring the web apps' refresh logic.

New repo: `~/Projects/lifehub-mobile`. Its `WORKLOG.md` is the step-by-step record.

**Reuse note:** don't design from scratch. `src/ds/tokens.css` gives you the visual
language, `api/ai/DESIGN.md` the AI contract, and each app's `services/api.js` the auth
logic. Port, don't reinvent.

### M1 — Backend prep + API documentation
**Done when:** `MOBILE_API.md` in each backend documents every endpoint the app will use
(method, path, auth, real request/response examples taken from the serializers, not
invented); JWT lifetimes tuned for mobile (short access, long refresh, rotation + blacklist);
LAN access documented; a decision made on Finance's `/receipt/scan/`, which currently
accepts a **base64 image inside a JSON body**, not a multipart upload — mobile can send
base64, but multipart is friendlier for phone-sized photos.

```
Phase M1. Prepare both backends for a React Native client.
Read each backend's settings.py, urls.py, serializers.py and the views behind every
endpoint. Note both currently use ACCESS 60min / REFRESH 7d with rotation on.
Do per backend: (1) SIMPLE_JWT tuned for mobile — ACCESS_TOKEN_LIFETIME 15min,
REFRESH_TOKEN_LIFETIME 30d, ROTATE_REFRESH_TOKENS True, BLACKLIST_AFTER_ROTATION True
(add rest_framework_simplejwt.token_blacklist to INSTALLED_APPS + migrate); update the
web frontends only if this breaks them; (2) document LAN dev access (ALLOWED_HOSTS +
CORS + runserver 0.0.0.0:PORT) — remember deepwork runs on 8001, finance on 8000;
(3) finance: /receipt/scan/ currently takes {"image": "<base64>", "mime_type": ...} as
JSON — decide whether to also accept multipart/form-data for mobile uploads (recommended:
accept both, keeping the JSON path byte-compatible for the existing web ReceiptScanner)
and implement + test whichever you choose; (4) write MOBILE_API.md per backend: every endpoint the mobile app
needs, with request/response examples derived from the actual serializers. Accuracy
matters — the mobile phases build against this file. Verify: both suites still pass.
```

### M2 — Expo scaffold, dual auth, API layer
**Done when:** Expo TypeScript app with bottom tabs (Home / Focus / Finance / Settings);
`src/theme.ts` derived from `ds/tokens.css`; `src/api/client.ts` factory producing an
authed client per backend with secure-store tokens and single-flight refresh; one
Login/Register screen authenticating against **both** backends; runs in Expo Go against
LAN servers.

```
Phase M2. Create the combined mobile app: npx create-expo-app (TypeScript) at
~/Projects/lifehub-mobile.
Read first: both backends' MOBILE_API.md; both web apps' src/services/api.js and
src/context/AuthContext.js (port this logic); deepwork-planner/frontend/src/ds/tokens.css
(the visual language to translate into RN styles).
Build: (1) React Navigation bottom tabs — Home, Focus, Finance, Settings (placeholders);
(2) src/theme.ts: colors, spacing, radii, typography from tokens.css; (3) src/api/client.ts:
createApiClient(baseUrl, keyPrefix) → axios instance, expo-secure-store persistence,
401 → single-flight refresh → retry once → emit logout; instantiate financeApi (port 8000)
and deepworkApi (port 8001) with base URLs from app.config.ts extra so they're env-driven;
(4) AuthContext: login() calls BOTH backends' /auth/login/ and stores both token pairs,
failing clearly if only one succeeds; register() hits both; logout clears both — document
the "same username+password on both backends" constraint on the form; (5) Login/Register
screens using the theme. Verify in Expo Go against both LAN dev servers; write README.md
setup instructions.
```

### M3 — Focus tab (DeepWork features)
**Done when:** today's plan + task CRUD; a deep-work timer (start/pause/finish → POST
session) that computes elapsed from timestamps so backgrounding is safe, with a local
notification on completion; habit check-ins; a stats screen from `weekly-stats/`.

```
Phase M3. Implement the Focus tab in lifehub-mobile.
Read first: deepwork MOBILE_API.md; deepwork-planner/frontend/src/hooks/useTasks.js and
src/components/dashboard/ (DayView, PomodoroTimer, QuickAdd, HabitsPanel, ScoreWidget) —
port the data logic and UX, not the DOM; backend api/models.py for field semantics
(Task.type deep|shallow, status, scheduled_date/hour, duration_minutes).
Build: (1) Today screen — DailyPlan + task list, add/edit/complete; (2) Timer screen —
pick a task, start/pause/finish, elapsed computed from timestamps (never a tick counter),
POST the DeepWorkSession on finish, expo-notifications local notification at target
duration; (3) Habits screen — today's entries, tap to check in; (4) Stats screen —
weekly-stats rendered with one maintained RN chart library (justify the choice in the
worklog). Every screen needs loading/empty/error states. Test each flow in Expo Go and
record exactly what you tested.
```

### M4 — Finance tab
**Done when:** summary + spending chart; paginated, filterable transaction list with
add/edit; budgets; receipt scan (camera/gallery → multipart → review parsed items → save);
read-only portfolio.

```
Phase M4. Implement the Finance tab in lifehub-mobile.
Read first: finance MOBILE_API.md; finance-dashboard/frontend/src/components/
(SummaryCards, SpendingChart, TransactionList/Form/Filters, ReceiptScanner, HoldingsTable)
— port logic and UX; backend api/serializers.py and api/pagination.py for exact shapes.
Build: (1) Overview — monthly summary cards + category spending chart (same chart lib as
M3); (2) Transactions — paginated list matching the backend's pagination contract,
month/category filters, add/edit form; (3) Budgets; (4) Receipt scan — expo-image-picker
(camera + library) → POST /receipt/scan/ in whichever format M1 settled on (base64 JSON
today) → editable review of parsed line items → /receipt/save/; (5) Portfolio — read-only holdings + totals. Reuse M3's list/loading/
error patterns so both tabs feel identical. Test every flow including a real receipt
photo; log the results.
```

### M5 — Combined Home + AI assistant
**Done when:** Home shows one unified daily view across both backends with per-section
failure isolation; an AI chat screen streams from DeepWork's `ai/chat/` including tool
activity; pull-to-refresh; Home cards deep-link into the tabs.

```
Phase M5. Build the combined Home experience in lifehub-mobile.
Read first: both MOBILE_API.md files; deepwork-planner/backend/api/ai/DESIGN.md and
api/ai/views.py for the SSE event contract (text / tool_call / tool_result / done);
deepwork-planner/frontend/src/components/AIAssistant/useChatStream.js — the web SSE
consumer to port; and api/ai/views.py's insight endpoint.
Build: (1) Home — "Today" composite: plan + next task + focus minutes (deepworkApi),
spent today + budget status (financeApi), AI insight card from /ai/insight/; fetch in
parallel and render partially when one backend is down (per-section error, never a blank
screen); (2) AI chat screen — SSE in React Native (verify what actually works: fetch
streaming vs react-native-sse; do not assume), tool-activity indicators matching the web
UI; (3) pull-to-refresh on Home and all lists; (4) Home cards deep-link to the right
tab/screen. Test with one backend deliberately stopped and log the behaviour.
```

### M6 — Offline, robustness, release prep
**Done when:** TanStack Query manages server state with offline-tolerant reads; root error
boundary + crash-safe startup; icon/splash; EAS profile + an Android build (or the exact
blocker documented); README; closing worklog summary.

```
Phase M6. Harden and package lifehub-mobile. Read the whole src/ first.
Do: (1) adopt @tanstack/react-query for all server state — sensible staleTimes, cached
reads shown when offline with an offline banner (NetInfo), mutations that fail loudly
with a retry affordance; refactor M3–M5 screens onto it; (2) root ErrorBoundary and safe
startup (the app must render Login with no network); (3) app.json name/icon/splash from
the theme colors; (4) eas.json preview profile; produce an Android build via EAS or
document the exact blocking step; (5) README: prerequisites, env config, running against
LAN backends, building; (6) close WORKLOG.md with a track summary: what exists, known
gaps, suggested next steps.
```

---

## Optional Track P — Portfolio consumers of the design system

`OPUS_ROADMAP.md` Track C shipped `src/ds/` into both apps, but as a *copy in each repo*,
not a shared package, and the GitHub portfolio repos (TaskManagerV1.0 — Vue, WeatherApp,
react-Advance-trials) were never brought in. Only worth doing if you want the portfolio
story; the mobile app is the higher-value work.

```
Phase P1. The design system exists as src/ds/ duplicated in both React apps. Diff
finance-dashboard/frontend/src/ds against deepwork-planner/frontend/src/ds and report
every divergence. Then propose (design-system/SHARING.md, no implementation) the options
for making it a single source of truth across both apps and a future portfolio site —
npm workspaces vs a published private package vs a sync script — with the trade-offs for
two separate CRA repos plus a React Native consumer that cannot use CSS at all.
```

---

## How this delivers "what was done in each step"

The preamble's rule 7 forces a structured `WORKLOG.md` entry per phase: what changed
(with paths), decisions and why, how it was verified, deferred findings. After each
session: read the entry, skim the branch diff, merge if satisfied, tick the box.

### Progress
- [ ] R1  - [ ] R2  - [ ] R3  - [ ] R4 (optional)
- [ ] M1  - [ ] M2  - [ ] M3  - [ ] M4  - [ ] M5  - [ ] M6
- [ ] P1 (optional)
