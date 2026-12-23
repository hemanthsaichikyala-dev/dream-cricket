import React from 'react';
import { Globe } from 'lucide-react';

const ROLE_META = {
  BAT: { label: 'Batter', className: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30' },
  BOWL: { label: 'Bowler', className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  AR: { label: 'All-Rounder', className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  WK: { label: 'Wicketkeeper', className: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30' },
};

function RatingBar({ label, value, colorClass }) {
  const safeVal = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] font-semibold">
        <span className="text-slate-500 dark:text-zinc-400 tracking-wide">{label}</span>
        <span className="font-mono text-slate-800 dark:text-zinc-100">{safeVal}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-200/80 dark:bg-zinc-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ease-out ${colorClass}`}
          style={{ width: `${safeVal}%` }}
        />
      </div>
    </div>
  );
}

export function AuctionSpotlightCard({ player, ratingMode = 'career' }) {
  if (!player) return null;

  const useRecent = ratingMode === 'recent';
  const ovr = useRecent ? player.recentOverallRating ?? player.overallRating : player.overallRating;
  const bat = useRecent ? player.recentBattingRating ?? player.battingRating : player.battingRating;
  const bowl = useRecent ? player.recentBowlingRating ?? player.bowlingRating : player.bowlingRating;
  const field = useRecent ? player.recentFieldingRating ?? player.fieldingRating : player.fieldingRating;
  const roleMeta = ROLE_META[player.role] || ROLE_META.BAT;

  const initials = player.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const batStats = useRecent && player.recentBattingStats?.matches ? player.recentBattingStats : player.battingStats;
  const bowlStats = player.bowlingStats;

  return (
    <div
      key={player.playerId}
      className="anim-lot-enter relative rounded-2xl border border-slate-200/90 dark:border-zinc-800 bg-gradient-to-br from-slate-50 via-white to-emerald-50/40 dark:from-zinc-950 dark:via-zinc-900 dark:to-emerald-950/25 p-4 sm:p-5 overflow-hidden"
    >
      {/* Subtle stadium spotlight glow */}
      <div
        className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-emerald-500/10 dark:bg-emerald-500/15 blur-2xl"
        aria-hidden="true"
      />

      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {player.image ? (
            <img
              src={player.image}
              alt={player.name}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-emerald-500/40 shadow-md shrink-0"
            />
          ) : (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white border-2 border-emerald-400/50 shadow-md shadow-emerald-600/20 flex items-center justify-center text-xl sm:text-2xl font-black tracking-tight shrink-0">
              {initials}
            </div>
          )}

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${roleMeta.className}`}>
                {roleMeta.label}
              </span>
              {player.isOverseas && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                  <Globe className="w-3 h-3" /> Overseas
                </span>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
              {player.name}
            </h2>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-zinc-400">
              <span className="font-semibold text-slate-700 dark:text-zinc-200">{player.iplTeam}</span>
              <span>·</span>
              <span>{player.nationality}</span>
              {player.battingStyle && (
                <>
                  <span>·</span>
                  <span className="hidden sm:inline">{player.battingStyle}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Overall Rating Crest */}
        <div className="flex sm:flex-col items-center justify-between sm:justify-center px-4 py-2 sm:py-3 rounded-2xl bg-white/90 dark:bg-zinc-950/80 border border-emerald-200 dark:border-emerald-900/70 shadow-sm shrink-0">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 sm:order-2">OVR</span>
          <span className="text-3xl sm:text-4xl font-black font-mono text-emerald-600 dark:text-emerald-400 leading-none sm:order-1">
            {ovr}
          </span>
        </div>
      </div>

      {/* Visual Rating Bars */}
      <div className="relative grid grid-cols-3 gap-3 sm:gap-4 mt-4 pt-3.5 border-t border-slate-200/70 dark:border-zinc-800/80">
        <RatingBar label="BAT" value={bat} colorClass="bg-gradient-to-r from-blue-500 to-cyan-500" />
        <RatingBar label="BOWL" value={bowl} colorClass="bg-gradient-to-r from-emerald-500 to-teal-400" />
        <RatingBar label="FIELD" value={field} colorClass="bg-gradient-to-r from-amber-500 to-yellow-400" />
      </div>

      {/* Quick Stat Pills */}
      <div className="relative flex flex-wrap gap-1.5 mt-3 text-[11px]">
        {batStats?.runs > 0 && (
          <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/80 border border-slate-200/70 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 font-medium">
            {batStats.runs} runs · SR {batStats.strikeRate}
          </span>
        )}
        {bowlStats?.wickets > 0 && (
          <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/80 border border-slate-200/70 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 font-medium">
            {bowlStats.wickets} wkts · Econ {bowlStats.economy}
          </span>
        )}
        {useRecent && (
          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold">
            Recent Form Mode
          </span>
        )}
      </div>
    </div>
  );
}

