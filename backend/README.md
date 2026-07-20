# Deep Work Planner — backend

Django + DRF API for the deep-work planner: tasks, focus sessions, habits,
weekly reviews, and an AI productivity coach.

## Setup

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt

cp .env.example .env    # then edit (or export the vars below)
python manage.py migrate
python manage.py runserver
```

By default the app uses SQLite and works with no configuration. The AI endpoints
work offline too: without an Anthropic key they fall back to a deterministic stub
provider (see below), so you can run and test everything without credentials.

## Environment variables

Loaded from the environment / a `.env` file via `python-dotenv`.

| Variable | Default | Purpose |
|----------|---------|---------|
| `SECRET_KEY` | dev placeholder | Django secret key (set in production) |
| `DEBUG` | `True` | Debug mode |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated allowed hosts |
| `DATABASE_URL` | — (SQLite) | Postgres URL; falls back to SQLite when unset |
| `CORS_ALLOWED_ORIGINS` | localhost:3000/3001 | Comma-separated frontend origins |
| `ANTHROPIC_API_KEY` | `""` | Enables the real Claude provider; empty ⇒ offline stub |
| `ANTHROPIC_MODEL` | `claude-3-5-sonnet-latest` | Model for the coach agent |
| `AI_CHAT_RATE` | `20/min` | Per-user rate limit for `POST /api/ai/chat/` |

## AI layer

The `api/ai` package is a tool-using agent that coaches the user on their
productivity, grounded **only** in real data returned by read-only, per-user
tools. Full design — components, the SSE event protocol, the grounding rules, and
a curl walkthrough — is in **[`api/ai/DESIGN.md`](api/ai/DESIGN.md)**.

Endpoints:

- `POST /api/ai/chat/` — JWT-auth, per-user rate-limited, streams a coaching
  reply as Server-Sent Events (`data: <json>\n\n` … `data: [DONE]\n\n`).
- `GET /api/ai/insight/` — JWT-auth. Runs the agent with a fixed internal prompt
  ("one actionable observation from the last 7 days of sessions, habits, and task
  completion") and returns it as JSON. **Cached per user per day** (Django cache);
  `?refresh=1` forces regeneration. Rendered on the dashboard as a dismissible
  card.

Both endpoints log per-request token usage to the **`AIUsage`** model
(`endpoint`, `model`, `input_tokens`, `output_tokens`, `created_at`), visible in
the Django admin.

**Caching note.** Rate limiting and the insight cache use Django's cache, which
defaults to per-process `LocMemCache`. For multi-worker production, configure a
shared backend (Redis / Memcached / database cache) so limits and cached insights
are consistent across workers.

## Tests

```bash
python manage.py test api
```

Covers the insight endpoint (cache hit/refresh, per-user isolation), the chat
rate limit (429 after the configured rate), and `AIUsage` token logging. Tests
run against the offline stub provider, so they need no API key or network.
