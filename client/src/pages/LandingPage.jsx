import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, PlusCircle, Users, Zap, ShieldCheck, BarChart3, Trophy } from 'lucide-react';
import { getSession, setSession } from '../lib/session.js';
import { IPL_TEAMS } from '../lib/iplTeams.js';
import { IplTeamLogo } from '../components/IplTeamLogo.jsx';

export function LandingPage() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(getSession().displayName || '');
  const [error, setError] = useState('');

  const go = (path) => {
    const trimmed = displayName.trim();
    if (!trimmed) {
      setError('Enter a display name to get started right away.');
      return;
    }
    setError('');
    setSession({ displayName: trimmed });
    navigate(path, { state: { displayName: trimmed } });
  };

  return (
    <div className="max-w-5xl mx-auto py-6 sm:py-12 space-y-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="text-center space-y-6"
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 dark:border-emerald-900 bg-emerald-50/90 dark:bg-emerald-950/50 px-3.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shadow-sm">
          <Zap className="w-3.5 h-3.5" />
          Instant multiplayer · No login or account required
        </div>

        <div className="space-y-3">
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Dream <span className="text-emerald-600 dark:text-emerald-400">Cricket</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-zinc-400 max-w-2xl mx-auto leading-relaxed">
            Pick your IPL franchise, run a real-time auction with friends, chat with animated stickers, simulate
            ball-by-ball T20 matches, and crown the tournament champion.
          </p>
        </div>

        {/* Team Crest Strip */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 pt-1">
          {IPL_TEAMS.map((t) => (
            <div key={t.code} className="transition-transform hover:scale-110" title={t.name}>
              <IplTeamLogo team={t} size="sm" />
            </div>
          ))}
        </div>

        <div className="card p-5 sm:p-6 max-w-md mx-auto text-left space-y-4 shadow-lg shadow-slate-900/5 dark:shadow-black/30">
          <div>
            <label htmlFor="displayName" className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-1.5">
              Your Display Name
            </label>
            <input
              id="displayName"
              className="input py-2.5"
              placeholder="e.g. Rohan, Priya, KohliFan99"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && go('/create')}
              maxLength={24}
            />
            {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button onClick={() => go('/create')} className="btn-primary py-2.5">
              <PlusCircle className="w-4 h-4" />
              Create Tournament
            </button>
            <button onClick={() => go('/join')} className="btn-secondary py-2.5">
              <Users className="w-4 h-4" />
              Join Tournament
            </button>
          </div>
        </div>

        <div className="pt-1">
          <Link to="/players" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
            Browse Built-in IPL Player Database (up to 2026)
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </motion.div>

      <div className="grid sm:grid-cols-3 gap-4">
        {[
          {
            icon: ShieldCheck,
            title: 'Live Auction, Draft & Free',
            desc: '+₹10L bids, custom opening & bid timers, pause/resume anytime, chat with GIPHY stickers, and strict XI validation.',
          },
          {
            icon: BarChart3,
            title: 'Ball-by-Ball T20 Engine',
            desc: 'Matches factor in player ratings, matchups, powerplay/death overs, pitch type, required run rate, and super overs.',
          },
          {
            icon: Trophy,
            title: 'Full IPL Tournament',
            desc: 'Round-robin fixtures, automatic Net Run Rate points table, Q1, Eliminator, Q2, Final, highlights & full scorecards.',
          },
        ].map((f) => (
          <div key={f.title} className="card p-5 space-y-2.5 hover:border-emerald-500/40 transition-colors">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <f.icon className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm">{f.title}</h3>
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">{f.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
