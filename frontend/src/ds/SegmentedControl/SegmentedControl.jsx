import './SegmentedControl.css';

/**
 * SegmentedControl — replaces `.tf-toggle`, `.rr-mode-toggle`, `.mw-tabs`,
 * `.timer-mode-tabs`.
 *
 * Props:
 *   options  Array<{ label, value, disabled? }>
 *   value    currently-selected value
 *   onChange (value) => void
 *   size     'sm' | 'md'   (default 'md')
 *   fullWidth boolean (equal-width segments)
 */
export default function SegmentedControl({
  options = [],
  value,
  onChange,
  size = 'md',
  fullWidth = true,
  className = '',
  ...rest
}) {
  return (
    <div
      role="tablist"
      className={['ds-seg', `ds-seg--${size}`, fullWidth && 'ds-seg--full', className].filter(Boolean).join(' ')}
      {...rest}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={`ds-seg__btn ${active ? 'is-active' : ''}`}
            disabled={opt.disabled}
            onClick={() => !active && onChange?.(opt.value)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
