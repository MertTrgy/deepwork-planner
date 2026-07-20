import { Card } from '../../ds';
import './ScoreWidget.css';

const scoreColor = (s) => (s >= 70 ? 'var(--color-success)' : s >= 40 ? 'var(--color-primary)' : 'var(--color-warning)');
const scoreSub = (s) =>
  s >= 80 ? '🔥 Excellent day'
  : s >= 50 ? 'Good progress'
  : s > 0 ? 'Building momentum'
  : 'Complete tasks to earn score';

/** Sidebar focus-score widget (design-system Card + a token-styled progress bar). */
export default function ScoreWidget({ score = 0 }) {
  const value = parseFloat(score) || 0;
  const color = scoreColor(value);
  return (
    <Card padding="sm" className="score-widget">
      <div className="score-label">Focus score</div>
      <div className="score-num" style={{ color }}>{value.toFixed(0)}</div>
      <div className="score-bar">
        <div className="score-fill" style={{ width: `${value}%`, background: color }} />
      </div>
      <div className="score-sub">{scoreSub(value)}</div>
    </Card>
  );
}
