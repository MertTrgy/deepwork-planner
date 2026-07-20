"""
api/ai/tools.py — the agent's data tools.

Every tool is READ-ONLY and strictly scoped to a single user: each handler
takes the ``user`` as its first argument and only ever queries that user's rows.
The coach model is told to ground every claim in these tool results, so the
tools are the single source of truth for any number the model states.

Public surface:
    TOOL_SCHEMAS         list[dict]  — Anthropic tool schemas (name/description/input_schema)
    execute_tool(user, name, tool_input) -> dict   — dispatch + run a tool for a user

Handlers return plain JSON-serialisable dicts. They never raise for "no data" —
they return empty/zeroed structures so the model can say "you have nothing
logged" rather than guessing.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta

from django.db.models import Sum

from api.models import Task, DeepWorkSession, HabitEntry


# ── helpers ────────────────────────────────────────────────────────────────────

def _parse_date(value: str | None) -> date:
    """Parse a YYYY-MM-DD string, defaulting to today on empty/invalid input."""
    if not value:
        return date.today()
    try:
        return datetime.strptime(value, '%Y-%m-%d').date()
    except (ValueError, TypeError):
        return date.today()


def _parse_week_start(value: str | None) -> date:
    """Return the Monday of the requested week (or the current week)."""
    d = _parse_date(value)
    return d - timedelta(days=d.weekday())


def _task_dict(t: Task) -> dict:
    return {
        'id': t.id,
        'title': t.title,
        'type': t.type,
        'priority': t.priority,
        'status': t.status,
        'scheduled_date': str(t.scheduled_date),
        'scheduled_hour': t.scheduled_hour,
        'duration_minutes': t.duration_minutes,
    }


def _focus_score(tasks_qs, pomodoros: int) -> float:
    """Mirror DailyPlan.compute_focus_score (50% deep / 30% completion / 20% pomodoro)."""
    total = tasks_qs.count()
    if total == 0:
        return 0.0
    done       = tasks_qs.filter(status=Task.DONE).count()
    deep_total = tasks_qs.filter(type=Task.DEEP).count()
    deep_done  = tasks_qs.filter(type=Task.DEEP, status=Task.DONE).count()

    completion_score = (done / total) * 30
    deep_score       = (deep_done / deep_total) * 50 if deep_total else 0
    pomo_score       = min(pomodoros * 5, 20)
    return round(completion_score + deep_score + pomo_score, 1)


# ── tool handlers ──────────────────────────────────────────────────────────────

def list_tasks(user, date: str | None = None, status: str | None = None,
               type: str | None = None, limit: int = 50) -> dict:
    """Return the user's tasks, optionally filtered."""
    qs = Task.objects.filter(user=user)
    if date:
        qs = qs.filter(scheduled_date=_parse_date(date))
    if status:
        qs = qs.filter(status=status)
    if type:
        qs = qs.filter(type=type)
    qs = qs[: max(1, min(int(limit or 50), 200))]
    return {'tasks': [_task_dict(t) for t in qs], 'count': len(qs)}


def daily_summary(user, date: str | None = None) -> dict:
    """Focus score and task/session breakdown for a single day."""
    day = _parse_date(date)
    tasks    = Task.objects.filter(user=user, scheduled_date=day)
    sessions = DeepWorkSession.objects.filter(user=user, start_time__date=day)

    total     = tasks.count()
    done      = tasks.filter(status=Task.DONE).count()
    deep      = tasks.filter(type=Task.DEEP).count()
    deep_done = tasks.filter(type=Task.DEEP, status=Task.DONE).count()
    pomodoros = sessions.filter(session_type='pomodoro', end_time__isnull=False).count()

    deep_minutes = sessions.filter(
        session_type__in=['pomodoro', 'deep'], end_time__isnull=False,
    ).aggregate(t=Sum('duration_minutes'))['t'] or 0

    return {
        'date': str(day),
        'focus_score': _focus_score(tasks, pomodoros),
        'total_tasks': total,
        'done_tasks': done,
        'deep_tasks': deep,
        'deep_done': deep_done,
        'pomodoros': pomodoros,
        'deep_minutes': deep_minutes,
        'deep_hours': round(deep_minutes / 60, 1),
        'completion_rate': round(done / total * 100, 1) if total else 0,
    }


