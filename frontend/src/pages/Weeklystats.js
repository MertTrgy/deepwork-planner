import { useState } from 'react';
import { useWeeklyStats } from '../hooks/useTasks';
import { StatCard, Skeleton } from '../ds';
import Sidebar from '../components/layout/Sidebar';
import DateNav from '../components/layout/DateNav';
import WeeklyFocusChart from '../components/stats/WeeklyFocusChart';
import WeeklyDeepHoursChart from '../components/stats/WeeklyDeepHoursChart';
import DayBreakdown from '../components/stats/DayBreakdown';
import { scoreColor } from '../components/stats/scoreColor';
import '../components/layout/shell.css';

const currentWeekStart = () => {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay() + (d.getDay() === 0 ? -6 : 1));
  return d.toISOString().split('T')[0];
};
const shiftWeek = (ws, days) => {
  const d = new Date(ws + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};
const fmtWeek = (ws) => {
  const start = new Date(ws + 'T12:00:00');
  const end = new Date(ws + 'T12:00:00');
  end.setDate(end.getDate() + 6);
  return `${start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
};

export default function WeeklyStats() {
  const [weekStart, setWeekStart] = useState(currentWeekStart());
  const { stats, loading }        = useWeeklyStats(weekStart);

  const canNext = weekStart < currentWeekStart();
  const chartData = stats?.days?.map((d) => ({ ...d, day: d.weekday })) || [];
  const bestDay = stats?.days?.reduce((best, d) => (d.focus_score > (best?.focus_score || 0) ? d : best), null);
  const avg = stats?.avg_focus_score || 0;

  return (
    <div className="dw-app--two dw-app">
      <Sidebar active="week" />

      <main className="dw-main">
        <DateNav
          title={fmtWeek(weekStart)}
          align="center"
          onPrev={() => setWeekStart(shiftWeek(weekStart, -7))}
          onNext={() => setWeekStart(shiftWeek(weekStart, 7))}
          nextDisabled={!canNext}
        />

        <div className="dw-scroll">
          {loading ? (
            <div className="stats-loading">
              {[...Array(4)].map((_, i) => <Skeleton key={i} height={80} />)}
            </div>
          ) : (
            <>
              <div className="stats-cards">
                <StatCard label="Avg focus score" value={<span style={{ color: scoreColor(avg) }}>{avg}</span>} />
                <StatCard label="Deep work hours" value={`${stats?.total_deep_hours || 0}h`} />
                <StatCard
                  label="Tasks completed"
                  value={<>{stats?.done_tasks || 0}<span className="stat-frac"> / {stats?.total_tasks || 0}</span></>}
                />
                <StatCard label="Completion rate" value={`${stats?.completion_rate || 0}%`} />
                {bestDay && <StatCard label="Best day" value={bestDay.weekday} sub={`score ${bestDay.focus_score}`} />}
              </div>

              <WeeklyFocusChart data={chartData} />
              <WeeklyDeepHoursChart data={chartData} />
              <DayBreakdown data={chartData} />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
