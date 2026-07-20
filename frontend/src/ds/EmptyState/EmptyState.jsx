import './EmptyState.css';

/**
 * EmptyState — replaces `.tl-empty`, `.pf-empty`, `.ht-empty`, `.rec-empty`,
 * `.ws-empty`. A centred icon + title + description + optional action.
 *
 * Props: icon, title, description, action, tone 'neutral'|'error'.
 */
export default function EmptyState({
  icon,
  title,
  description,
  action,
  tone = 'neutral',
  className = '',
  ...rest
}) {
  return (
    <div className={`ds-empty ds-empty--${tone} ${className}`} {...rest}>
      {icon && <div className="ds-empty__icon" aria-hidden="true">{icon}</div>}
      {title && <p className="ds-empty__title">{title}</p>}
      {description && <p className="ds-empty__desc">{description}</p>}
      {action && <div className="ds-empty__action">{action}</div>}
    </div>
  );
}