def weekly_stats(user, week_start: str | None = None) -> dict:
    """Per-day focus scores and weekly totals for the analytics view."""
    start = _parse_week_start(week_start)
    days = []
    for i in range(7):
        day = start + timedelta(days=i)
        tasks    = Task.objects.filter(user=user, scheduled_date=day)
        sessions = DeepWorkSession.objects.filter(
            user=user, start_time__date=day, end_time__isnull=False,
        )
        pomos = sessions.filter(session_type='pomodoro').count()
        deep_mins = sessions.filter(
            session_type__in=['pomodoro', 'deep'],
        ).aggregate(t=Sum('duration_minutes'))['t'] or 0
        days.append({
            'date': str(day),
            'weekday': day.strftime('%a'),
            'focus_score': _focus_score(tasks, pomos),
            'total_tasks': tasks.count(),
            'done_tasks': tasks.filter(status=Task.DONE).count(),
            'deep_hours': round(deep_mins / 60, 1),
            'pomodoros': pomos,
        })

    total_tasks = sum(d['total_tasks'] for d in days)
    done_tasks  = sum(d['done_tasks'] for d in days)
    return {
        'week_start': str(start),
        'week_end': str(start + timedelta(days=6)),
        'days': days,
        'avg_focus_score': round(sum(d['focus_score'] for d in days) / 7, 1),
        'total_deep_hours': round(sum(d['deep_hours'] for d in days), 1),
        'total_tasks': total_tasks,
        'done_tasks': done_tasks,
        'completion_rate': round(done_tasks / total_tasks * 100, 1) if total_tasks else 0,
    }


def list_focus_sessions(user, date: str | None = None, limit: int = 50) -> dict:
    """Return logged deep-work / pomodoro sessions for a day."""
    qs = DeepWorkSession.objects.filter(user=user)
    if date:
        qs = qs.filter(start_time__date=_parse_date(date))
    qs = qs[: max(1, min(int(limit or 50), 200))]
    sessions = [{
        'id': s.id,
        'session_type': s.session_type,
        'start_time': s.start_time.isoformat() if s.start_time else None,
        'end_time': s.end_time.isoformat() if s.end_time else None,
        'duration_minutes': s.duration_minutes,
        'interruptions': s.interruptions,
        'completed': s.end_time is not None,
    } for s in qs]
    return {'sessions': sessions, 'count': len(sessions)}


def habit_status(user, date: str | None = None) -> dict:
    """Return habit entries for a day (completed / not)."""
    day = _parse_date(date)
    entries = HabitEntry.objects.filter(user=user, date=day)
    habits = [{'habit_name': h.habit_name, 'completed': h.completed} for h in entries]
    return {
        'date': str(day),
        'habits': habits,
        'completed_count': sum(1 for h in habits if h['completed']),
        'total_count': len(habits),
    }


def productivity_trend(user, days: int = 7) -> dict:
    """Focus score for each of the last N days (default 7) — good for coaching."""
    n = max(1, min(int(days or 7), 60))
    today = date.today()
    trend = []
    for i in range(n - 1, -1, -1):
        day = today - timedelta(days=i)
        tasks = Task.objects.filter(user=user, scheduled_date=day)
        pomos = DeepWorkSession.objects.filter(
            user=user, start_time__date=day,
            session_type='pomodoro', end_time__isnull=False,
        ).count()
        trend.append({'date': str(day), 'focus_score': _focus_score(tasks, pomos)})

    scored = [d['focus_score'] for d in trend]
    return {
        'days': n,
        'trend': trend,
        'average_focus_score': round(sum(scored) / len(scored), 1) if scored else 0,
    }


