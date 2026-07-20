import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './Modal.css';

/**
 * Modal — one overlay+dialog, replacing `.tf-*` (TransactionForm) and `.rr-*`
 * (ReceiptScanner). Handles the portal, overlay click-to-close, ESC, and body
 * scroll lock. `createPortal` works in React 18 and 19.
 *
 * Props: open, onClose, title, size 'sm'|'md'|'lg', footer, closeOnOverlay.
 */
export default function Modal({
  open,
  onClose,
  title,
  size = 'md',
  footer,
  closeOnOverlay = true,
  children,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="ds-modal__overlay"
      onMouseDown={(e) => { if (closeOnOverlay && e.target === e.currentTarget) onClose?.(); }}
    >
      <div
        ref={dialogRef}
        className={`ds-modal ds-modal--${size}`}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
      >
        {title != null && (
          <div className="ds-modal__header">
            <h2 className="ds-modal__title">{title}</h2>
            <button type="button" className="ds-modal__close" onClick={onClose} aria-label="Close">✕</button>
          </div>
        )}
        <div className="ds-modal__body">{children}</div>
        {footer && <div className="ds-modal__footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
