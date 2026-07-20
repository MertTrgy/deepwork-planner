import './Alert.css';

/**
 * Alert / Banner — replaces `.over-budget-banner`, `.ins-notice*`, `.pf-notice`,
 * and every inline error box (`.auth-error`, `.tf-error`, `.ai-error`, …).
 *
 * Props: tone 'info'|'success'|'warning'|'danger' (default 'info'),
 *        title, icon, dismissible, onDismiss, action.
 */
export default function Alert({
  tone = 'info',
  title,
  icon,
  dismissible = false,
  onDismiss,
  action,
  className = '',
  children,
  ...rest
}) {
  return (
    <div className={`ds-alert ds-alert--${tone} ${className}`} role="alert" {...rest}>
      {icon && <span className="ds-alert__icon" aria-hidden="true">{icon}</span>}
      <div className="ds-alert__content">
        {title && <div className="ds-alert__title">{title}</div>}
        {children && <div className="ds-alert__body">{children}</div>}
      </div>
      {action && <div className="ds-alert__action">{action}</div>}
      {dismissible && (
        <button type="button" className="ds-alert__close" onClick={onDismiss} aria-label="Dismiss">✕</button>
      )}
    </div>
  );
}
