import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ToastContext } from './ToastContext.js';
import './Toast.css';

function SuccessIcon() {
  return (
    <svg
      className="ui-toast__icon"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function ErrorIcon() {
  return (
    <svg
      className="ui-toast__icon"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg
      className="ui-toast__icon"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="8" />
    </svg>
  );
}

function renderToastIcon(variant) {
  switch (variant) {
    case 'success':
      return <SuccessIcon />;
    case 'error':
      return <ErrorIcon />;
    case 'info':
    default:
      return <InfoIcon />;
  }
}

// Provedor global de toasts com região live anunciada por leitores de tela
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const counterRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const timers = timersRef.current;
    return () => {
      isMountedRef.current = false;
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const dismiss = useCallback((id) => {
    if (timersRef.current.has(id)) {
      clearTimeout(timersRef.current.get(id));
      timersRef.current.delete(id);
    }
    if (isMountedRef.current) {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }
  }, []);

  const show = useCallback(
    ({ message, variant = 'info', duration }) => {
      const id = `toast-${++counterRef.current}`;
      const effectiveDuration =
        typeof duration === 'number' ? duration : variant === 'error' ? 6000 : 4000;

      const newToast = { id, message, variant };

      setToasts((prev) => {
        // Máximo de 3 toasts visíveis: o mais antigo sai quando chega um novo
        if (prev.length >= 3) {
          const [oldest, ...rest] = prev;
          if (timersRef.current.has(oldest.id)) {
            clearTimeout(timersRef.current.get(oldest.id));
            timersRef.current.delete(oldest.id);
          }
          return [...rest, newToast];
        }
        return [...prev, newToast];
      });

      if (effectiveDuration > 0 && effectiveDuration !== Infinity) {
        const timerId = setTimeout(() => {
          dismiss(id);
        }, effectiveDuration);
        timersRef.current.set(id, timerId);
      }

      return id;
    },
    [dismiss],
  );

  const success = useCallback(
    (message, options) => show({ message, variant: 'success', ...options }),
    [show],
  );

  const error = useCallback(
    (message, options) => show({ message, variant: 'error', ...options }),
    [show],
  );

  const info = useCallback(
    (message, options) => show({ message, variant: 'info', ...options }),
    [show],
  );

  const value = useMemo(
    () => ({
      show,
      success,
      error,
      info,
      dismiss,
    }),
    [show, success, error, info, dismiss],
  );

  // A região de avisos fica SEMPRE no DOM (mesmo vazia) para que leitores de tela
  // detectem novas mensagens via aria-live
  const regionContent = (
    <div className="ui-toast-region" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`ui-toast ui-toast--${toast.variant}`}>
          {renderToastIcon(toast.variant)}
          <span className="ui-toast__message">{toast.message}</span>
          <button
            type="button"
            className="ui-toast__close"
            aria-label="Fechar aviso"
            onClick={() => dismiss(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== 'undefined' ? createPortal(regionContent, document.body) : regionContent}
    </ToastContext.Provider>
  );
}
