import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ToastContext = createContext(null);

let nextId = 1;

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);

  const push = useCallback((notice) => {
    const id = nextId++;
    const item = { id, type: 'info', title: '', body: '', ttl: 6000, ...notice };
    setToasts((items) => [...items, item]);
    if (item.ttl > 0) {
      setTimeout(() => dismiss(id), item.ttl);
    }
    return id;
  }, [dismiss]);

  const success = useCallback((body, title = 'Готово') => push({ type: 'success', title, body }), [push]);
  const error = useCallback((body, title = 'Не получилось') => push({ type: 'error', title, body }), [push]);

  const value = useMemo(() => ({ toasts, push, dismiss, success, error }), [toasts, push, dismiss, success, error]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="true">
        {toasts.map((item) => (
          <div key={item.id} className={`notice notice--${item.type}`} role="status">
            <div>
              <strong>{item.title}</strong>
              <p>{item.body}</p>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => dismiss(item.id)}>
              Закрыть
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
};
