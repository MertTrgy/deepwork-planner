import { forwardRef } from 'react';
import './Button.css';

/**
 * Button — replaces the ~20 bespoke button classes across both apps.
 *
 * Props:
 *   variant  'primary' | 'secondary' | 'ghost' | 'danger'   (default 'primary')
 *   size     'sm' | 'md' | 'lg'                              (default 'md')
 *   loading  boolean — shows a spinner and disables the button
 *   disabled boolean
 *   fullWidth boolean
 *   as       element/component to render as (e.g. 'a', Link)  (default 'button')
 *   leftIcon / rightIcon  node
 * Any other props (onClick, type, href, aria-*, …) pass through.
 */
const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    fullWidth = false,
    as: As = 'button',
    leftIcon,
    rightIcon,
    className = '',
    children,
    ...rest
  },
  ref,
) {
  const isNative = As === 'button';
  const isDisabled = disabled || loading;

  const cls = [
    'ds-btn',
    `ds-btn--${variant}`,
    `ds-btn--${size}`,
    fullWidth && 'ds-btn--full',
    loading && 'ds-btn--loading',
    className,
  ].filter(Boolean).join(' ');

  return (
    <As
      ref={ref}
      className={cls}
      disabled={isNative ? isDisabled : undefined}
      aria-disabled={!isNative && isDisabled ? true : undefined}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <span className="ds-btn__spinner" aria-hidden="true" />}
      {leftIcon && <span className="ds-btn__icon">{leftIcon}</span>}
      <span className="ds-btn__label">{children}</span>
      {rightIcon && <span className="ds-btn__icon">{rightIcon}</span>}
    </As>
  );
});

export default Button;
