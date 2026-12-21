import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { getSession, setSession } from '../lib/session.js';
import { IPL_TEAMS } from '../lib/iplTeams.js';
import { IplTeamLogo } from '../components/IplTeamLogo.jsx';
import { ErrorBanner } from '../components/UIStates.jsx';

export function JoinTournamentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const session = getSession();

  const [displayName, setDisplayName] = useState(location.state?.displayName || session.displayName || '');
  const [roomCode, setRoomCode] = useState((searchParams.get('code') || '').toUpperCase());
  const [teamName, setTeamName] = useState('');
  const [takenTeams, setTakenTeams] = useState([]);
  const [checkingRoom, setCheckingRoom] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Auto-check which IPL teams are already taken when a valid room code is typed
  useEffect(() => {
    const code = roomCode.trim().toUpperCase();
    if (code.length < 6) {
      setTakenTeams([]);
      return;
    }
    let cancelled = false;
    setCheckingRoom(true);
    api.getRoomState(code)
      .then((state) => {
        if (cancelled) return;
        const taken = (state.participants || []).map((p) => p.teamName);
        setTakenTeams(taken);
        if (!teamName || taken.includes(teamName)) {
          const firstOpen = IPL_TEAMS.find((t) => !taken.includes(t.name));
          if (firstOpen) setTeamName(firstOpen.name);
        }
      })
      .catch(() => {
        if (!cancelled) setTakenTeams([]);
      })
      .finally(() => {
        if (!cancelled) setCheckingRoom(false);
      });
    return () => {
      cancelled = true;
    };
  }, [roomCode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!displayName.trim() || !roomCode.trim()) {
      setError('Enter both your display name and the room code.');
      return;
    }
    if (!teamName) {
      setError('Please choose an available IPL team.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.joinTournament({
        displayName: displayName.trim(),
        roomCode: roomCode.trim().toUpperCase(),
        teamName,
        participantId: session.participantId || undefined,
      });
      setSession({
        participantId: res.participantId,
        displayName: displayName.trim(),
        roomCode: res.roomCode,
      });
      const status = res.state?.tournament?.status;
      if (status === 'selection') {
        navigate(
          res.state.tournament.selectionMode === 'free'
            ? `/room/${res.roomCode}/select`
            : `/room/${res.roomCode}/auction-draft`
        );
      } else if (status === 'league' || status === 'playoffs') {
        navigate(`/room/${res.roomCode}/dashboard`);
      } else if (status === 'completed') {
        navigate(`/room/${res.roomCode}/champion`);
      } else {
        navigate(`/room/${res.roomCode}/lobby`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Join Tournament</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Enter the room code shared by the host and choose an available IPL franchise.
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Display Name *</label>
            <input
              className="input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your unique name in the room"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Room Code *</label>
            <input
              className="input font-mono uppercase tracking-widest text-base"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="AB12CD"
              maxLength={8}
              required
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Choose Available IPL Team *
            </label>
            {checkingRoom && <span className="text-[11px] text-slate-400">Checking taken teams...</span>}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {IPL_TEAMS.map((team) => {
              const taken = takenTeams.includes(team.name);
              const selected = teamName === team.name && !taken;
              return (
                <button
                  type="button"
                  key={team.code}
                  disabled={taken}
                  onClick={() => setTeamName(team.name)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-all ${
                    taken
                      ? 'opacity-40 cursor-not-allowed border-slate-200 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-900'
                      : selected
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-600/30'
                      : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-950'
                  }`}
                >
                  <IplTeamLogo team={team} size="md" />
                  <span className="text-[11px] font-bold leading-tight">{team.code}</span>
                  <span className="text-[10px] text-slate-500 dark:text-zinc-400">
                    {taken ? 'Taken' : team.city}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button type="button" onClick={() => navigate('/')} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Joining...' : 'Join Room'}
          </button>
        </div>
      </form>
    </div>
  );
}
