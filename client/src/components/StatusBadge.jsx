import React from 'react';

const STATUS_MAP = {
  lobby: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300',
  selection: 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900',
  league: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900',
  playoffs: 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900',
  completed: 'bg-emerald-600 text-white',
  scheduled: 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300',
};

export function StatusBadge({ status, label }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_MAP[status] || STATUS_MAP.lobby}`}>
      {label || status}
    </span>
  );
}

