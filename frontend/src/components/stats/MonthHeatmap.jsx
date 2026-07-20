import { useState } from 'react';
import { ChartContainer } from '../../ds';
import './stats.css';

const scoreToShade = (score) => {
  if (score <= 0) return '#1A1A1A';
  if (score < 20) return '#312E81';
  if (score < 40) return '#3730A3';
  if (score < 60) return '#4338CA';
  if (score < 80) return '#6366F1';
  return '#818CF8';
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Monthly focus-score heatmap (calendar grid + hover tooltip), in a ChartContainer. */
export default function MonthHeatmap({ calendarDays = [], monthLabel }) {
  const [tooltip, setTooltip] = useState(null);

  return (
    <ChartContainer title={`${monthLabel} — Focus score heatmap`}>
      <div className="heatmap-weekdays">
        {WEEKDAYS.map((d) => <span key={d} className="heatmap-weekday">{d}</span>)}
      </div>

      <div className="heatmap-grid">
        {calendarDays.map((day, i) => (
          day === null ? (
            <div key={`pad-${i}`} className="heatmap-cell heatmap-cell--empty" />
          ) : (
            <div
              key={day.date}
              className="heatmap-cell"
              style={{ background: scoreToShade(day.focus_score) }}
              onMouseEnter={(e) => setTooltip({ day, x: e.clientX, y: e.clientY })}
              onMouseLeave={() => setTooltip(null)}
            >
              <span className="heatmap-daynum">{new Date(day.date + 'T12:00:00').getDate()}</span>
            </div>
          )
        ))}
      </div>

      <div className="heatmap-legend">
        <span className="heatmap-legend-label">Less</span>
        {[0, 20, 40, 60, 80, 100].map((s) => (
          <div key={s} className="heatmap-legend-cell" style={{ background: scoreToShade(s) }} title={`Score ${s}`} />
        ))}
        <span className="heatmap-legend-label">More</span>
      </div>

      {tooltip && (
        <div className="heatmap-tooltip" style={{ left: tooltip.x + 12, top: tooltip.y - 60 }}>
          <div className="heatmap-tt-date">{tooltip.day.date}</div>
          <div className="heatmap-tt-score">Focus: {tooltip.day.focus_score}</div>
          {tooltip.day.total_tasks > 0 && <div className="heatmap-tt-line">Tasks: {tooltip.day.done_tasks}/{tooltip.day.total_tasks}</div>}
          {tooltip.day.deep_hours > 0 && <div className="heatmap-tt-line">Deep: {tooltip.day.deep_hours}h</div>}
        </div>
      )}
    </ChartContainer>
  );
}
