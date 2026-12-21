import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { getSession, setSession } from '../lib/session.js';
import { IPL_TEAMS } from '../lib/iplTeams.js';
import { IplTeamLogo } from '../components/IplTeamLogo.jsx';
import { ErrorBanner } from '../components/UIStates.jsx';

export function CreateTournamentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const session = getSession();

  const [form, setForm] = useState({
    displayName: location.state?.displayName || session.displayName || '',
    name: 'Dream Cricket Championship',
    teamName: IPL_TEAMS[0].name,
    maxParticipants: 6,
    selectionMode: 'auction',
    ratingMode: 'career',
    pitchType: 'balanced',
    auctionBudget: 100,
    auctionMaxBasePrice: 2,
    auctionOpeningTimerSeconds: 10,
    auctionTimerSeconds: 10,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.displayName.trim()) {
      setError('Display name is required.');
      return;
    }
    if (!form.teamName) {
      setError('Please select an IPL team.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.createTournament({
        ...form,
        participantId: session.participantId || undefined,
      });
      setSession({
        participantId: res.participantId,
        displayName: form.displayName.trim(),
        roomCode: res.roomCode,
      });
      navigate(`/room/${res.roomCode}/lobby`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Create Tournament</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Pick your IPL franchise, configure auction settings, and share the room code with friends.
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Display Name *</label>
            <input
              className="input"
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              placeholder="Your name"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Tournament Name</label>
            <input
              className="input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
        </div>

        {/* Visual IPL Team Picker (Official Franchise Names Only) */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Select Your IPL Team *
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {IPL_TEAMS.map((team) => {
              const selected = form.teamName === team.name;
              return (
                <button
                  type="button"
                  key={team.code}
                  onClick={() => setForm({ ...form, teamName: team.name })}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-all ${
                    selected
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 ring-2 ring-emerald-600/30'
                      : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-950'
                  }`}
                >
                  <IplTeamLogo team={team} size="md" />
                  <span className="text-[11px] font-bold leading-tight">{team.code}</span>
                  <span className="text-[10px] text-slate-500 dark:text-zinc-400 leading-tight line-clamp-1">
                    {team.city}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Max Participants</label>
            <select
              className="input"
              value={form.maxParticipants}
              onChange={(e) => setForm({ ...form, maxParticipants: Number(e.target.value) })}
            >
              {[2, 4, 6, 8, 10].map((n) => (
                <option key={n} value={n}>{n} IPL Teams</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Team Selection Mode</label>
            <select
              className="input"
              value={form.selectionMode}
              onChange={(e) => setForm({ ...form, selectionMode: e.target.value })}
            >
              <option value="auction">Auction Mode (Live Bidding · +₹10L)</option>
              <option value="draft">Draft Mode (Snake Order)</option>
              <option value="free">Free Selection Mode</option>
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Rating Mode</label>
            <select
              className="input"
              value={form.ratingMode}
              onChange={(e) => setForm({ ...form, ratingMode: e.target.value })}
            >
              <option value="career">Career Stats</option>
              <option value="recent">Recent Form</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Pitch Conditions</label>
            <select
              className="input"
              value={form.pitchType}
              onChange={(e) => setForm({ ...form, pitchType: e.target.value })}
            >
              <option value="balanced">Balanced</option>
              <option value="batting">Batting Friendly</option>
              <option value="pace">Pace & Bounce</option>
              <option value="spin">Spin Friendly</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Auction Purse (Cr)</label>
            <input
              type="number"
              className="input"
              min={50}
              max={200}
              value={form.auctionBudget}
              onChange={(e) => setForm({ ...form, auctionBudget: Number(e.target.value) })}
              disabled={form.selectionMode !== 'auction'}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Max Base Price</label>
            <select
              className="input"
              value={form.auctionMaxBasePrice}
              onChange={(e) => setForm({ ...form, auctionMaxBasePrice: Number(e.target.value) })}
              disabled={form.selectionMode !== 'auction'}
            >
              <option value={1}>₹1 Cr</option>
              <option value={2}>₹2 Cr</option>
              <option value={5}>₹5 Cr</option>
              <option value={10}>₹10 Cr</option>
              <option value={12}>₹12 Cr (No Cap)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Opening Bid Timer</label>
            <select
              className="input"
              value={form.auctionOpeningTimerSeconds}
              onChange={(e) => setForm({ ...form, auctionOpeningTimerSeconds: Number(e.target.value) })}
              disabled={form.selectionMode !== 'auction'}
            >
              <option value={5}>5s (then Unsold)</option>
              <option value={10}>10s (then Unsold)</option>
              <option value={15}>15s (then Unsold)</option>
              <option value={20}>20s (then Unsold)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-400 mb-1">Next Bid Timer</label>
            <select
              className="input"
              value={form.auctionTimerSeconds}
              onChange={(e) => setForm({ ...form, auctionTimerSeconds: Number(e.target.value) })}
              disabled={form.selectionMode !== 'auction'}
            >
              <option value={5}>5s (then Sold)</option>
              <option value={10}>10s (then Sold)</option>
            </select>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button type="button" onClick={() => navigate('/')} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Creating Room...' : 'Create Room & Enter Lobby'}
          </button>
        </div>
      </form>
    </div>
  );
}
