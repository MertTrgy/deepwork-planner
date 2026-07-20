import Skeleton from '../Skeleton/Skeleton';
import './ChartContainer.css';

/**
 * ChartContainer — the framed chart surface, replacing `.chart-*`,
 * `.ws-chart-card`, and `.ms-heatmap-card`. Standardises the title row and the
 * loading / empty states around any chart (recharts or otherwise).
 *
 * Props: title, actions, loading, empty (node shown when no data), height,
 *        children (the chart).
 */
export default function ChartContainer({
  title,
  actions,
  loading = false,
  empty = null,
  height = 220,
  className = '',
  children,
}) {
  return (
    <div className={`ds-chart ${className}`}>
      {(title || actions) && (
        <div className="ds-chart__head">
          {title && <span className="ds-chart__title">{title}</span>}
          {actions && <div className="ds-chart__actions">{actions}</div>}
        </div>
      )}
      <div className="ds-chart__body" style={{ minHeight: height }}>
        {loading ? (
          <Skeleton width="100%" height={height} />
        ) : empty ? (
          <div className="ds-chart__empty">{empty}</div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
