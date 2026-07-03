import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const today = () => new Date().toISOString().split('T')[0];

// ── Daily summary — everything for one day ────────────────────────────────
export function useDailySummary(date = today()) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  const fetch = useCallback(() => {
    setLoading(true);
    api.get('/summary/', { params: { date } })
      .then(({ data }) => setSummary(data))
      .catch(() => setError('Could not load day'))
      .finally(() => setLoading(false));
  }, [date]);

  useEffect(() => { fetch(); }, [fetch]);

  const addTask = async (payload) => {
    const { data } = await api.post('/tasks/', { ...payload, scheduled_date: date });
    setSummary((prev) => prev ? { ...prev, tasks: [...prev.tasks, data], total_tasks: prev.total_tasks + 1 } : prev);
    return data;
  };

  const updateTask = async (id, payload) => {
    const { data } = await api.patch(`/tasks/${id}/`, payload);
    setSummary((prev) => prev ? {
      ...prev,
      tasks: prev.tasks.map((t) => t.id === id ? data : t),
    } : prev);
    fetch(); // refresh score
    return data;
  };

  const deleteTask = async (id) => {
    await api.delete(`/tasks/${id}/`);
    setSummary((prev) => prev ? {
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    } : prev);
    fetch();
  };

  const markDone = async (id) => {
    return updateTask(id, { status: 'done' });
  };

  return { summary, loading, error, refetch: fetch, addTask, updateTask, deleteTask, markDone };
}

// ── Sessions (Pomodoro) ────────────────────────────────────────────────────
export function useSessions(date = today()) {
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    api.get('/sessions/', { params: { date } })
      .then(({ data }) => setSessions(data.results ?? data))
      .catch(() => {});
  }, [date]);

  const startSession = async (taskId, sessionType = 'pomodoro', durationMinutes = 25) => {
    const { data } = await api.post('/sessions/', {
      task:             taskId,
      session_type:     sessionType,
      start_time:       new Date().toISOString(),
      duration_minutes: durationMinutes,
    });
    setSessions((prev) => [data, ...prev]);
    return data;
  };

  const completeSession = async (id) => {
    const { data } = await api.patch(`/sessions/${id}/`, {
      end_time: new Date().toISOString(),
    });
    setSessions((prev) => prev.map((s) => s.id === id ? data : s));
    return data;
  };

  return { sessions, startSession, completeSession };
}

// ── Habits ────────────────────────────────────────────────────────────────
export function useHabits(date = today()) {
  const [habits, setHabits] = useState([]);

  const DEFAULT_HABITS = ['Morning exercise', 'No phone before 9am', 'Read 30 minutes'];

  useEffect(() => {
    api.get('/habits/', { params: { date } })
      .then(({ data }) => {
        const existing = data.results ?? data;
        // Ensure default habits exist for new days
        const names = existing.map((h) => h.habit_name);
        const missing = DEFAULT_HABITS.filter((n) => !names.includes(n));
        if (missing.length > 0) {
          // Seed sequentially — parallel writes lock SQLite.
          (async () => {
            for (const n of missing) {
              await api.post('/habits/', { habit_name: n, date, completed: false });
            }
            const { data } = await api.get('/habits/', { params: { date } });
            setHabits(data.results ?? data);
          })();
        } else {
          setHabits(existing);
        }
      })
      .catch(() => {});
  }, [date]);

  const toggleHabit = async (id, completed) => {
    const { data } = await api.patch(`/habits/${id}/`, { completed });
    setHabits((prev) => prev.map((h) => h.id === id ? data : h));
  };

  return { habits, toggleHabit };
}

// ── Weekly stats ──────────────────────────────────────────────────────────
export function useWeeklyStats(weekStart) {
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = weekStart ? { week_start: weekStart } : {};
    api.get('/weekly-stats/', { params })
      .then(({ data }) => setStats(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [weekStart]);

  return { stats, loading };
}