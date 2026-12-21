import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Search, Sparkles, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useRoom } from '../hooks/useRoom.js';
import { api } from '../lib/api.js';
import { PlayerCard } from '../components/PlayerCard.jsx';
import { TeamCompositionBar } from '../components/TeamCompositionBar.jsx';
import { ErrorBanner, LoadingSpinner } from '../components/UIStates.jsx';

export function PlayerSelectionPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const { state, loading, error, setError, myTeam, isHost, session } = useRoom(roomCode);

  const [players, setPlayers] = useState([]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('ALL');
  const [selectedIds, setSelectedIds] = useState([]);
  const [busy, setBusy] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    api.getPlayers({ ratingMode: state?.tournament?.ratingMode || 'career' })
      .then((res) => setPlayers(res.players))
      .catch((err) => setError(err.message));
  }, [state?.tournament?.ratingMode, setError]);

  useEffect(() => {
    if (myTeam?.players) {
      setSelectedIds(myTeam.players.map((p) => p.playerId));
    }
  }, [myTeam]);

  if (loading) return <LoadingSpinner label="Loading selection room..." />;
  if (!state) return <ErrorBanner message={error || 'Room not found.'} />;

  const { tournament } = state;

  // For auction / draft modes, link directly to the live room
  if (tournament.selectionMode !== 'free') {
    return (
      <div className="max-w-2xl mx-auto card p-8 text-center space-y-4">
        <h1 className="text-2xl font-bold capitalize">{tournament.selectionMode} Mode Active</h1>
        <p className="text-sm text-slate-600 dark:text-zinc-400">
          This tournament uses <strong>{tournament.selectionMode}</strong> mode so no two participants can own the same player.
        </p>
        <div className="flex justify-center gap-3">
          <Link to={`/room/${tournament.roomCode}/auction-draft`} className="btn-primary">
            Open {tournament.selectionMode === 'auction' ? 'Auction' : 'Draft'} Room
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link to={`/room/${tournament.roomCode}/team`} className="btn-secondary">
            View My Team
          </Link>
        </div>
      </div>
    );
  }

  const filtered = players.filter((p) => {
    if (role !== 'ALL' && p.role !== role) return false;
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const selectedPlayers = players.filter((p) => selectedIds.includes(p.playerId));

  const togglePlayer = (player) => {
    setSavedMsg('');
    if (selectedIds.includes(player.playerId)) {
      setSelectedIds(selectedIds.filter((id) => id !== player.playerId));
      return;
    }
    if (selectedIds.length >= 11) {
      setError('You already selected 11 players.');
      return;
    }
    const overseasCount = selectedPlayers.filter((p) => p.isOverseas).length;
    if (player.isOverseas && overseasCount >= 4) {
      setError('Maximum 4 overseas players allowed.');
      return;
    }
    setError('');
    setSelectedIds([...selectedIds, player.playerId]);
  };

  const handleSave = async () => {
    setBusy(true);
    setError('');
    try {
      const cap = myTeam?.captainId && selectedIds.includes(myTeam.captainId) ? myTeam.captainId : selectedIds[0];
      const vc = myTeam?.viceCaptainId && selectedIds.includes(myTeam.viceCaptainId) && myTeam.viceCaptainId !== cap
        ? myTeam.viceCaptainId
        : selectedIds.find((id) => id !== cap);
      await api.saveTeam(tournament.roomCode, {
        participantId: session.participantId,
        playerIds: selectedIds,
        captainId: cap,
        viceCaptainId: vc,
      });
      setSavedMsg('Squad saved! Head to My Team to verify rules and set Captain/Vice-Captain.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAutoFill = async () => {
    setBusy(true);
    setError('');
    try {
      await api.autoFillTeams(tournament.roomCode, session.participantId);
      setSavedMsg('Auto-filled balanced XI for all incomplete teams.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleStartLeague = async () => {
    setBusy(true);
    setError('');
    try {
      await api.startLeague(tournament.roomCode, session.participantId);
      navigate(`/room/${tournament.roomCode}/dashboard`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Player Selection (Free Mode)</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Pick exactly 11 players · Max 4 overseas · Min 1 WK · Min 5 bowling options (BOWL/AR)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleSave} disabled={busy} className="btn-primary">
            <CheckCircle2 className="w-4 h-4" />
            Save My XI
          </button>
          {isHost && (
            <>
              <button onClick={handleAutoFill} disabled={busy} className="btn-secondary">
                <Sparkles className="w-4 h-4" />
                Auto-Fill Incomplete
              </button>
              <button onClick={handleStartLeague} disabled={busy} className="btn-primary">
                Start League
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />
      {savedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-900 px-3.5 py-2 text-sm text-emerald-800 dark:text-emerald-200">
          {savedMsg}
        </div>
      )}

      <TeamCompositionBar players={selectedPlayers} />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search players..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-1">
          {['ALL', 'BAT', 'WK', 'AR', 'BOWL'].map((r) => (
            <button
              key={r}
              onClick={() => setRole(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                role === r
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {filtered.map((p) => {
          const isSel = selectedIds.includes(p.playerId);
          return (
            <PlayerCard
              key={p.playerId}
              player={p}
              ratingMode={tournament.ratingMode}
              selected={isSel}
              actionLabel={isSel ? 'Remove' : 'Add to XI'}
              onAction={togglePlayer}
            />
          );
        })}
      </div>
    </div>
  );
}

