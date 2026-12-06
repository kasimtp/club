// Toast Notification Context
import React, { createContext, useContext, useState, useCallback } from 'react';
import { FiX, FiCheckCircle, FiAlertCircle, FiInfo } from 'react-icons/fi';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prevToasts) => prevToasts.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'success', duration) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const timeoutMs = duration ?? (type === 'error' ? 6000 : 4000);
    setToasts((prevToasts) => [...prevToasts, { id, message, type }]);

    setTimeout(() => {
      removeToast(id);
    }, timeoutMs);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Toast container: z-[200] so notifications remain visible above Modals (z-[100]) */}
      <div className="fixed top-4 left-4 right-4 sm:left-auto sm:right-4 z-[200] flex flex-col gap-2 pointer-events-none sm:max-w-sm sm:w-full">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl shadow-2xl border animate-fade-in ${
              toast.type === 'success'
                ? 'bg-slate-950 border-emerald-500/40 text-white'
                : toast.type === 'error'
                ? 'bg-slate-950 border-red-500/40 text-white'
                : toast.type === 'warning'
                ? 'bg-slate-950 border-amber-500/40 text-white'
                : 'bg-slate-950 border-slate-700 text-white'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {toast.type === 'success' && <FiCheckCircle className="text-emerald-400 text-lg shrink-0" />}
              {toast.type === 'error' && <FiAlertCircle className="text-red-400 text-lg shrink-0" />}
              {toast.type === 'warning' && <FiAlertCircle className="text-amber-400 text-lg shrink-0" />}
              {toast.type === 'info' && <FiInfo className="text-sky-400 text-lg shrink-0" />}
              <span className="text-xs font-semibold text-slate-100 break-words">{toast.message}</span>
            </div>

            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="text-slate-400 hover:text-white transition-colors p-1 rounded-lg hover:bg-slate-800 shrink-0"
              aria-label="Dismiss notification"
            >
              <FiX className="text-sm" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
