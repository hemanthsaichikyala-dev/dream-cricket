import React, { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { CheckCircle2, Copy, Crown, Play, Trash2, Users, Wifi, WifiOff } from 'lucide-react';
import { useRoom } from '../hooks/useRoom.js';
import { api } from '../lib/api.js';
import { clearRoomSession } from '../lib/session.js';
import { ErrorBanner, LoadingSpinner, EmptyState } from '../components/UIStates.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { IplTeamLogo } from '../components/IplTeamLogo.jsx';
import { ShareRoomBar } from '../components/ShareRoomBar.jsx';

export function LobbyPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const { state, loading, error, setError, disbandedMessage, me, isHost, session } = useRoom(roomCode);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDisband, setConfirmDisband] = useState(false);

  if (loading) return <LoadingSpinner label="Joining lobby..." />;
  if (disbandedMessage) {
    return (
      <EmptyState
        title="Room Disbanded"
        description={disbandedMessage}
        action={<Link to="/" className="btn-primary">Back to Home</Link>}
      />
    );
  }
  if (!state) return <ErrorBanner message={error || 'Room not found.'} />;

  const { tournament, participants } = state;

  const copyCode = async () => {
    await navigator.clipboard?.writeText(tournament.roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleToggleReady = async () => {
    if (!me) return;
    setBusy(true);
    try {
      await api.toggleReady(tournament.roomCode, session.participantId, !me.isReady);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleStartSelection = async () => {
    setBusy(true);
    setError('');
    try {
      await api.startSelection(tournament.roomCode, session.participantId);
      if (tournament.selectionMode === 'free') {
        navigate(`/room/${tournament.roomCode}/select`);
      } else {
        navigate(`/room/${tournament.roomCode}/auction-draft`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDisband = async () => {
    setBusy(true);
    setError('');
    try {
      await api.disbandRoom(tournament.roomCode, session.participantId);
      clearRoomSession();
      navigate('/');
    } catch (err) {
      setError(err.message);
      setConfirmDisband(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold">{tournament.name}</h1>
            <StatusBadge status={tournament.status} />
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Mode: <span className="font-semibold capitalize">{tournament.selectionMode}</span> · Rating:{' '}
            <span className="font-semibold capitalize">{tournament.ratingMode}</span> · Pitch:{' '}
            <span className="font-semibold capitalize">{tournament.pitchType}</span>
            {tournament.selectionMode === 'auction' && (
              <> · Timer: <span className="font-semibold">{tournament.auctionTimerSeconds || 10}s</span></>
            )}{' '}
            · Max {tournament.maxParticipants} teams
          </p>
        </div>

        <button
          onClick={copyCode}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-emerald-800 dark:text-emerald-300 shrink-0"
        >
          <span className="text-xs uppercase font-medium">Room Code</span>
          <span className="font-mono text-lg font-bold tracking-widest">{tournament.roomCode}</span>
          <Copy className="w-4 h-4" />
          {copied && <span className="text-xs font-semibold">Copied!</span>}
        </button>
      </div>

      {/* Share Invite Link to WhatsApp, Instagram, and X */}
      <ShareRoomBar roomCode={tournament.roomCode} tournamentName={tournament.name} />

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {tournament.status !== 'lobby' && (
        <div className="card p-4 border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-emerald-900 dark:text-emerald-200">
            Tournament is currently in <strong className="capitalize">{tournament.status}</strong> stage.
          </p>
          <div className="flex gap-2">
            {tournament.status === 'selection' && (
              <Link
                to={tournament.selectionMode === 'free' ? `/room/${tournament.roomCode}/select` : `/room/${tournament.roomCode}/auction-draft`}
                className="btn-primary text-xs"
              >
                Go to {tournament.selectionMode === 'free' ? 'Team Selection' : `${tournament.selectionMode} Room`}
              </Link>
            )}
            <Link to={`/room/${tournament.roomCode}/dashboard`} className="btn-secondary text-xs">
              Open Dashboard
            </Link>
          </div>
        </div>
      )}

      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-600" />
            Participants ({participants.length}/{tournament.maxParticipants})
          </h2>
          <span className="text-xs text-slate-500">Real-time updates enabled</span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {participants.map((p) => (
            <div
              key={p.participantId}
              className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-zinc-800 px-3.5 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <IplTeamLogo team={p.teamName} size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-sm truncate">{p.displayName}</span>
                    {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" title="Host" />}
                    {p.participantId === session.participantId && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-500">You</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{p.teamName}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {p.isConnected ? (
                  <Wifi className="w-3.5 h-3.5 text-emerald-500" title="Connected" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-slate-400" title="Disconnected" />
                )}
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    p.isReady
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {p.isReady ? 'Ready' : 'Waiting'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Actions & Host Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {participants.length < 2
            ? 'Share the invite link so at least 1 friend joins (minimum 2 teams).'
            : 'Once everyone is ready, the host can launch team selection.'}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {me && tournament.status === 'lobby' && (
            <button onClick={handleToggleReady} disabled={busy} className="btn-secondary flex-1 sm:flex-none">
              <CheckCircle2 className="w-4 h-4" />
              {me.isReady ? 'Unready' : 'Mark Ready'}
            </button>
          )}
          {isHost && tournament.status === 'lobby' && (
            <button onClick={handleStartSelection} disabled={busy || participants.length < 2} className="btn-primary flex-1 sm:flex-none">
              <Play className="w-4 h-4" />
              Start {tournament.selectionMode === 'free' ? 'Selection' : tournament.selectionMode === 'draft' ? 'Draft' : 'Auction'}
            </button>
          )}
          {isHost && (
            <button
              onClick={() => setConfirmDisband(true)}
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-700 dark:text-red-300 font-medium px-3.5 py-2 text-sm transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Disband Room
            </button>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmDisband && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card p-6 max-w-sm w-full space-y-4 shadow-xl">
            <div className="space-y-1">
              <h3 className="text-lg font-bold">Disband Room?</h3>
              <p className="text-sm text-slate-600 dark:text-zinc-400">
                This will permanently close room <span className="font-mono font-semibold">{tournament.roomCode}</span>,
                remove all teams and matches, and disconnect all participants.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmDisband(false)} disabled={busy} className="btn-secondary">
                Cancel
              </button>
              <button
                onClick={handleDisband}
                disabled={busy}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium px-4 py-2 text-sm"
              >
                <Trash2 className="w-4 h-4" />
                {busy ? 'Disbanding...' : 'Yes, Disband'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
