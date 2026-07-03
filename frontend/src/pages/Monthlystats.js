import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './MonthlyStats.css';

const scoreToShade = (score) => {
  if (score <= 0)  return '#1A1A1A'; // no data
  if (score < 20)  return '#312E81';
  if (score < 40)  return '#3730A3';
  if (score < 60)  return '#4338CA';
  if (score < 80)  return '#6366F1';
  return '#818CF8';                  // excellent
};

function useMonthlyData(year, month) {
  const [data,    setData]    = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const days   = new Date(year, month, 0).getDate(); // days in month
    const dates  = Array.from({ length: days }, (_, i) => {
      const d = `${year}-${String(month).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`;
      return d;
    });

    // Fetch weekly stats for each week in the month
    const weekStarts = [];
    dates.forEach((d) => {
      const date = new Date(d + 'T12:00:00');
      const mon  = new Date(date);
      mon.setDate(date.getDate() - (date.getDay() || 7) + 1);
      const ws = mon.toISOString().split('T')[0];
      if (!weekStarts.includes(ws)) weekStarts.push(ws);
    });

    Promise.all(weekStarts.map((ws) =>
      api.get('/weekly-stats/', { params: { week_start: ws } })
        .then((r) => r.data.days)
        .catch(() => [])
    )).then((results) => {
      const allDays = results.flat();
      const mapped  = dates.map((d) => {
        const found = allDays.find((day) => day.date === d);
        return {
          date:        d,
          focus_score: found?.focus_score || 0,
          deep_hours:  found?.deep_hours  || 0,
          done_tasks:  found?.done_tasks  || 0,
          total_tasks: found?.total_tasks || 0,
        };
      });
      setData(mapped);
      setLoading(false);
    });
  }, [year, month]);

  return { data, loading };
}

