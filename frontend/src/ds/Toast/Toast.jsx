import { createContext, useContext, useCallback, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './Toast.css';

/**
 * Toast — the finance `useToast` system, generalised and given to deepwork too.
 *
 * Wrap the app in <ToastProvider>, then:
 *   const toast = useToast();
 *   toast.success('Saved');  toast.error('Failed', { duration: 8000 });
 *
 * Variants: success | error | warning | info. Auto-dismiss (default 4s);
 * duration: 0 keeps it until dismissed. Portalled bottom-right.
 */
const ToastContext = createContext(null);

const ICONS = { success: '✓', error: '✕', warning: '!', info: 'i' };

export function ToastProvider({ children, duration = 4000 }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const add = useCallback((message, type, opts = {}) => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev, { id, message, type }]);
    const d = opts.duration ?? duration;
    if (d > 0) setTimeout(() => dismiss(id), d);
    return id;
  }, [duration, dismiss]);

  const toast = useMemo(() => ({
    success: (m, o) => add(m, 'success', o),
    error:   (m, o) => add(m, 'error', o),
    warning: (m, o) => add(m, 'warning', o),
    info:    (m, o) => add(m, 'info', o),
    dismiss,
  }), [add, dismiss]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {createPortal(
        <div className="ds-toast-viewport" role="region" aria-label="Notifications">
          {toasts.map((t) => (
            <div key={t.id} className={`ds-toast ds-toast--${t.type}`} role="status">
              <span className="ds-toast__icon" aria-hidden="true">{ICONS[t.type]}</span>
              <span className="ds-toast__msg">{t.message}</span>
              <button className="ds-toast__close" onClick={() => dismiss(t.id)} aria-label="Dismiss">✕</button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a <ToastProvider>');
  return ctx;
}
