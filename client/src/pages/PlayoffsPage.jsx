import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, Play, Trophy } from 'lucide-react';
import { useRoom } from '../hooks/useRoom.js';
import { api } from '../lib/api.js';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates.jsx';

export function PlayoffsPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const { state, loading, error, setError } = useRoom(roomCode);
  const [busyId, setBusyId] = useState(null);

  if (loading) return <LoadingSpinner label="Loading playoff bracket..." />;
  if (!state) return <ErrorBanner message={error || 'Room not found.'} />;

  const { tournament, matches } = state;
  const playoffs = matches.filter((m) => m.stage !== 'league');

  const simulate = async (match) => {
    setBusyId(match._id);
    setError('');
    try {
      await api.simulateMatch(tournament.roomCode, match._id);
      if (match.stage === 'final') {
        navigate(`/room/${tournament.roomCode}/champion`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const startPlayoffs = async () => {
    setBusyId('start');
    setError('');
    try {
      await api.startPlayoffs(tournament.roomCode);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Award className="w-6 h-6 text-emerald-600" />
            Playoff Bracket
          </h1>
          <p className="text-sm text-slate-500">Qualifier 1 (1v2) · Eliminator (3v4) · Qualifier 2 · Grand Final</p>
        </div>
        {tournament.status === 'completed' && (
          <Link to={`/room/${tournament.roomCode}/champion`} className="btn-primary">
            <Trophy className="w-4 h-4" /> Champion Page
          </Link>
        )}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {playoffs.length === 0 ? (
        <EmptyState
          title="Playoffs haven't started yet"
          description="Complete all round-robin league matches, then generate the IPL playoff bracket."
          action={
            <button onClick={startPlayoffs} disabled={busyId === 'start'} className="btn-primary">
              Generate Playoff Bracket
            </button>
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {playoffs.map((m) => (
            <div
              key={m._id}
              className={`card p-5 space-y-3 ${m.stage === 'final' ? 'md:col-span-2 border-emerald-500/70' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">{m.label}</span>
                <StatusBadge status={m.status} />
              </div>

              <div className="space-y-2 text-sm">
                <div className={`flex justify-between font-semibold ${m.summary?.winnerParticipantId && m.summary.winnerParticipantId === m.teamA.participantId ? 'text-emerald-600' : ''}`}>
                  <span>{m.teamA.teamName}</span>
                  <span className="font-mono">{m.status === 'completed' ? m.summary.teamAScore : ''}</span>
                </div>
                <div className={`flex justify-between font-semibold ${m.summary?.winnerParticipantId && m.summary.winnerParticipantId === m.teamB.participantId ? 'text-emerald-600' : ''}`}>
                  <span>{m.teamB.teamName}</span>
                  <span className="font-mono">{m.status === 'completed' ? m.summary.teamBScore : ''}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                {m.status === 'completed' ? (
                  <>
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      {m.summary.winnerName} {m.summary.margin}
                    </span>
                    <div className="flex gap-1.5">
                      <Link to={`/match/${m._id}/highlights`} className="btn-secondary px-2.5 py-1 text-xs">Highlights</Link>
                      <Link to={`/match/${m._id}/scorecard`} className="btn-secondary px-2.5 py-1 text-xs">Scorecard</Link>
                    </div>
                  </>
                ) : m.teamA.participantId && m.teamB.participantId ? (
                  <>
                    <span className="text-slate-500">{m.venue}</span>
                    <button onClick={() => simulate(m)} disabled={busyId === m._id} className="btn-primary px-3 py-1 text-xs">
                      <Play className="w-3 h-3" />
                      {busyId === m._id ? 'Simulating...' : `Simulate ${m.label}`}
                    </button>
                  </>
                ) : (
                  <span className="text-slate-400 italic">Teams TBD from previous playoff matches</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

