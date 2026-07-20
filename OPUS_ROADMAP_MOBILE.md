# Opus Roadmap 2 — Robustness + Combined Mobile App

Companion to `OPUS_ROADMAP.md`. Two tracks:

- **Track R — Robustness:** production-harden both Django backends and both React frontends.
- **Track M — Mobile:** one React Native (Expo) app combining Finance Dashboard + DeepWork Planner, talking to both backends (kept separate, unified auth story).

**Sequencing with the first roadmap:** R can start anytime (ideally after A3 so it hardens the reorganized structure). M needs R1+R2 done (mobile depends on stable, env-configurable APIs). Track C's `tokens.css` feeds M2's theme, but M doesn't block on C.

---

## The Session Preamble — paste this FIRST in every Opus 4.8 session

This block makes Opus work the way this plan was built: survey before editing, verify before claiming done, log everything.

```
You are working on Barış's projects: finance-dashboard (Django 4.2+/DRF/SimpleJWT + React 18 CRA)
and deepwork-planner (same stack, React 19). Operating rules — follow them strictly:

1. SURVEY FIRST. Before writing any code, read every file the phase prompt lists, plus anything
   they import that you'll touch. Never assume a function's shape — check it.
2. ONE PHASE ONLY. Work only on the current phase. If you notice out-of-scope problems, list them
   under "Deferred findings" in the worklog instead of fixing them.
3. PRESERVE CONTRACTS. Existing URL paths, response JSON shapes, and auth flows must not change
   unless the phase explicitly says so.
4. VERIFY BEFORE DONE. Run the checks the phase's "Done when" lists (tests, manage.py check,
   npm/expo build). If something fails, fix it or report it — never claim done with failing checks.
5. SMALL, EXPLAINED DECISIONS. When you must choose (library, pattern), state the choice and
   one-line rationale in the worklog. Prefer boring, well-supported options; avoid new dependencies
   unless clearly justified.
6. LOG YOUR WORK. Before finishing, append to WORKLOG.md in the repo you worked in:
   ## <date> — Phase <ID>: <title>
   - What I did: (bullet per meaningful change, with file paths)
   - Decisions & why:
   - How I verified:
   - Deferred findings:
7. Read OPUS_ROADMAP_MOBILE.md (and OPUS_ROADMAP.md if referenced) for ground truth before starting.

Current phase: <PHASE ID>. The phase prompt follows.
```

Then paste the phase prompt. The WORKLOG.md entries are your "what was done in each step" record — review them after every session.

---

## Track R — Make both apps robust

