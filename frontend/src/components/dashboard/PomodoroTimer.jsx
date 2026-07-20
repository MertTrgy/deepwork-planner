import { useState, useEffect, useRef } from 'react';
import { SegmentedControl, Button } from '../../ds';
import { useSessions } from '../../hooks/useTasks';
import { TIMER_MODES } from './constants';
import './PomodoroTimer.css';

/** Focus timer for the right rail — design-system SegmentedControl + Buttons. */
export default function PomodoroTimer({ activeTask, date, onComplete }) {
  const { startSession, completeSession } = useSessions(date);

  const [modeIdx, setModeIdx]       = useState(0);
  const [running, setRunning]       = useState(false);
  const [secondsLeft, setSecsLeft]  = useState(25 * 60);
  const [sessionId, setSessionId]   = useState(null);

  const intervalRef = useRef(null);
  const sessionRef  = useRef(null);
  const mode        = TIMER_MODES[modeIdx];

  const total  = mode.minutes * 60;
  const circ   = 2 * Math.PI * 44;
  const offset = circ * (1 - secondsLeft / total);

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
    setRunning(true);
    intervalRef.current = setInterval(() => {
      setSecsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(intervalRef.current);
          setRunning(false);
          if (sessionRef.current) completeSession(sessionRef.current).catch(() => {});
          sessionRef.current = null;
          setSessionId(null);
          onComplete?.();
          return mode.minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);

    try {
      const s = await startSession(activeTask?.id || null, mode.type, mode.minutes);
      setSessionId(s.id);
      sessionRef.current = s.id;
    } catch {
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

  const m = Math.floor(secondsLeft / 60);
  const s = secondsLeft % 60;
  const timeStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  const ringColor = secondsLeft < total * 0.2 ? 'var(--color-danger-solid)' : 'var(--color-primary)';

  return (
    <div className="timer-wrap">
      <div className="timer-label">Focus Timer</div>

      <SegmentedControl
        size="sm"
        value={mode.type}
        options={TIMER_MODES.map((tm) => ({ label: tm.label, value: tm.type, disabled: running }))}
        onChange={(val) => setModeIdx(TIMER_MODES.findIndex((tm) => tm.type === val))}
      />

      <div className="timer-ring-wrap">
        <svg width="100" height="100" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="44" fill="none" stroke="var(--color-border-strong)" strokeWidth="4" />
          <circle
            cx="50" cy="50" r="44" fill="none"
            stroke={ringColor} strokeWidth="4" strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={offset}
            style={{ transform: 'rotate(-90deg)', transformOrigin: '50% 50%', transition: 'stroke-dashoffset .9s linear, stroke .3s' }}
          />
        </svg>
        <div className="timer-time">{timeStr}</div>
      </div>

      <div className="timer-task-name">{activeTask ? activeTask.title : 'Select a task to focus on'}</div>

      <div className="timer-btns">
        <Button variant={running ? 'danger' : 'primary'} onClick={toggle}>
          {running ? '■ Pause' : '▶ Start'}
        </Button>
        <Button variant="secondary" onClick={reset} disabled={running}>Reset</Button>
      </div>

      {sessionId && <div className="timer-logged">Session logged ●</div>}
    </div>
  );
}
