import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToastHost() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-3 rounded-xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] shadow-lg px-4 py-3 text-sm text-[#0f172a] dark:text-[#f1f5f9] transition-transform"
        >
          {toast.type === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-[#21976B] shrink-0 mt-0.5" />
          )}
          {toast.type === 'error' && (
            <AlertCircle className="w-4 h-4 text-[#DC5353] shrink-0 mt-0.5" />
          )}
          {toast.type === 'info' && (
            <Info className="w-4 h-4 text-[#4f46e5] dark:text-[#a5b4fc] shrink-0 mt-0.5" />
          )}
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function ConfirmDialog() {
  const { pendingConfirm } = useApp();
  if (!pendingConfirm) return null;
  const { options, resolve } = pendingConfirm;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131722] border border-[#e5e9f2] dark:border-[#23293a] shadow-2xl p-6">
        <h3
          id="confirm-dialog-title"
          className="text-lg font-bold text-[#0f172a] dark:text-[#f1f5f9]"
        >
          {options.title}
        </h3>
        <p className="mt-2 text-sm text-[#64748b] dark:text-[#94a3b8] leading-relaxed">
          {options.description}
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => resolve(false)}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[#e5e9f2] dark:border-[#2d354a] text-[#0f172a] dark:text-[#f1f5f9] hover:bg-[#f1f5f9] dark:hover:bg-[#1b2030] transition-colors"
          >
            {options.cancelLabel || 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => resolve(true)}
            className={`px-4 py-2 text-sm font-semibold rounded-lg text-white transition-colors ${
              options.destructive
                ? 'bg-[#DC5353] hover:bg-[#C44444]'
                : 'bg-[#4f46e5] hover:bg-[#4f46e5]'
            }`}
          >
            {options.confirmLabel || 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}
