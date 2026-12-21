import React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500 dark:text-zinc-400">
      <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
      <span className="flex-1">{message}</span>
      {onDismiss && (
        <button onClick={onDismiss} className="text-xs font-semibold hover:underline">
          Dismiss
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="card p-10 text-center flex flex-col items-center gap-2">
      <h3 className="font-semibold text-base">{title}</h3>
      {description && <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-md">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

