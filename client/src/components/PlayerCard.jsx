import React from 'react';
import { Globe } from 'lucide-react';

const ROLE_STYLES = {
  BAT: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900',
  BOWL: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900',
  AR: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900',
  WK: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900',
};

export function PlayerCard({
  player,
  ratingMode = 'career',
  selected = false,
  disabled = false,
  actionLabel,
  onAction,
  badge,
  compact = false,
}) {
  const useRecent = ratingMode === 'recent';
  const ovr = useRecent ? player.recentOverallRating ?? player.overallRating : player.overallRating;
  const bat = useRecent ? player.recentBattingRating ?? player.battingRating : player.battingRating;
  const bowl = useRecent ? player.recentBowlingRating ?? player.bowlingRating : player.bowlingRating;
  const field = useRecent ? player.recentFieldingRating ?? player.fieldingRating : player.fieldingRating;

  const initials = player.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`card p-3.5 flex flex-col gap-3 transition-colors ${
        selected
          ? 'border-emerald-600 ring-1 ring-emerald-600/30 bg-emerald-50/30 dark:bg-emerald-950/20'
          : 'hover:border-slate-300 dark:hover:border-zinc-700'
      } ${disabled ? 'opacity-60' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {player.image ? (
            <img src={player.image} alt={player.name} className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-zinc-700 shrink-0" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-xs font-semibold text-slate-600 dark:text-zinc-300 shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h4 className="font-semibold text-sm truncate">{player.name}</h4>
              {player.isOverseas && <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" title={`Overseas (${player.nationality})`} />}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
              <span className="font-medium">{player.iplTeam}</span>
              <span>·</span>
              <span>{player.nationality}</span>
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="text-lg font-bold leading-none text-emerald-700 dark:text-emerald-400">{ovr}</div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">OVR</div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${ROLE_STYLES[player.role] || ROLE_STYLES.BAT}`}>
          {player.role}
        </span>
        {badge ? (
          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
            {badge}
          </span>
        ) : (
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            {player.basePrice ? `₹${player.basePrice} Cr` : ''}
          </span>
        )}
      </div>

      {!compact && (
        <div className="grid grid-cols-3 gap-1.5 text-center pt-1 border-t border-slate-100 dark:border-zinc-800">
          <div>
            <div className="text-xs font-semibold">{bat}</div>
            <div className="text-[10px] text-slate-400">BAT</div>
          </div>
          <div>
            <div className="text-xs font-semibold">{bowl}</div>
            <div className="text-[10px] text-slate-400">BOWL</div>
          </div>
          <div>
            <div className="text-xs font-semibold">{field}</div>
            <div className="text-[10px] text-slate-400">FLD</div>
          </div>
        </div>
      )}

      {actionLabel && (
        <button
          onClick={() => onAction?.(player)}
          disabled={disabled}
          className={selected ? 'btn-secondary w-full py-1.5 text-xs' : 'btn-primary w-full py-1.5 text-xs'}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

