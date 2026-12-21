import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useRoom } from '../hooks/useRoom.js';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates.jsx';
import { IplTeamLogo } from '../components/IplTeamLogo.jsx';

export function PointsTablePage() {
  const { roomCode } = useParams();
  const { state, loading, error } = useRoom(roomCode);

  if (loading) return <LoadingSpinner label="Loading points table..." />;
  if (!state) return <ErrorBanner message={error || 'Room not found.'} />;

  const { tournament, standings } = state;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Points Table</h1>
          <p className="text-sm text-slate-500">Top 4 teams qualify for the playoffs · Sorted by Points, then Net Run Rate (NRR).</p>
        </div>
        <Link to={`/room/${tournament.roomCode}/playoffs`} className="btn-secondary text-xs">Playoff Bracket</Link>
      </div>

      {standings.length === 0 ? (
        <EmptyState title="No standings yet" description="Start the league to initialize the tournament points table." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-zinc-950 text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-zinc-800">
                <tr>
                  <th className="text-left px-4 py-3">Pos</th>
                  <th className="text-left px-4 py-3">Team</th>
                  <th className="text-center px-3 py-3">P</th>
                  <th className="text-center px-3 py-3">W</th>
                  <th className="text-center px-3 py-3">L</th>
                  <th className="text-center px-3 py-3">T</th>
                  <th className="text-center px-3 py-3">Pts</th>
                  <th className="text-right px-4 py-3">NRR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {standings.map((s) => {
                  const qualified = s.rank <= 4;
                  return (
                    <tr key={s.participantId} className={qualified ? 'bg-emerald-50/30 dark:bg-emerald-950/15' : ''}>
                      <td className="px-4 py-3 font-bold">
                        {s.rank}
                        {qualified && <span className="ml-1.5 text-[10px] font-bold text-emerald-600">Q</span>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <IplTeamLogo team={s.teamName} size="sm" />
                          <div>
                            <div className="font-semibold">{s.teamName}</div>
                            <div className="text-xs text-slate-500">{s.displayName}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">{s.played}</td>
                      <td className="px-3 py-3 text-center">{s.wins}</td>
                      <td className="px-3 py-3 text-center">{s.losses}</td>
                      <td className="px-3 py-3 text-center">{s.ties}</td>
                      <td className="px-3 py-3 text-center font-bold text-emerald-700 dark:text-emerald-400">{s.points}</td>
                      <td className="px-4 py-3 text-right font-mono font-medium">
                        {s.nrr >= 0 ? `+${s.nrr.toFixed(3)}` : s.nrr.toFixed(3)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

