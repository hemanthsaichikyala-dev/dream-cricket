import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FastForward, Trophy, Calendar, ListOrdered, Award, ArrowRight } from 'lucide-react';
import { useRoom } from '../hooks/useRoom.js';
import { api } from '../lib/api.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { ErrorBanner, LoadingSpinner } from '../components/UIStates.jsx';

export function DashboardPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const { state, loading, error, setError } = useRoom(roomCode);
  const [busy, setBusy] = useState(false);

  if (loading) return <LoadingSpinner label="Loading tournament dashboard..." />;
  if (!state) return <ErrorBanner message={error || 'Room not found.'} />;

  const { tournament, participants, matches, standings } = state;
  const leagueMatches = matches.filter((m) => m.stage === 'league');
  const completedLeague = leagueMatches.filter((m) => m.status === 'completed');
  const nextScheduled = matches.find((m) => m.status === 'scheduled' && m.teamA.participantId && m.teamB.participantId);
  const allLeagueDone = leagueMatches.length > 0 && completedLeague.length === leagueMatches.length;

  const handleSimulateNext = async () => {
    if (!nextScheduled) return;
    setBusy(true);
    setError('');
    try {
      await api.simulateMatch(tournament.roomCode, nextScheduled._id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSimAllLeague = async () => {
    setBusy(true);
    setError('');
    try {
      await api.simulateAllLeague(tournament.roomCode);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleStartPlayoffs = async () => {
    setBusy(true);
    setError('');
    try {
      await api.startPlayoffs(tournament.roomCode);
      navigate(`/room/${tournament.roomCode}/playoffs`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold">{tournament.name}</h1>
            <StatusBadge status={tournament.status} />
          </div>
          <p className="text-sm text-slate-500">
            Room <span className="font-mono font-semibold">{tournament.roomCode}</span> · {participants.length} teams · Pitch:{' '}
            <span className="capitalize">{tournament.pitchType}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {nextScheduled && (
            <button onClick={handleSimulateNext} disabled={busy} className="btn-primary">
              <FastForward className="w-4 h-4" />
              Simulate {nextScheduled.label}
            </button>
          )}
          {tournament.status === 'league' && !allLeagueDone && (
            <button onClick={handleSimAllLeague} disabled={busy} className="btn-secondary">
              Simulate All League
            </button>
          )}
          {tournament.status === 'league' && allLeagueDone && (
            <button onClick={handleStartPlayoffs} disabled={busy} className="btn-primary">
              <Award className="w-4 h-4" />
              Generate Playoffs
            </button>
          )}
          {tournament.status === 'completed' && (
            <Link to={`/room/${tournament.roomCode}/champion`} className="btn-primary">
              <Trophy className="w-4 h-4" />
              View Champion
            </Link>
          )}
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="grid sm:grid-cols-4 gap-4">
        <div className="card p-4">
          <div className="text-xs text-slate-500 uppercase">Teams</div>
          <div className="text-2xl font-bold mt-1">{participants.length}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500 uppercase">League Progress</div>
          <div className="text-2xl font-bold mt-1">{completedLeague.length}/{leagueMatches.length}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500 uppercase">Table Leader</div>
          <div className="text-lg font-bold mt-1 truncate text-emerald-600">{standings[0]?.teamName || '—'}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500 uppercase">Champion</div>
          <div className="text-lg font-bold mt-1 truncate">{tournament.championTeamName || 'TBD'}</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <ListOrdered className="w-4 h-4 text-emerald-600" />
              Top Standings
            </h2>
            <Link to={`/room/${tournament.roomCode}/points`} className="text-xs text-emerald-600 font-medium hover:underline">
              Full Table
            </Link>
          </div>
          {standings.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">Standings will appear once the league starts.</p>
          ) : (
            <table className="w-full text-xs">
              <thead className="text-slate-400 border-b border-slate-100 dark:border-zinc-800">
                <tr>
                  <th className="text-left py-2">#</th>
                  <th className="text-left py-2">Team</th>
                  <th className="text-center py-2">P</th>
                  <th className="text-center py-2">W</th>
                  <th className="text-center py-2">Pts</th>
                  <th className="text-right py-2">NRR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {standings.slice(0, 6).map((s) => (
                  <tr key={s.participantId}>
                    <td className="py-2 font-semibold">{s.rank}</td>
                    <td className="py-2 font-medium">{s.teamName}</td>
                    <td className="py-2 text-center">{s.played}</td>
                    <td className="py-2 text-center">{s.wins}</td>
                    <td className="py-2 text-center font-bold">{s.points}</td>
                    <td className="py-2 text-right font-mono">{s.nrr >= 0 ? `+${s.nrr.toFixed(3)}` : s.nrr.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              Recent Results
            </h2>
            <Link to={`/room/${tournament.roomCode}/fixtures`} className="text-xs text-emerald-600 font-medium hover:underline inline-flex items-center gap-1">
              All Fixtures <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2.5">
            {matches.filter((m) => m.status === 'completed').slice(-4).reverse().map((m) => (
              <div key={m._id} className="rounded-lg border border-slate-100 dark:border-zinc-800 p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold">{m.label}: {m.teamA.teamName} vs {m.teamB.teamName}</div>
                  <div className="text-slate-500 mt-0.5">
                    {m.summary.teamAScore} · {m.summary.teamBScore} — <span className="text-emerald-600 font-medium">{m.summary.winnerName} {m.summary.margin}</span>
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <Link to={`/match/${m._id}/highlights`} className="btn-secondary px-2 py-1 text-[11px]">Highlights</Link>
                  <Link to={`/match/${m._id}/scorecard`} className="btn-secondary px-2 py-1 text-[11px]">Card</Link>
                </div>
              </div>
            ))}
            {matches.filter((m) => m.status === 'completed').length === 0 && (
              <p className="text-xs text-slate-400 py-4">No matches simulated yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

