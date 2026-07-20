import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { ChartContainer } from '../../ds';
import { scoreColor } from './scoreColor';
import './stats.css';

const FocusTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="stat-tooltip">
      <div className="stat-tt-title">{label}</div>
      <div className="stat-tt-row"><span>Focus score</span><span style={{ color: scoreColor(d.focus_score) }}>{d.focus_score}</span></div>
      <div className="stat-tt-row"><span>Deep work</span><span>{d.deep_hours}h</span></div>
      <div className="stat-tt-row"><span>Tasks done</span><span>{d.done_tasks} / {d.total_tasks}</span></div>
      <div className="stat-tt-row"><span>Pomodoros</span><span>{d.pomodoros}</span></div>
    </div>
  );
};

/** Daily focus-score bar chart (per-bar colour by score), in a ChartContainer. */
export default function WeeklyFocusChart({ data = [] }) {
  const allZero = data.every((d) => d.focus_score === 0);
  return (
    <ChartContainer
      title="Daily focus score"
      height={220}
      empty={allZero ? 'No tasks logged this week yet' : null}
    >
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ left: 0, right: 0, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2A2A2A" />
          <XAxis dataKey="day" tick={{ fontFamily: 'DM Sans', fontSize: 12, fill: '#888' }} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 100]} tick={{ fontFamily: 'DM Sans', fontSize: 11, fill: '#555' }} axisLine={false} tickLine={false} width={32} />
          <Tooltip content={<FocusTooltip />} cursor={{ fill: '#ffffff08' }} />
          <Bar dataKey="focus_score" radius={[4, 4, 0, 0]}>
            {data.map((d, i) => <Cell key={i} fill={scoreColor(d.focus_score)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
