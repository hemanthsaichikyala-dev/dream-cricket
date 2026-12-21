import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, Shield } from 'lucide-react';
import { useRoom } from '../hooks/useRoom.js';
import { api } from '../lib/api.js';
import { TeamCompositionBar } from '../components/TeamCompositionBar.jsx';
import { IplTeamLogo } from '../components/IplTeamLogo.jsx';
import { ErrorBanner, LoadingSpinner, EmptyState } from '../components/UIStates.jsx';

export function MyTeamPage() {
  const { roomCode } = useParams();
  const { state, loading, error, setError, me, myTeam, session } = useRoom(roomCode);
  const [teamName, setTeamName] = useState('');
  const [captainId, setCaptainId] = useState('');
  const [viceCaptainId, setViceCaptainId] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (myTeam) {
      setTeamName(myTeam.teamName || '');
      setCaptainId(myTeam.captainId || '');
      setViceCaptainId(myTeam.viceCaptainId || '');
    }
  }, [myTeam]);

  if (loading) return <LoadingSpinner label="Loading your team..." />;
  if (!state) return <ErrorBanner message={error || 'Room not found.'} />;
  if (!myTeam) {
    return (
      <EmptyState
        title="No team found"
        description="Join this room from the Join Tournament page to manage your fantasy XI."
        action={<Link to="/join" className="btn-primary">Join Tournament</Link>}
      />
    );
  }

  const handleSaveMeta = async () => {
    setBusy(true);
    setError('');
    setSavedMsg('');
    try {
      await api.saveTeam(state.tournament.roomCode, {
        participantId: session.participantId,
        teamName,
        captainId,
        viceCaptainId,
      });
      setSavedMsg('Team name, Captain & Vice-Captain updated!');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <IplTeamLogo team={myTeam.teamName} size="lg" />
          <div>
            <h1 className="text-2xl font-bold">{myTeam.teamName}</h1>
            <p className="text-sm text-slate-500">
              Owner: {myTeam.displayName} · {myTeam.isLocked ? 'Locked for tournament' : 'Editable before league starts'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {myTeam.isValid ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900">
              <CheckCircle2 className="w-3.5 h-3.5" /> Valid XI
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900">
              <AlertTriangle className="w-3.5 h-3.5" /> Incomplete
            </span>
          )}
          <Link to={`/room/${state.tournament.roomCode}/select`} className="btn-secondary text-xs">
            Back to Selection
          </Link>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />
      {savedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-sm text-emerald-800 dark:text-emerald-200">
          {savedMsg}
        </div>
      )}

      <TeamCompositionBar players={myTeam.players} budget={state.tournament.selectionMode === 'auction' ? me?.remainingBudget : undefined} />

      {myTeam.validationErrors?.length > 0 && (
        <div className="card p-4 border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20 space-y-1">
          <h3 className="text-xs font-semibold uppercase text-amber-700 dark:text-amber-300">Validation Checklist</h3>
          <ul className="list-disc list-inside text-xs text-amber-800 dark:text-amber-200 space-y-0.5">
            {myTeam.validationErrors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="card p-4 grid sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Team Name</label>
          <input className="input" value={teamName} onChange={(e) => setTeamName(e.target.value)} disabled={myTeam.isLocked} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Captain (C)</label>
          <select className="input" value={captainId} onChange={(e) => setCaptainId(e.target.value)} disabled={myTeam.isLocked}>
            <option value="">Select Captain</option>
            {myTeam.players.map((p) => (
              <option key={p.playerId} value={p.playerId}>{p.name} ({p.role})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Vice-Captain (VC)</label>
          <select className="input" value={viceCaptainId} onChange={(e) => setViceCaptainId(e.target.value)} disabled={myTeam.isLocked}>
            <option value="">Select Vice-Captain</option>
            {myTeam.players.map((p) => (
              <option key={p.playerId} value={p.playerId}>{p.name} ({p.role})</option>
            ))}
          </select>
        </div>
        <button onClick={handleSaveMeta} disabled={busy || myTeam.isLocked} className="btn-primary">
          <Shield className="w-4 h-4" />
          Save Roles
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-zinc-950 text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-zinc-800">
              <tr>
                <th className="text-left px-4 py-3">#</th>
                <th className="text-left px-4 py-3">Player</th>
                <th className="text-left px-4 py-3">Role</th>
                <th className="text-left px-4 py-3">Team</th>
                <th className="text-center px-4 py-3">BAT</th>
                <th className="text-center px-4 py-3">BOWL</th>
                <th className="text-center px-4 py-3">FLD</th>
                <th className="text-center px-4 py-3">OVR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {myTeam.players.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-400">
                    No players selected yet.
                  </td>
                </tr>
              ) : (
                myTeam.players.map((p, idx) => (
                  <tr key={p.playerId} className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40">
                    <td className="px-4 py-2.5 text-slate-400">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-medium">
                      {p.name}{' '}
                      {p.playerId === myTeam.captainId && (
                        <span className="ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">C</span>
                      )}
                      {p.playerId === myTeam.viceCaptainId && (
                        <span className="ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-700 text-white">VC</span>
                      )}
                      {p.isOverseas && <span className="ml-1 text-[10px] text-slate-400">✈</span>}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-semibold">{p.role}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">{p.iplTeam}</td>
                    <td className="px-4 py-2.5 text-center">{p.battingRating}</td>
                    <td className="px-4 py-2.5 text-center">{p.bowlingRating}</td>
                    <td className="px-4 py-2.5 text-center">{p.fieldingRating}</td>
                    <td className="px-4 py-2.5 text-center font-bold text-emerald-600">{p.overallRating}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

