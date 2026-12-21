import React, { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api.js';
import { PlayerCard } from '../components/PlayerCard.jsx';
import { ErrorBanner, LoadingSpinner } from '../components/UIStates.jsx';

export function PlayerDatabasePage() {
  const [players, setPlayers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, teams: [], seasons: ['ALL'] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState('');
  const [role, setRole] = useState('ALL');
  const [team, setTeam] = useState('ALL');
  const [season, setSeason] = useState('ALL');
  const [ratingMode, setRatingMode] = useState('career');
  const [showConfig, setShowConfig] = useState(false);
  const [batSrWeight, setBatSrWeight] = useState(0.30);
  const [batAvgWeight, setBatAvgWeight] = useState(0.28);

  const loadPlayers = async () => {
    setLoading(true);
    try {
      const res = await api.getPlayers({ search, role, team, season, ratingMode });
      setPlayers(res.players);
      setMeta(res.meta);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlayers();
  }, [role, team, season, ratingMode]);

  const handleRecalculate = async () => {
    setError('');
    setNotice('');
    try {
      const cfg = {
        batting: {
          avgWeight: Number(batAvgWeight),
          srWeight: Number(batSrWeight),
          boundaryWeight: 0.18,
          consistencyWeight: 0.14,
          volumeWeight: 0.10,
        },
      };
      const res = await api.recalculateRatings(cfg);
      setNotice(`Recalculated ratings for ${res.updated} players using your custom formula weights.`);
      loadPlayers();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">IPL Player Database</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Built-in roster of IPL players up to 2026 ({meta.total} shown) · Career &amp; Recent Form ratings.
          </p>
        </div>

        <button onClick={() => setShowConfig((s) => !s)} className="btn-secondary">
          <SlidersHorizontal className="w-4 h-4" />
          Rating Formula
        </button>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200">
        <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
        <span>
          <strong>Official Built-in Pool (up to 2026):</strong> All tournaments use this shared built-in IPL player database so every room competes on the same fair player pool. Custom player uploads are disabled.
        </span>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-sm text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {showConfig && (
        <div className="card p-4 space-y-3">
          <h3 className="font-semibold text-sm">Configurable Batting Rating Weights</h3>
          <div className="grid sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Average Weight ({batAvgWeight})</label>
              <input
                type="range"
                min="0.1"
                max="0.5"
                step="0.02"
                value={batAvgWeight}
                onChange={(e) => setBatAvgWeight(e.target.value)}
                className="w-full accent-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Strike Rate Weight ({batSrWeight})</label>
              <input
                type="range"
                min="0.1"
                max="0.5"
                step="0.02"
                value={batSrWeight}
                onChange={(e) => setBatSrWeight(e.target.value)}
                className="w-full accent-emerald-600"
              />
            </div>
            <button onClick={handleRecalculate} className="btn-primary">
              Apply & Recalculate Ratings
            </button>
          </div>
        </div>
      )}

      <div className="card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search player name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadPlayers()}
          />
        </div>
        <select className="input w-auto" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="ALL">All Roles</option>
          <option value="BAT">BAT</option>
          <option value="WK">WK</option>
          <option value="AR">AR</option>
          <option value="BOWL">BOWL</option>
        </select>
        <select className="input w-auto" value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="ALL">All Teams</option>
          {meta.teams.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <select className="input w-auto" value={season} onChange={(e) => setSeason(e.target.value)}>
          {meta.seasons.map((s) => (
            <option key={s} value={s}>{s === 'ALL' ? 'All Seasons' : s}</option>
          ))}
        </select>
        <select className="input w-auto" value={ratingMode} onChange={(e) => setRatingMode(e.target.value)}>
          <option value="career">Career Ratings</option>
          <option value="recent">Recent Form Ratings</option>
        </select>
        <button onClick={loadPlayers} className="btn-secondary">Filter</button>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading players..." />
      ) : (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {players.map((p) => (
            <PlayerCard
              key={p.playerId}
              player={p}
              ratingMode={ratingMode}
              badge={p.season || 'IPL'}
            />
          ))}
        </div>
      )}
    </div>
  );
}
