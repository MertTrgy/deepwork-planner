import Skeleton from '../Skeleton/Skeleton';
import './StatCard.css';

/**
 * StatCard — replaces `.sc-card` (SummaryCards), `.ws-card`/`.ms-card`,
 * `.s-stat`, and `.score-widget`. A label + serif value + optional sub-line.
 *
 * Props: label, value, sub, tone 'neutral' | 'positive' | 'negative', loading.
 */
export default function StatCard({
  label,
  value,
  sub,
  tone = 'neutral',
  loading = false,
  className = '',
  ...rest
}) {
  const cls = ['ds-stat', `ds-stat--${tone}`, className].filter(Boolean).join(' ');

  if (loading) {
    return (
      <div className={cls} aria-busy="true" {...rest}>
        <Skeleton width="45%" height={10} />
        <Skeleton width="70%" height={26} />
      </div>
    );
  }

  return (
    <div className={cls} {...rest}>
      <span className="ds-stat__label">{label}</span>
      <span className="ds-stat__value">{value}</span>
      {sub != null && sub !== '' && <span className="ds-stat__sub">{sub}</span>}
    </div>
  );
}
