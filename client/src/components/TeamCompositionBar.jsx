import React from 'react';

export function TeamCompositionBar({ players = [], budget, maxPlayers = 11, maxOverseas = 4 }) {
  const total = players.length;
  const overseas = players.filter((p) => p.isOverseas).length;
  const bat = players.filter((p) => p.role === 'BAT').length;
  const wk = players.filter((p) => p.role === 'WK').length;
  const ar = players.filter((p) => p.role === 'AR').length;
  const bowl = players.filter((p) => p.role === 'BOWL').length;
  const bowlingOptions = ar + bowl;

  const avgOvr =
    total > 0 ? Math.round(players.reduce((s, p) => s + (p.overallRating || 0), 0) / total) : 0;

  return (
    <div className="card p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-center">
      <div>
        <div className={`text-lg font-bold ${total >= 11 ? 'text-emerald-600' : ''}`}>{total}/{maxPlayers}</div>
        <div className="text-[11px] text-slate-500">Players</div>
      </div>
      <div>
        <div className={`text-lg font-bold ${overseas > maxOverseas ? 'text-red-600' : ''}`}>{overseas}/{maxOverseas}</div>
        <div className="text-[11px] text-slate-500">Overseas</div>
      </div>
      <div>
        <div className={`text-lg font-bold ${wk < 1 ? 'text-amber-600' : 'text-emerald-600'}`}>{wk}</div>
        <div className="text-[11px] text-slate-500">WK (min 1)</div>
      </div>
      <div>
        <div className="text-lg font-bold">{bat}</div>
        <div className="text-[11px] text-slate-500">BAT</div>
      </div>
      <div>
        <div className={`text-lg font-bold ${bowlingOptions < 5 ? 'text-amber-600' : 'text-emerald-600'}`}>
          {bowlingOptions}
        </div>
        <div className="text-[11px] text-slate-500">Bowl Opts ({bowl}+{ar})</div>
      </div>
      <div>
        <div className="text-lg font-bold text-emerald-600">{avgOvr || '—'}</div>
        <div className="text-[11px] text-slate-500">Avg Rating</div>
      </div>
      {budget !== undefined && (
        <div>
          <div className="text-lg font-bold">₹{Number(budget).toFixed(1)}</div>
          <div className="text-[11px] text-slate-500">Cr Left</div>
        </div>
      )}
    </div>
  );
}

