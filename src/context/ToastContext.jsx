import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const activeToastKeys = useRef(new Map());

  const dismiss = useCallback((id) => {
    activeToastKeys.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type, message, title) => {
      const key = JSON.stringify([type, title, message]);
      if (type === 'error' && [...activeToastKeys.current.values()].includes(key)) return;

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      activeToastKeys.current.set(id, key);
      setToasts((prev) => [...prev, { id, type, message, title }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );

  const toast = {
    success: (message, title = 'Success') => pushToast('success', message, title),
    error: (message, title = 'Error') => pushToast('error', message, title),
    info: (message, title = 'Notice') => pushToast('info', message, title),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0 no-print">
        {toasts.map((t) => {
          const styles =
            t.type === 'success'
              ? 'bg-white border-l-4 border-l-[#2E8054] text-[#202A25]'
              : t.type === 'error'
                ? 'bg-white border-l-4 border-l-red-600 text-[#202A25]'
                : 'bg-white border-l-4 border-l-amber-500 text-[#202A25]';

          const Icon =
            t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertCircle : Info;
          const iconColor =
            t.type === 'success' ? 'text-[#2E8054]' : t.type === 'error' ? 'text-red-600' : 'text-amber-500';

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border border-gray-200 p-3.5 shadow-lg transition-all ${styles}`}
              role="status"
            >
              <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">{t.title}</p>
                <p className="text-xs text-[#7B8580] mt-0.5 break-words">{t.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="text-gray-400 hover:text-gray-600 p-0.5 rounded"
                aria-label="Close notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
