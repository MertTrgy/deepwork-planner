import { forwardRef, useId } from 'react';
import './Input.css';

/**
 * Field / Input / Select / Textarea — replaces the ~10 field patterns
 * (`.field`, `.tf-field`, `.pf-field`, `.rr-field`, `.auth-field`, …).
 *
 * `Field` is the label + control + message wrapper. Input/Select/Textarea use it
 * internally when given a `label`, so both usages work:
 *
 *   <Input label="Email" hint="…" error="…" optional />
 *   <Field label="Custom"><MyControl/></Field>
 *
 * Control props: label, hint, error, optional, leadingIcon, size 'sm'|'md'|'lg'.
 */

export function Field({ id, label, optional, hint, error, className = '', children }) {
  return (
    <div className={['ds-field', error && 'ds-field--invalid', className].filter(Boolean).join(' ')}>
      {label && (
        <label htmlFor={id} className="ds-field__label">
          {label}
          {optional && <span className="ds-field__optional"> (optional)</span>}
        </label>
      )}
      {children}
      {error ? (
        <span className="ds-field__msg ds-field__msg--error" role="alert">{error}</span>
      ) : hint ? (
        <span className="ds-field__msg">{hint}</span>
      ) : null}
    </div>
  );
}

function useControlId(id) {
  const auto = useId();
  return id || auto;
}

export const Input = forwardRef(function Input(
  { label, hint, error, optional, leadingIcon, size = 'md', id, className = '', ...rest },
  ref,
) {
  const controlId = useControlId(id);
  const control = (
    <div className={['ds-control', `ds-control--${size}`, leadingIcon && 'ds-control--icon'].filter(Boolean).join(' ')}>
      {leadingIcon && <span className="ds-control__icon" aria-hidden="true">{leadingIcon}</span>}
      <input
        ref={ref}
        id={controlId}
        className={['ds-input', error && 'ds-input--invalid', className].filter(Boolean).join(' ')}
        aria-invalid={error ? true : undefined}
        {...rest}
      />
    </div>
  );
  return <Field id={controlId} label={label} optional={optional} hint={hint} error={error}>{control}</Field>;
});

export const Select = forwardRef(function Select(
  { label, hint, error, optional, size = 'md', id, className = '', children, ...rest },
  ref,
) {
  const controlId = useControlId(id);
  const control = (
    <div className={['ds-control', `ds-control--${size}`, 'ds-control--select'].join(' ')}>
      <select
        ref={ref}
        id={controlId}
        className={['ds-input', 'ds-select', error && 'ds-input--invalid', className].filter(Boolean).join(' ')}
        aria-invalid={error ? true : undefined}
        {...rest}
      >
        {children}
      </select>
      <span className="ds-select__chevron" aria-hidden="true">▾</span>
    </div>
  );
  return <Field id={controlId} label={label} optional={optional} hint={hint} error={error}>{control}</Field>;
});

export const Textarea = forwardRef(function Textarea(
  { label, hint, error, optional, id, className = '', rows = 4, ...rest },
  ref,
) {
  const controlId = useControlId(id);
  const control = (
    <textarea
      ref={ref}
      id={controlId}
      rows={rows}
      className={['ds-input', 'ds-textarea', error && 'ds-input--invalid', className].filter(Boolean).join(' ')}
      aria-invalid={error ? true : undefined}
      {...rest}
    />
  );
  return <Field id={controlId} label={label} optional={optional} hint={hint} error={error}>{control}</Field>;
});

export default Input;
