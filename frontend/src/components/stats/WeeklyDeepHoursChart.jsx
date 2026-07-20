import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { ChartContainer } from '../../ds';

/** Deep-work hours per day bar chart, in a ChartContainer. */
export default function WeeklyDeepHoursChart({ data = [] }) {
  return (
    <ChartContainer title="Deep work hours per day" height={160}>
      <ResponsiveContainer width="100%" height={160}>
        <BarChart data={data} margin={{ left: 0, right: 0, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2A2A2A" />
          <XAxis dataKey="day" tick={{ fontFamily: 'DM Sans', fontSize: 12, fill: '#888' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontFamily: 'DM Sans', fontSize: 11, fill: '#555' }} axisLine={false} tickLine={false} width={32} tickFormatter={(v) => `${v}h`} />
          <Tooltip
            contentStyle={{ fontFamily: 'DM Sans', fontSize: 12, background: '#1A1A1A', border: 'none', borderRadius: 8, color: '#F0F0F0' }}
            formatter={(val) => [`${val}h`, 'Deep work']}
            cursor={{ fill: '#ffffff08' }}
          />
          <Bar dataKey="deep_hours" fill="#6366F1" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