# ── registry ───────────────────────────────────────────────────────────────────

_DATE_PROP = {'type': 'string', 'description': 'Date as YYYY-MM-DD. Defaults to today if omitted.'}

TOOLS = {
    'list_tasks': {
        'handler': list_tasks,
        'schema': {
            'name': 'list_tasks',
            'description': "List the user's planned tasks, optionally filtered by "
                           "date, status, or type. Use this to see what is on the plan.",
            'input_schema': {
                'type': 'object',
                'properties': {
                    'date': _DATE_PROP,
                    'status': {'type': 'string', 'enum': ['todo', 'in_progress', 'done', 'skipped']},
                    'type': {'type': 'string', 'enum': ['deep', 'shallow', 'admin', 'personal']},
                    'limit': {'type': 'integer', 'description': 'Max tasks to return (default 50).'},
                },
            },
        },
    },
    'daily_summary': {
        'handler': daily_summary,
        'schema': {
            'name': 'daily_summary',
            'description': "Get the focus score and task/deep-work breakdown for one day. "
                           "The authoritative source for a day's numbers.",
            'input_schema': {
                'type': 'object',
                'properties': {'date': _DATE_PROP},
            },
        },
    },
    'weekly_stats': {
        'handler': weekly_stats,
        'schema': {
            'name': 'weekly_stats',
            'description': "Get per-day focus scores and weekly totals (deep hours, "
                           "completion rate) for the week containing the given date.",
            'input_schema': {
                'type': 'object',
                'properties': {
                    'week_start': {'type': 'string',
                                   'description': 'Any date in the target week (YYYY-MM-DD). '
                                                  'Defaults to the current week.'},
                },
            },
        },
    },
    'list_focus_sessions': {
        'handler': list_focus_sessions,
        'schema': {
            'name': 'list_focus_sessions',
            'description': "List logged deep-work and pomodoro sessions for a day, "
                           "including interruptions and whether each was completed.",
            'input_schema': {
                'type': 'object',
                'properties': {
                    'date': _DATE_PROP,
                    'limit': {'type': 'integer', 'description': 'Max sessions (default 50).'},
                },
            },
        },
    },
    'habit_status': {
        'handler': habit_status,
        'schema': {
            'name': 'habit_status',
            'description': "Get the user's habit entries for a day and how many were completed.",
            'input_schema': {
                'type': 'object',
                'properties': {'date': _DATE_PROP},
            },
        },
    },
    'productivity_trend': {
        'handler': productivity_trend,
        'schema': {
            'name': 'productivity_trend',
            'description': "Get the focus score for each of the last N days plus the average. "
                           "Use this to spot trends before giving coaching advice.",
            'input_schema': {
                'type': 'object',
                'properties': {
                    'days': {'type': 'integer',
                             'description': 'How many days back to include (default 7, max 60).'},
                },
            },
        },
    },
}

# The exact list handed to the model.
TOOL_SCHEMAS = [entry['schema'] for entry in TOOLS.values()]


class UnknownToolError(Exception):
    """Raised when the model requests a tool that does not exist."""


def execute_tool(user, name: str, tool_input: dict | None) -> dict:
    """
    Run tool ``name`` for ``user`` with ``tool_input`` and return its result dict.

    Always scoped to ``user``. Raises UnknownToolError for an unregistered name;
    argument errors are caught and returned as ``{"error": ...}`` so one bad tool
    call cannot crash the whole agent turn.
    """
    entry = TOOLS.get(name)
    if entry is None:
        raise UnknownToolError(f"Unknown tool: {name}")

    kwargs = dict(tool_input or {})
    try:
        return entry['handler'](user, **kwargs)
    except TypeError as e:
        # Bad/extra arguments from the model — surface as data, don't crash.
        return {'error': f'Invalid arguments for {name}: {e}'}
    except Exception as e:  # pragma: no cover - defensive
        return {'error': f'{name} failed: {e}'}
