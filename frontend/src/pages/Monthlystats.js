import { useState, useEffect } from 'react';
import api from '../services/api';
import { StatCard, Skeleton } from '../ds';
import Sidebar from '../components/layout/Sidebar';
import DateNav from '../components/layout/DateNav';
import MonthHeatmap from '../components/stats/MonthHeatmap';
import '../components/layout/shell.css';

function useMonthlyData(year, month) {
  const [data, setData]       = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const days  = new Date(year, month, 0).getDate();
    const dates = Array.from({ length: days }, (_, i) =>
      `${year}-${String(month).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`);

    const weekStarts = [];
    dates.forEach((d) => {
      const date = new Date(d + 'T12:00:00');
      const mon  = new Date(date);
      mon.setDate(date.getDate() - (date.getDay() || 7) + 1);
      const ws = mon.toISOString().split('T')[0];
      if (!weekStarts.includes(ws)) weekStarts.push(ws);
    });

    Promise.all(weekStarts.map((ws) =>
      api.get('/weekly-stats/', { params: { week_start: ws } }).then((r) => r.data.days).catch(() => [])
    )).then((results) => {
      const allDays = results.flat();
      setData(dates.map((d) => {
        const found = allDays.find((day) => day.date === d);
        return {
          date: d,
          focus_score: found?.focus_score || 0,
          deep_hours:  found?.deep_hours  || 0,
          done_tasks:  found?.done_tasks  || 0,
          total_tasks: found?.total_tasks || 0,
        };
      }));
      setLoading(false);
    });
  }, [year, month]);

  return { data, loading };
}

export default function MonthlyStats() {
  const now = new Date();
  const [year, setYear]   = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const { data, loading } = useMonthlyData(year, month);

  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;

  const prevMonth = () => { if (month === 1) { setYear((y) => y - 1); setMonth(12); } else setMonth((m) => m - 1); };
  const nextMonth = () => {
    if (isCurrentMonth) return;
    if (month === 12) { setYear((y) => y + 1); setMonth(1); } else setMonth((m) => m + 1);
  };

  // calendar grid: pad the first week so day 1 lands on the right weekday (Mon-first)
  const firstDay = new Date(year, month - 1, 1).getDay();
  const startPad = firstDay === 0 ? 6 : firstDay - 1;
  const calendarDays = [...Array(startPad).fill(null), ...data];

  const activeDays = data.filter((d) => d.focus_score > 0).length;
  const avgScore   = activeDays ? Math.round(data.reduce((s, d) => s + d.focus_score, 0) / activeDays) : 0;
  const totalDeep  = data.reduce((s, d) => s + d.deep_hours, 0).toFixed(1);
  const totalDone  = data.reduce((s, d) => s + d.done_tasks, 0);
  const bestDay    = data.reduce((b, d) => (d.focus_score > (b?.focus_score || 0) ? d : b), null);

  return (
    <div className="dw-app--two dw-app">
      <Sidebar active="monthly" />

      <main className="dw-main">
        <DateNav title={monthLabel} align="center" onPrev={prevMonth} onNext={nextMonth} nextDisabled={isCurrentMonth} />

        <div className="dw-scroll">
          {loading ? (
            <div className="stats-loading">
              {[...Array(4)].map((_, i) => <Skeleton key={i} height={80} />)}
            </div>
          ) : (
            <>
              <div className="stats-cards">
                <StatCard label="Active days" value={activeDays} sub={`/ ${data.length} days`} />
                <StatCard
                  label="Avg focus score"
                  value={<span style={{ color: activeDays ? '#6366F1' : 'var(--color-text-4)' }}>{avgScore || '—'}</span>}
                />
                <StatCard label="Deep work" value={`${totalDeep}h`} />
                <StatCard label="Tasks done" value={totalDone} />
                {bestDay?.focus_score > 0 && (
                  <StatCard
                    label="Best day"
                    value={new Date(bestDay.date + 'T12:00:00').getDate()}
                    sub={`score ${bestDay.focus_score}`}
                  />
                )}
              </div>

              <MonthHeatmap calendarDays={calendarDays} monthLabel={monthLabel} />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
