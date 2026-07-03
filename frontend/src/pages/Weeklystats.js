import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWeeklyStats } from '../hooks/useTasks';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import './WeeklyStats.css';

// Monday of current week
const currentWeekStart = () => {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay() + (d.getDay() === 0 ? -6 : 1));
  return d.toISOString().split('T')[0];
};

const prevWeek = (ws) => {
  const d = new Date(ws + 'T12:00:00');
  d.setDate(d.getDate() - 7);
  return d.toISOString().split('T')[0];
};

const nextWeek = (ws) => {
  const d = new Date(ws + 'T12:00:00');
  d.setDate(d.getDate() + 7);
  return d.toISOString().split('T')[0];
};

const scoreColor = (s) =>
  s >= 70 ? '#6366F1' : s >= 40 ? '#818CF8' : s > 0 ? '#C7D2FE' : '#2A2A2A';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="ws-tooltip">
      <div className="ws-tt-day">{label}</div>
      <div className="ws-tt-row">
        <span>Focus score</span>
        <span style={{ color: scoreColor(d.focus_score) }}>{d.focus_score}</span>
      </div>
      <div className="ws-tt-row">
        <span>Deep work</span>
        <span>{d.deep_hours}h</span>
      </div>
      <div className="ws-tt-row">
        <span>Tasks done</span>
        <span>{d.done_tasks} / {d.total_tasks}</span>
      </div>
      <div className="ws-tt-row">
        <span>Pomodoros</span>
        <span>{d.pomodoros}</span>
      </div>
    </div>
  );
};

export default function WeeklyStats() {
  const navigate       = useNavigate();
  const { logout }     = useAuth();
  const [weekStart, setWeekStart] = useState(currentWeekStart());
  const { stats, loading }        = useWeeklyStats(weekStart);

  const cws = currentWeekStart();
  const canNext = weekStart < cws;

  const fmtWeek = (ws) => {
    const start = new Date(ws + 'T12:00:00');
    const end   = new Date(ws + 'T12:00:00');
    end.setDate(end.getDate() + 6);
    return `${start.toLocaleDateString('en-GB', { day:'numeric', month:'short' })} – ${end.toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })}`;
  };

  const chartData = stats?.days?.map((d) => ({
    ...d,
    day: d.weekday,
  })) || [];

  const bestDay = stats?.days?.reduce((best, d) =>
    d.focus_score > (best?.focus_score || 0) ? d : best, null);

  return (
    <div className="ws-page">
      <aside className="dw-sidebar">
        <div className="dw-logo"><div className="dw-logo-dot" />DeepWork</div>
        <nav className="dw-nav">
          <div className="dw-nav-item" onClick={() => navigate('/')}>◈ Today</div>
          <div className="dw-nav-item active">▦ Week</div>
          <div className="dw-nav-item" onClick={() => navigate('/monthly')}>◎ Monthly</div>
          <div className="dw-nav-item" onClick={() => navigate('/review')}>✦ Review</div>
        </nav>
        <button className="dw-logout" onClick={() => { logout(); navigate('/login'); }}>Sign out</button>
      </aside>

      <main className="ws-main">
        {/* Header */}
        <div className="ws-header">
          <div className="ws-nav">
            <button className="nav-arrow" onClick={() => setWeekStart(prevWeek(weekStart))}>‹</button>
            <h1 className="ws-title">{fmtWeek(weekStart)}</h1>
            <button className="nav-arrow" onClick={() => setWeekStart(nextWeek(weekStart))} disabled={!canNext}>›</button>
          </div>
        </div>

        {loading ? (
          <div className="ws-loading">
            {[...Array(4)].map((_, i) => <div key={i} className="ws-skeleton" />)}
          </div>
        ) : (
          <>
            {/* Summary cards */}
            <div className="ws-cards">
              <div className="ws-card">
                <span className="ws-card-label">Avg focus score</span>
                <span className="ws-card-val" style={{ color: scoreColor(stats?.avg_focus_score || 0) }}>
                  {stats?.avg_focus_score || 0}
                </span>
              </div>
              <div className="ws-card">
                <span className="ws-card-label">Deep work hours</span>
                <span className="ws-card-val">{stats?.total_deep_hours || 0}h</span>
              </div>
              <div className="ws-card">
                <span className="ws-card-label">Tasks completed</span>
                <span className="ws-card-val">
                  {stats?.done_tasks || 0}
                  <span className="ws-card-sub">/ {stats?.total_tasks || 0}</span>
                </span>
              </div>
              <div className="ws-card">
                <span className="ws-card-label">Completion rate</span>
                <span className="ws-card-val">{stats?.completion_rate || 0}%</span>
              </div>
              {bestDay && (
                <div className="ws-card ws-card-best">
                  <span className="ws-card-label">Best day</span>
                  <span className="ws-card-val">{bestDay.weekday}</span>
                  <span className="ws-card-detail">score {bestDay.focus_score}</span>
                </div>
              )}
            </div>

            {/* Focus score chart */}
            <div className="ws-chart-card">
              <div className="ws-chart-title">Daily focus score</div>
              {chartData.every((d) => d.focus_score === 0) ? (
                <div className="ws-empty">No tasks logged this week yet</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={chartData} margin={{ left: 0, right: 0, top: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2A2A2A" />
                    <XAxis
                      dataKey="day"
                      tick={{ fontFamily: 'DM Sans', fontSize: 12, fill: '#888' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontFamily: 'DM Sans', fontSize: 11, fill: '#555' }}
                      axisLine={false}
                      tickLine={false}
                      width={32}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: '#ffffff08' }} />
                    <Bar dataKey="focus_score" radius={[4, 4, 0, 0]}>
                      {chartData.map((d, i) => (
                        <Cell key={i} fill={scoreColor(d.focus_score)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Deep work hours chart */}
            <div className="ws-chart-card">
              <div className="ws-chart-title">Deep work hours per day</div>
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={chartData} margin={{ left: 0, right: 0, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2A2A2A" />
                  <XAxis
                    dataKey="day"
                    tick={{ fontFamily: 'DM Sans', fontSize: 12, fill: '#888' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontFamily: 'DM Sans', fontSize: 11, fill: '#555' }}
                    axisLine={false}
                    tickLine={false}
                    width={32}
                    tickFormatter={(v) => `${v}h`}
                  />
                  <Tooltip
                    contentStyle={{ fontFamily:'DM Sans', fontSize:12, background:'#1A1A1A', border:'none', borderRadius:8, color:'#F0F0F0' }}
                    formatter={(val) => [`${val}h`, 'Deep work']}
                    cursor={{ fill: '#ffffff08' }}
                  />
                  <Bar dataKey="deep_hours" fill="#6366F1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Day-by-day breakdown */}
            <div className="ws-chart-card">
              <div className="ws-chart-title">Day breakdown</div>
              <div className="ws-day-grid">
                {chartData.map((d) => (
                  <div key={d.date} className="ws-day-card">
                    <div className="ws-day-name">{d.weekday}</div>
                    <div className="ws-day-date">{d.date?.slice(5)}</div>
                    <div
                      className="ws-day-score"
                      style={{ color: scoreColor(d.focus_score) }}
                    >
                      {d.focus_score}
                    </div>
                    <div className="ws-day-meta">{d.deep_hours}h deep · {d.done_tasks}/{d.total_tasks} tasks</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}