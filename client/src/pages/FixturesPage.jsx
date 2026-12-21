import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Play, Sparkles, FileText } from 'lucide-react';
import { useRoom } from '../hooks/useRoom.js';
import { api } from '../lib/api.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates.jsx';
import { IplTeamLogo } from '../components/IplTeamLogo.jsx';

export function FixturesPage() {
  const { roomCode } = useParams();
  const { state, loading, error, setError } = useRoom(roomCode);
  const [busyId, setBusyId] = useState(null);

  if (loading) return <LoadingSpinner label="Loading fixtures..." />;
  if (!state) return <ErrorBanner message={error || 'Room not found.'} />;

  const { tournament, matches } = state;

  const simulate = async (matchId) => {
    setBusyId(matchId);
    setError('');
    try {
      await api.simulateMatch(tournament.roomCode, matchId);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Fixtures & Results</h1>
          <p className="text-sm text-slate-500">Simulate matches one by one or revisit completed highlights and scorecards.</p>
        </div>
        <Link to={`/room/${tournament.roomCode}/dashboard`} className="btn-secondary text-xs">
          Back to Dashboard
        </Link>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {matches.length === 0 ? (
        <EmptyState
          title="No fixtures generated yet"
          description="Finish team selection and let the host start the league to generate round-robin fixtures."
          action={<Link to={`/room/${tournament.roomCode}/lobby`} className="btn-primary">Go to Lobby</Link>}
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {matches.map((m) => (
            <div key={m._id} className="card p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wide text-emerald-600">
                  {m.label} · {m.stage}
                </span>
                <StatusBadge status={m.status} />
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between items-center font-semibold">
                  <span className="flex items-center gap-2"><IplTeamLogo team={m.teamA.teamName} size="xs" />{m.teamA.teamName}</span>
                  <span className="font-mono">{m.status === 'completed' ? m.summary.teamAScore : '—'}</span>
                </div>
                <div className="flex justify-between items-center font-semibold">
                  <span className="flex items-center gap-2"><IplTeamLogo team={m.teamB.teamName} size="xs" />{m.teamB.teamName}</span>
                  <span className="font-mono">{m.status === 'completed' ? m.summary.teamBScore : '—'}</span>
                </div>
              </div>

              <div className="text-xs text-slate-500 border-t border-slate-100 dark:border-zinc-800 pt-2 flex flex-wrap items-center justify-between gap-2">
                {m.status === 'completed' ? (
                  <>
                    <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                      {m.summary.winnerName} {m.summary.margin}
                    </span>
                    <div className="flex gap-1.5">
                      <Link to={`/match/${m._id}/highlights`} className="btn-secondary px-2.5 py-1 text-xs">
                        <Sparkles className="w-3 h-3" /> Highlights
                      </Link>
                      <Link to={`/match/${m._id}/scorecard`} className="btn-secondary px-2.5 py-1 text-xs">
                        <FileText className="w-3 h-3" /> Scorecard
                      </Link>
                    </div>
                  </>
                ) : (
                  <>
                    <span>{m.venue}</span>
                    {m.teamA.participantId && m.teamB.participantId ? (
                      <button
                        onClick={() => simulate(m._id)}
                        disabled={busyId === m._id}
                        className="btn-primary px-3 py-1 text-xs"
                      >
                        <Play className="w-3 h-3" />
                        {busyId === m._id ? 'Simulating...' : 'Simulate'}
                      </button>
                    ) : (
                      <span className="text-slate-400 italic">Waiting for teams</span>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

