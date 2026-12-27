import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ToastContext = createContext({
    notify: () => {},
});

const DEFAULT_DURATION = 4000;

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);

    const dismiss = useCallback((id) => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, []);

    const notify = useCallback((message, options = {}) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const toast = {
            id,
            message,
            type: options.type || 'info',
            duration: options.duration ?? DEFAULT_DURATION,
        };
        setToasts((prev) => [...prev, toast]);

        if (toast.duration > 0) {
            setTimeout(() => dismiss(id), toast.duration);
        }
    }, [dismiss]);

    const value = useMemo(() => ({ notify }), [notify]);

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div className="toast-container" aria-live="polite" aria-atomic="true">
                {toasts.map((toast) => (
                    <div key={toast.id} className={`toast toast--${toast.type}`}>
                        <span>{toast.message}</span>
                        <button type="button" className="toast-close" onClick={() => dismiss(toast.id)} aria-label="Dismiss">
                            ×
                        </button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
};

export const useToast = () => useContext(ToastContext);
