import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useDailySummary, useSessions, useHabits } from '../hooks/useTasks';
import './Dashboard.css';

const toDateStr = (d) => d.toISOString().split('T')[0];
const today     = () => toDateStr(new Date());

const fmtDate = (ds) => new Date(ds + 'T12:00:00').toLocaleDateString('en-GB', {
  weekday: 'long', day: 'numeric', month: 'long',
});

const HOURS = [6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21];

const TYPE_META = {
  deep:     { label: 'Deep Work', color: '#6366F1', bg: '#6366F112' },
  shallow:  { label: 'Shallow',   color: '#71717A', bg: '#71717A12' },
  admin:    { label: 'Admin',     color: '#D97706', bg: '#D9770612' },
  personal: { label: 'Personal',  color: '#16A34A', bg: '#16A34A12' },
};

const TIMER_MODES = [
  { label: 'Pomodoro', minutes: 25, type: 'pomodoro' },
  { label: '50 min',   minutes: 50, type: 'deep'     },
  { label: 'Break',    minutes:  5, type: 'break'    },
];

// ── Fixed Pomodoro timer ─────────────────────────────────────────────────────
function PomodoroTimer({ activeTask, date, onComplete }) {
  const { startSession, completeSession } = useSessions(date);

  const [modeIdx,    setModeIdx]    = useState(0);
  const [running,    setRunning]    = useState(false);
  const [secondsLeft, setSecsLeft]  = useState(25 * 60);
  const [sessionId,  setSessionId]  = useState(null);

  const intervalRef  = useRef(null);
  const sessionRef   = useRef(null);    // ← tracks session ID for async completion
  const mode         = TIMER_MODES[modeIdx];

  const total  = mode.minutes * 60;
  const pct    = secondsLeft / total;
  const circ   = 2 * Math.PI * 44;
  const offset = circ * (1 - pct);

  // Reset when mode changes
  useEffect(() => {
    clearInterval(intervalRef.current);
    setRunning(false);
    setSecsLeft(mode.minutes * 60);
    setSessionId(null);
    sessionRef.current = null;
  }, [modeIdx]); // eslint-disable-line

  const toggle = async () => {
    if (running) {
      clearInterval(intervalRef.current);
      setRunning(false);
      return;
    }

    // ✅ FIX: Start the interval immediately — don't block on API call
    setRunning(true);
    intervalRef.current = setInterval(() => {
      setSecsLeft((prev) => {
        if (prev <= 1) {
          // Timer finished
          clearInterval(intervalRef.current);
          setRunning(false);
          // Complete session in background (non-blocking)
          if (sessionRef.current) {
            completeSession(sessionRef.current).catch(() => {});
          }
          sessionRef.current = null;
          setSessionId(null);
          onComplete?.();
          return mode.minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);

    // ✅ FIX: Log session async — failure doesn't affect the timer
    try {
      const s = await startSession(
        activeTask?.id || null,
        mode.type,
        mode.minutes,
      );
      setSessionId(s.id);
      sessionRef.current = s.id;
    } catch {
      // Timer still runs — session just won't be logged
      console.warn('Session logging unavailable — timer still running');
    }
  };

  const reset = () => {
    clearInterval(intervalRef.current);
    setRunning(false);
    setSecsLeft(mode.minutes * 60);
    sessionRef.current = null;
    setSessionId(null);
  };

  const m       = Math.floor(secondsLeft / 60);
  const s       = secondsLeft % 60;
  const timeStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  const ringColor = secondsLeft < total * 0.2 ? '#EF4444' : 'var(--accent)';

  return (
    <div className="timer-wrap">
      <div className="timer-label">Focus Timer</div>
      <div className="timer-mode-tabs">
        {TIMER_MODES.map((tm, i) => (
          <button
            key={i}
            className={`mode-tab ${modeIdx === i ? 'active' : ''}`}
            onClick={() => setModeIdx(i)}
            disabled={running}
          >
            {tm.label}
          </button>
        ))}
      </div>

      <div className="timer-ring-wrap">
        <svg width="100" height="100" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="44" fill="none" stroke="var(--border2)" strokeWidth="4"/>
          <circle
            cx="50" cy="50" r="44" fill="none"
            stroke={ringColor}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            style={{
              transform: 'rotate(-90deg)',
              transformOrigin: '50% 50%',
              transition: 'stroke-dashoffset .9s linear, stroke .3s',
            }}
          />
        </svg>
        <div className="timer-time">{timeStr}</div>
      </div>

      <div className="timer-task-name">
        {activeTask ? activeTask.title : 'Select a task to focus on'}
      </div>

      <div className="timer-btns">
        <button
          className={`timer-btn ${running ? 'stop' : 'start'}`}
          onClick={toggle}
        >
          {running ? '■ Pause' : '▶ Start'}
        </button>
        <button className="timer-btn reset" onClick={reset} disabled={running}>
          Reset
        </button>
      </div>

      {sessionId && (
        <div style={{ textAlign: 'center', fontSize: '10px', color: 'var(--text3)', marginTop: '6px' }}>
          Session logged ●
        </div>
      )}
    </div>
  );
}

// ── Task block ────────────────────────────────────────────────────────────────
function TaskBlock({ task, selected, onSelect, onDone, onDelete }) {
  const meta = TYPE_META[task.type] || TYPE_META.shallow;
  return (
    <div
      className={`task-block ${task.status === 'done' ? 'done' : ''} ${selected ? 'selected' : ''}`}
      style={{ borderLeftColor: meta.color, background: selected ? meta.bg : '' }}
      onClick={() => onSelect(task)}
    >
      <span className="task-dot" style={{ background: meta.color }} />
      <span className="task-name">{task.title}</span>
      <span className="task-dur">{task.duration_minutes}m</span>
      <button
        className="task-check"
        onClick={(e) => { e.stopPropagation(); onDone(task.id); }}
      >
        {task.status === 'done' ? '✓' : ''}
      </button>
      <button
        className="task-del"
        onClick={(e) => { e.stopPropagation(); onDelete(task.id); }}
      >✕</button>
    </div>
  );
}

// ── Quick add ─────────────────────────────────────────────────────────────────
function QuickAdd({ onAdd }) {
  const [title, setTitle] = useState('');
  const [type,  setType]  = useState('deep');
  const [hour,  setHour]  = useState(new Date().getHours());

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onAdd({
      title:            title.trim(),
      type,
      scheduled_hour:   hour,
      duration_minutes: 60,
      status:           'todo',
    });
    setTitle('');
  };

  return (
    <form className="quick-add" onSubmit={submit}>
      <input
        className="quick-input"
        placeholder="Add a task and press Enter…"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        autoFocus
      />
      <div className="quick-row">
        <select className="quick-select" value={type} onChange={(e) => setType(e.target.value)}>
          {Object.entries(TYPE_META).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <select className="quick-select" value={hour} onChange={(e) => setHour(parseInt(e.target.value))}>
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h - 12}pm`}
            </option>
          ))}
        </select>
        <button type="submit" className="quick-btn">Add</button>
      </div>
    </form>
  );
}

// ── Main dashboard ────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate         = useNavigate();

  const [dateStr,    setDateStr]    = useState(today());
  const [activeTask, setActiveTask] = useState(null);

  const { summary, loading, refetch, addTask, markDone, deleteTask } = useDailySummary(dateStr);
  const { habits, toggleHabit } = useHabits(dateStr);

  const nowHour = new Date().getHours();

  const prevDay = () => {
    const d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    setDateStr(toDateStr(d));
  };

  const nextDay = () => {
    const d    = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    const next = toDateStr(d);
    if (next <= today()) setDateStr(next);
  };

  const tasksByHour = (hour) =>
    (summary?.tasks || []).filter((t) => t.scheduled_hour === hour);

  const score      = parseFloat(summary?.focus_score || 0);
  const scoreColor = score >= 70 ? '#15803D' : score >= 40 ? '#6366F1' : '#D97706';

  return (
    <div className="dw-app">
      {/* Sidebar */}
      <aside className="dw-sidebar">
        <div className="dw-logo">
          <div className="dw-logo-dot" />
          DeepWork
        </div>
        <nav className="dw-nav">
          <div className="dw-nav-item active" onClick={() => navigate('/')}>◈ Today</div>
          <div className="dw-nav-item" onClick={() => navigate('/week')}>▦ Week</div>
          <div className="dw-nav-item" onClick={() => navigate('/monthly')}>◎ Monthly</div>
          <div className="dw-nav-item" onClick={() => navigate('/review')}>✦ Review</div>
        </nav>

        <div className="dw-date-block">
          <div className="dw-date-num">{new Date(dateStr + 'T12:00:00').getDate()}</div>
          <div className="dw-date-label">
            {new Date(dateStr + 'T12:00:00').toLocaleDateString('en-GB', {
              weekday: 'long', month: 'long',
            })}
          </div>
        </div>

        <div className="score-widget">
          <div className="score-label">Focus score</div>
          <div className="score-num" style={{ color: scoreColor }}>{score.toFixed(0)}</div>
          <div className="score-bar">
            <div className="score-fill" style={{ width: `${score}%`, background: scoreColor }} />
          </div>
          <div className="score-sub">
            {score >= 80 ? '🔥 Excellent day'
             : score >= 50 ? 'Good progress'
             : score > 0  ? 'Building momentum'
             : 'Complete tasks to earn score'}
          </div>
        </div>

        <div className="sidebar-stats">
          <div className="s-stat">
            <span className="s-stat-val">{summary?.deep_hours || 0}h</span>
            <span className="s-stat-key">Deep work</span>
          </div>
          <div className="s-stat">
            <span className="s-stat-val">{summary?.done_tasks || 0}/{summary?.total_tasks || 0}</span>
            <span className="s-stat-key">Done</span>
          </div>
          <div className="s-stat">
            <span className="s-stat-val">{summary?.pomodoros || 0}</span>
            <span className="s-stat-key">Pomodoros</span>
          </div>
        </div>

        <button className="dw-logout" onClick={() => { logout(); navigate('/login'); }}>
          Sign out
        </button>
      </aside>

      {/* Day view */}
      <main className="dw-main">
        <div className="dw-header">
          <div className="dw-header-left">
            <button className="nav-arrow" onClick={prevDay}>‹</button>
            <h1 className="dw-title">{fmtDate(dateStr)}</h1>
            <button className="nav-arrow" onClick={nextDay} disabled={dateStr === today()}>›</button>
          </div>
        </div>

        <QuickAdd onAdd={addTask} />

        <div className="day-view">
          {loading
            ? [...Array(6)].map((_, i) => <div key={i} className="slot-skeleton" />)
            : HOURS.map((hour) => {
                const hourTasks = tasksByHour(hour);
                const isNow     = hour === nowHour && dateStr === today();
                return (
                  <div key={hour} className={`time-slot ${isNow ? 'now' : ''}`}>
                    <div className="time-label">
                      {hour < 12 ? `${hour}am` : hour === 12 ? '12pm' : `${hour - 12}pm`}
                    </div>
                    <div className="slot-tasks">
                      {hourTasks.map((t) => (
                        <TaskBlock
                          key={t.id}
                          task={t}
                          selected={activeTask?.id === t.id}
                          onSelect={setActiveTask}
                          onDone={markDone}
                          onDelete={deleteTask}
                        />
                      ))}
                      {!hourTasks.length && (
                        <div className="slot-empty">
                          + {hour < 12 ? `${hour}am` : `${hour - 12}pm`}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
          }
        </div>
      </main>

      {/* Right panel */}
      <aside className="dw-right">
        <PomodoroTimer
          activeTask={activeTask}
          date={dateStr}
          onComplete={refetch}
        />

        <div className="habits-section">
          <div className="habits-label">Habits</div>
          {habits.map((h) => (
            <div key={h.id} className="habit-row">
              <span className="habit-name">{h.habit_name}</span>
              <button
                className={`habit-check ${h.completed ? 'done' : ''}`}
                onClick={() => toggleHabit(h.id, !h.completed)}
              >
                {h.completed ? '✓' : ''}
              </button>
            </div>
          ))}
        </div>

        <div className="type-legend">
          <div className="legend-label">Task types</div>
          {Object.entries(TYPE_META).map(([k, v]) => (
            <div key={k} className="legend-row">
              <span className="legend-dot" style={{ background: v.color }} />
              <span className="legend-name">{v.label}</span>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}