### R1 — Finance backend hardening
**Done when:** settings read `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, DB config from env (`.env.example` committed); `dj-database-url`, `psycopg2-binary`, `gunicorn` added (SQLite stays the dev default); DRF global exception handling returns consistent JSON errors; logging configured (requests, AI/market/OCR service errors); DRF throttling on auth + AI + OCR endpoints; security checklist passes (`manage.py check --deploy` warnings resolved or documented); critical-path tests exist (auth, transactions CRUD, summary, receipt scan with fake engine) and pass.

**Opus prompt:**
```
Phase R1. Harden finance-dashboard/backend for production readiness.
Read first: backend/backend/settings.py, api/urls.py, requirements.txt, the api/ structure
(if OPUS_ROADMAP.md phase A3 is done, it's service/view packages; otherwise flat files), test.py.
Do: (1) env-driven settings via python-dotenv (SECRET_KEY, DEBUG, ALLOWED_HOSTS, DATABASE_URL via
dj-database-url with SQLite fallback) + .env.example; (2) add dj-database-url, psycopg2-binary,
gunicorn to requirements; (3) custom DRF exception handler → consistent {"error": {code, message}}
JSON, no stack traces to clients; (4) LOGGING config: console + rotating file, WARNING+ for
third-party, INFO for api.*; wrap external calls (market data, AI providers, tesseract) so failures
return clean 502/503 JSON instead of 500s; (5) DRF throttle rates: anon auth endpoints, ai/chat,
receipt/scan; (6) resolve manage.py check --deploy findings (SECURE_* flags behind a PROD env
switch); (7) tests for auth flow, Transaction CRUD + permissions (user isolation!), summary/,
receipt scan with a stubbed OCR engine. All tests green.
```

### R2 — DeepWork backend hardening
**Done when:** same treatment as R1 (it already has dj-database-url/psycopg2/gunicorn in requirements — wire them up); user-isolation tests for every ViewSet (tasks/plans/sessions/habits/reviews); throttling on auth + `ai/chat/` (if Track B done); consistent error JSON; `manage.py check --deploy` clean under PROD switch.

**Opus prompt:**
```
Phase R2. Apply the R1 hardening pattern to deepwork-planner/backend.
Read first: backend/backend/settings.py, api/urls.py, api/views.py, api/models.py, requirements.txt,
and finance-dashboard's WORKLOG.md R1 entry + its settings.py — mirror the same conventions exactly
(env names, exception handler shape, logging config) so both backends behave identically.
Additionally: write user-isolation tests for every ViewSet (user A must never see user B's tasks,
plans, sessions, habits, reviews — verify querysets filter by request.user and fix any that don't).
If api/ai/ exists (Track B), throttle ai/chat/ and cover it with a smoke test. All tests green.
```

### R3 — Frontend robustness (both apps)
**Done when:** both frontends read the API base URL from env (`REACT_APP_API_URL`); axios layer has response interceptors: 401 → token refresh → retry once → logout on failure; global error boundary (DeepWork lacks one — port Finance's); loading/empty/error states on every data-fetching page; `npm run build` clean for both; a GitHub Actions workflow per repo runs backend tests + frontend build on push.

**Opus prompt:**
```
Phase R3. Make both React frontends robust. Read first: each app's src/services/api.js,
src/context/AuthContext.js, all pages; finance's components/ErrorBoundary.js and Toast.js.
Do, in BOTH apps identically: (1) API base URL from process.env.REACT_APP_API_URL with localhost
fallback + .env.example; (2) axios interceptor: on 401, call /auth/refresh/ with the stored refresh
token, retry the original request once, hard-logout on refresh failure — handle concurrent 401s
with a single in-flight refresh; (3) DeepWork: add ErrorBoundary + Toast (copy finance's pattern,
or the design-system versions if Track C is done); (4) audit every page for loading / empty / error
UI — add what's missing, minimal styling; (5) .github/workflows/ci.yml in each repo: python tests +
npm ci && npm run build on push. Verify both apps build and login/refresh works against a dev server.
```

---

## Track M — One mobile app for both

Architecture (decided): **Expo (React Native, TypeScript) + React Navigation tabs**, both Django backends kept separate. The app holds **two JWT sessions** — one per backend — behind a single login screen. `expo-secure-store` for tokens, one shared API-client factory with per-backend base URL and refresh logic (mirrors R3).

Repo: create `~/Projects/lifehub-mobile` (rename freely) as a new Expo app. Its WORKLOG.md is the step-by-step record.

### M1 — Backend prep for mobile
**Done when:** both backends verified reachable from a phone on LAN (dev) — `ALLOWED_HOSTS`/CORS notes documented; JWT lifetimes set sanely for mobile (short access / long refresh, rotation on); receipt scan endpoint accepts multipart image upload from mobile (verify content-type handling); a `MOBILE_API.md` in each backend documents every endpoint the app will use (method, path, auth, request/response example) — generated by reading urls.py + views, not invented.

**Opus prompt:**
```
Phase M1. Prepare both backends for a React Native client. Work in finance-dashboard/backend and
deepwork-planner/backend. Read each settings.py, urls.py, and the view code for every endpoint.
Do per backend: (1) SIMPLE_JWT config: ACCESS_TOKEN_LIFETIME ~15min, REFRESH_TOKEN_LIFETIME ~30d,
ROTATE_REFRESH_TOKENS + BLACKLIST (add token_blacklist app); (2) confirm/adjust ALLOWED_HOSTS +
CORS for LAN dev access and document the dev-server run command (runserver 0.0.0.0:8000 / :8001);
(3) finance: verify /receipt/scan/ handles multipart/form-data image upload (test with curl -F);
(4) write MOBILE_API.md: table of every endpoint the mobile app needs (auth, tasks, plans, sessions,
habits, summary, weekly-stats | transactions, categories, budgets, summary, receipt, portfolio,
ai/chat) with real request/response shapes taken from the serializers — accuracy matters, the
mobile phases build against this file.
```

### M2 — Expo scaffold + auth + API layer
**Done when:** new Expo app (TypeScript, React Navigation: bottom tabs Home / Focus / Finance / Settings); theme constants (from Track C `tokens.css` if it exists, else extracted from the two web apps); `src/api/client.ts` factory producing an authed axios instance per backend (secure-store tokens, single-flight refresh, logout event); single Login/Register screen that authenticates against **both** backends and stores both token pairs (registration hits both; document the "same email+password on both" constraint on the form); app runs in Expo Go against LAN backends.

**Opus prompt:**
```
Phase M2. Create the combined mobile app. New Expo app (npx create-expo-app, TypeScript) at
lifehub-mobile/. Read first: both backends' MOBILE_API.md (from M1), both web apps'
src/services/api.js + AuthContext.js (port their logic), design-system/tokens.css if present.
Build: (1) React Navigation bottom tabs: Home, Focus (deepwork), Finance, Settings — placeholder
screens; (2) src/theme.ts from the design tokens; (3) src/api/client.ts: createApiClient(baseUrl,
storageKeyPrefix) → axios instance with expo-secure-store token persistence, 401 → single-flight
refresh → retry once → emit logout; instantiate financeApi + deepworkApi with base URLs from
app.config.ts extra (env-driven); (4) AuthContext: login(email, pw) calls BOTH backends' /auth/login/,
stores both pairs, fails clearly if only one succeeds; register() hits both /auth/register/;
logout clears both; (5) Login/Register screens using theme. Verify in Expo Go against both dev
servers on LAN; document setup in README.md.
```

### M3 — Focus (DeepWork) features
**Done when:** Focus tab has: today's plan + task list (CRUD, complete/uncomplete), a deep-work session timer (start/pause/finish → POST to sessions API; local notification when a session completes; timer survives app background via timestamps, not tick-counting), habit check-ins, and a stats screen (weekly-stats rendered with a RN chart lib). All against the real API.

**Opus prompt:**
```
Phase M3. Implement the Focus tab in lifehub-mobile. Read first: deepwork MOBILE_API.md,
deepwork-planner/frontend/src/pages/Dashboard.js + hooks/useTasks.js (port the data logic, not the
DOM), api/models.py for field semantics.
Build: (1) Today screen: DailyPlan + tasks list, add/edit/complete tasks (deepworkApi); (2) Session
timer screen: pick a task, start/pause/finish; compute elapsed from timestamps so backgrounding is
safe; on finish POST the session; expo-notifications local notification at target duration;
(3) Habits screen: today's entries, tap to check in; (4) Stats screen: weekly-stats endpoint →
bar/line charts (pick one maintained RN chart lib, justify in worklog); (5) loading/error/empty
states per R3 standards. Test each flow in Expo Go and record what you tested in the worklog.
```

### M4 — Finance features
**Done when:** Finance tab has: summary cards + spending chart, transactions list (paginated, filter by category/month) with add/edit, budgets view, receipt scan (camera/gallery → multipart POST → review parsed items → save), and a read-only portfolio screen. All against the real API.

**Opus prompt:**
```
Phase M4. Implement the Finance tab in lifehub-mobile. Read first: finance MOBILE_API.md,
finance-dashboard/frontend/src/components/ (SummaryCards, TransactionList/Form/Filters,
ReceiptScanner, HoldingsTable — port logic and UX, not DOM), api/serializers.py.
Build: (1) Overview screen: monthly summary cards + category spending chart (same chart lib as M3);
(2) Transactions screen: paginated list (match the backend's pagination), month/category filters,
add/edit form; (3) Budgets screen; (4) Receipt scan: expo-image-picker (camera + library) →
multipart POST /receipt/scan/ → editable review of parsed line items → /receipt/save/; (5) Portfolio
screen: read-only holdings + totals. Reuse M3's list/error/loading patterns so both tabs feel
identical. Test every flow incl. a real receipt photo; log results.
```

### M5 — Combined Home + AI assistant
**Done when:** Home tab shows one unified daily view (today's plan/sessions from deepwork + today's spending/budget status from finance + one AI insight if Track B's `ai/insight/` exists); a chat screen talks to an AI endpoint with streaming (deepwork's `ai/chat/` if Track B done, else finance's existing one), rendering tool-activity/status; pull-to-refresh everywhere; cross-tab navigation from Home cards.

**Opus prompt:**
```
Phase M5. Build the combined Home experience in lifehub-mobile. Read first: both MOBILE_API.md files,
the Home-relevant screens from M3/M4, and the AI endpoint implementation you'll target
(deepwork-planner backend/api/ai/ if it exists, else finance-dashboard's ai_views.py — check both,
state which you chose and why).
Build: (1) Home screen: "Today" composite — plan + next task + focus minutes so far (deepworkApi),
spent today + budget status (financeApi), AI insight card if available; parallel fetches, partial
rendering when one backend is down (show per-section error, never a blank screen); (2) AI chat
screen: streaming consumption (SSE via fetch/react-native-sse — verify what works in RN, don't
assume), tool-activity indicators, history kept in memory; (3) pull-to-refresh on Home and all list
screens; (4) tapping Home cards deep-links to the right tab/screen. Test with one backend
deliberately stopped; log behavior.
```

### M6 — Robustness + release prep
**Done when:** server state cached with TanStack Query (offline-tolerant reads, mutation error recovery); global error boundary + crash-safe startup; app icon/splash; EAS build profile configured and an Android build produced (iOS documented); README covers setup, env config, build; final WORKLOG review entry summarizing the whole track.

**Opus prompt:**
```
Phase M6. Harden and package lifehub-mobile. Read the whole src/ first.
Do: (1) introduce @tanstack/react-query for all server state: sensible staleTimes, cached reads
shown when offline with an "offline" banner (NetInfo), mutations queue-or-fail with clear toasts —
refactor M3–M5 screens onto it; (2) root ErrorBoundary + safe startup (app must render Login even
with no network); (3) app.json: name, icon, splash (simple, from theme colors); (4) eas.json with
a preview profile; produce an Android .apk/.aab via EAS or document the exact blocking step;
(5) README.md: prerequisites, .env setup, running against LAN backends, building; (6) close the
worklog with a track summary: what exists, known gaps, suggested next steps.
```

---

## How this delivers "what was done in each step"

Every phase prompt + the preamble's rule 6 forces Opus to append a structured entry to the repo's `WORKLOG.md` (what changed, file paths, decisions, verification, deferred findings). After each session: read the worklog entry, skim the branch diff, merge if satisfied, tick the box below. That worklog is the running implementation record for all of it.

### Progress
- [ ] R1  - [ ] R2  - [ ] R3
- [ ] M1  - [ ] M2  - [ ] M3  - [ ] M4  - [ ] M5  - [ ] M6
