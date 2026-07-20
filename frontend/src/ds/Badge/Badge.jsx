import './Badge.css';

/**
 * Badge / Pill — replaces `.rec-type-badge`, `.ins-card-badge`, `.tl-*-badge`,
 * `.ai-tool`, `.pf-split-badge`, `.ts-type`, etc.
 *
 * Props: tone 'neutral'|'brand'|'success'|'danger'|'warning'|'info',
 *        variant 'soft'|'solid' (default 'soft'), dot (leading status dot).
 */
export default function Badge({
  tone = 'neutral',
  variant = 'soft',
  dot = false,
  className = '',
  children,
  ...rest
}) {
  const cls = ['ds-badge', `ds-badge--${tone}`, `ds-badge--${variant}`, className].filter(Boolean).join(' ');
  return (
    <span className={cls} {...rest}>
      {dot && <span className="ds-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}
