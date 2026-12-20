import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastTone = 'success' | 'warning' | 'urgent' | 'error' | 'info';

interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (title: string, tone?: ToastTone, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, tone: ToastTone = 'info', description?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, tone, description }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  const toneStyles: Record<ToastTone, { border: string; icon: React.ReactNode; bg: string }> = {
    success: {
      border: 'border-[#2E8B57]/30 dark:border-[#98FB98]/30',
      bg: 'bg-[#FFFDF5]/95 dark:bg-[#10291D]/95',
      icon: <CheckCircle2 className="h-5 w-5 text-[#2E8B57] dark:text-[#98FB98] shrink-0" />,
    },
    warning: {
      border: 'border-[#D97706]/35',
      bg: 'bg-[#FFFBF0]/95 dark:bg-[#2A2310]/95',
      icon: <AlertTriangle className="h-5 w-5 text-[#B45309] dark:text-[#FFD166] shrink-0" />,
    },
    urgent: {
      border: 'border-[#EA580C]/35',
      bg: 'bg-[#FFF5EE]/95 dark:bg-[#2C1B10]/95',
      icon: <AlertTriangle className="h-5 w-5 text-[#C05621] dark:text-[#FFA94D] shrink-0" />,
    },
    error: {
      border: 'border-[#DC2626]/35',
      bg: 'bg-[#FFF5F5]/95 dark:bg-[#2C1414]/95',
      icon: <XCircle className="h-5 w-5 text-[#B91C1C] dark:text-[#FCA5A5] shrink-0" />,
    },
    info: {
      border: 'border-[#2E8B57]/25',
      bg: 'bg-[#FFFDF5]/95 dark:bg-[#10291D]/95',
      icon: <Info className="h-5 w-5 text-[#2E8B57] dark:text-[#98FB98] shrink-0" />,
    },
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 w-[min(360px,calc(100vw-2rem))] pointer-events-none no-print"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const style = toneStyles[toast.tone];
            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 18, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.97 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg backdrop-blur-md ${style.bg} ${style.border}`}
              >
                {style.icon}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#123524] dark:text-[#EEF6F0] leading-snug">
                    {toast.title}
                  </p>
                  {toast.description && (
                    <p className="text-xs text-[#3D5C4B] dark:text-[#B9D2C4] mt-0.5 leading-relaxed">
                      {toast.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss notification"
                  className="text-[#5B7566] hover:text-[#123524] dark:hover:text-white transition-colors shrink-0 p-0.5"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