export default function MonthlyStats() {
  const navigate      = useNavigate();
  const { logout }    = useAuth();
  const now           = new Date();
  const [year,  setYear]  = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const { data, loading } = useMonthlyData(year, month);
  const [tooltip, setTooltip] = useState(null);

  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString('en-GB', {
    month: 'long', year: 'numeric',
  });

  const prevMonth = () => {
    if (month === 1) { setYear((y) => y - 1); setMonth(12); }
    else setMonth((m) => m - 1);
  };

  const nextMonth = () => {
    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
    if (isCurrentMonth) return;
    if (month === 12) { setYear((y) => y + 1); setMonth(1); }
    else setMonth((m) => m + 1);
  };

  // Build calendar grid — pad start of month to correct weekday
  const firstDay     = new Date(year, month - 1, 1).getDay(); // 0=Sun
  const startPad     = firstDay === 0 ? 6 : firstDay - 1;     // Mon=0
  const calendarDays = [...Array(startPad).fill(null), ...data];

  // Monthly aggregates
  const activeDays   = data.filter((d) => d.focus_score > 0).length;
  const avgScore     = activeDays
    ? Math.round(data.reduce((s, d) => s + d.focus_score, 0) / activeDays)
    : 0;
  const totalDeep    = data.reduce((s, d) => s + d.deep_hours, 0).toFixed(1);
  const totalDone    = data.reduce((s, d) => s + d.done_tasks, 0);
  const bestDay      = data.reduce((b, d) => d.focus_score > (b?.focus_score || 0) ? d : b, null);

  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;

  return (
    <div className="ms-page">
      <aside className="dw-sidebar">
        <div className="dw-logo"><div className="dw-logo-dot" />DeepWork</div>
        <nav className="dw-nav">
          <div className="dw-nav-item" onClick={() => navigate('/')}>◈ Today</div>
          <div className="dw-nav-item" onClick={() => navigate('/week')}>▦ Week</div>
          <div className="dw-nav-item active">◎ Monthly</div>
          <div className="dw-nav-item" onClick={() => navigate('/review')}>✦ Review</div>
        </nav>
        <button className="dw-logout" onClick={() => { logout(); navigate('/login'); }}>Sign out</button>
      </aside>

      <main className="ms-main">
        <div className="ms-header">
          <div className="ms-nav">
            <button className="nav-arrow" onClick={prevMonth}>‹</button>
            <h1 className="ms-title">{monthLabel}</h1>
            <button className="nav-arrow" onClick={nextMonth} disabled={isCurrentMonth}>›</button>
          </div>
        </div>

        {loading ? (
          <div className="ms-loading">
            {[...Array(4)].map((_, i) => <div key={i} className="ws-skeleton" />)}
          </div>
        ) : (
          <>
            {/* Summary cards */}
            <div className="ms-cards">
              <div className="ms-card">
                <span className="ms-card-label">Active days</span>
                <span className="ms-card-val">{activeDays}</span>
                <span className="ms-card-sub">/ {data.length} days</span>
              </div>
              <div className="ms-card">
                <span className="ms-card-label">Avg focus score</span>
                <span className="ms-card-val" style={{ color: activeDays ? '#6366F1' : '#444' }}>
                  {avgScore || '—'}
                </span>
              </div>
              <div className="ms-card">
                <span className="ms-card-label">Deep work</span>
                <span className="ms-card-val">{totalDeep}h</span>
              </div>
              <div className="ms-card">
                <span className="ms-card-label">Tasks done</span>
                <span className="ms-card-val">{totalDone}</span>
              </div>
              {bestDay?.focus_score > 0 && (
                <div className="ms-card">
                  <span className="ms-card-label">Best day</span>
                  <span className="ms-card-val">{new Date(bestDay.date + 'T12:00:00').getDate()}</span>
                  <span className="ms-card-sub">score {bestDay.focus_score}</span>
                </div>
              )}
            </div>

            {/* Heatmap */}
            <div className="ms-heatmap-card">
              <div className="ms-heatmap-title">{monthLabel} — Focus score heatmap</div>

              <div className="ms-weekday-labels">
                {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((d) => (
                  <span key={d} className="ms-weekday">{d}</span>
                ))}
              </div>

              <div className="ms-grid">
                {calendarDays.map((day, i) => (
                  day === null ? (
                    <div key={`pad-${i}`} className="ms-cell ms-cell-empty" />
                  ) : (
                    <div
                      key={day.date}
                      className="ms-cell"
                      style={{ background: scoreToShade(day.focus_score) }}
                      onMouseEnter={(e) => setTooltip({ day, x: e.clientX, y: e.clientY })}
                      onMouseLeave={() => setTooltip(null)}
                    >
                      <span className="ms-day-num">{new Date(day.date + 'T12:00:00').getDate()}</span>
                    </div>
                  )
                ))}
              </div>

              {/* Legend */}
              <div className="ms-legend">
                <span className="ms-legend-label">Less</span>
                {[0, 20, 40, 60, 80, 100].map((s) => (
                  <div
                    key={s}
                    className="ms-legend-cell"
                    style={{ background: scoreToShade(s) }}
                    title={`Score ${s}`}
                  />
                ))}
                <span className="ms-legend-label">More</span>
              </div>
            </div>

            {/* Tooltip */}
            {tooltip && (
              <div
                className="ms-tooltip"
                style={{ left: tooltip.x + 12, top: tooltip.y - 60 }}
              >
                <div className="ms-tt-date">{tooltip.day.date}</div>
                <div className="ms-tt-score">Focus: {tooltip.day.focus_score}</div>
                {tooltip.day.total_tasks > 0 && (
                  <div className="ms-tt-tasks">
                    Tasks: {tooltip.day.done_tasks}/{tooltip.day.total_tasks}
                  </div>
                )}
                {tooltip.day.deep_hours > 0 && (
                  <div className="ms-tt-deep">Deep: {tooltip.day.deep_hours}h</div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}