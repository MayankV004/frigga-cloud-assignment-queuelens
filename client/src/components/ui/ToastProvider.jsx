import { useCallback, useState } from 'react';
import { X } from 'lucide-react';
import { ToastContext } from './toastContext.js';

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ type = 'info', message }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border px-4 py-3 text-sm shadow-[var(--shadow-md)] transition-opacity duration-[var(--dur-base)] ${
              toast.type === 'error'
                ? 'border-[var(--status-dead-border)] bg-[var(--status-dead-bg)] text-[var(--status-dead-fg)]'
                : toast.type === 'success'
                  ? 'border-[var(--status-completed-border)] bg-[var(--status-completed-bg)] text-[var(--status-completed-fg)]'
                  : 'border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text)]'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-[var(--radius-sm)] p-1 text-current opacity-75 hover:opacity-100 hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
