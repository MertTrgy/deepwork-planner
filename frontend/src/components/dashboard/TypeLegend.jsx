import { TYPE_META } from './constants';
import './RightRail.css';

/** Task-type colour legend for the right rail. */
export default function TypeLegend() {
  return (
    <div className="rail-section rail-section--last">
      <div className="rail-label">Task types</div>
      {Object.entries(TYPE_META).map(([k, v]) => (
        <div key={k} className="legend-row">
          <span className="legend-dot" style={{ background: v.color }} />
          <span className="legend-name">{v.label}</span>
        </div>
      ))}
    </div>
  );
}
