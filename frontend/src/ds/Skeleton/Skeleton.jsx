import './Skeleton.css';

/**
 * Skeleton — one shimmer loader, replacing the ~8 duplicated `@keyframes shimmer`
 * blocks. Uses the shared `ds-shimmer` keyframe + `--skeleton-*` tokens, so it
 * themes automatically (light/dark).
 *
 * Props: width, height (default 16), radius, circle, count (renders N stacked).
 */
export default function Skeleton({
  width = '100%',
  height = 16,
  radius,
  circle = false,
  count = 1,
  className = '',
  style,
  ...rest
}) {
  const n = Math.max(1, count);
  const items = [];
  for (let i = 0; i < n; i++) {
    items.push(
      <span
        key={i}
        className={['ds-skeleton', circle && 'ds-skeleton--circle', className].filter(Boolean).join(' ')}
        style={{
          width: circle ? height : width,
          height,
          borderRadius: circle ? '50%' : radius,
          ...style,
        }}
        {...rest}
      />,
    );
  }
  return <>{items}</>;
}
