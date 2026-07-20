import { ChartContainer } from '../../ds';
import { scoreColor } from './scoreColor';
import './stats.css';

/** Per-day summary cards for the week, in a ChartContainer. */
export default function DayBreakdown({ data = [] }) {
  return (
    <ChartContainer title="Day breakdown">
      <div className="day-grid">
        {data.map((d) => (
          <div key={d.date} className="day-card">
            <div className="day-name">{d.weekday}</div>
            <div className="day-date">{d.date?.slice(5)}</div>
            <div className="day-score" style={{ color: scoreColor(d.focus_score) }}>{d.focus_score}</div>
            <div className="day-meta">{d.deep_hours}h deep · {d.done_tasks}/{d.total_tasks} tasks</div>
          </div>
        ))}
      </div>
    </ChartContainer>
  );
}
