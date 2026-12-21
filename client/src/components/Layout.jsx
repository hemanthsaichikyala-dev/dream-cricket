import React from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Moon, Sun, Trophy, Database, Users, Calendar, Award, LayoutDashboard, ListOrdered, Shirt } from 'lucide-react';
import { getSession } from '../lib/session.js';
import { useTheme } from '../lib/theme.jsx';

export function Layout({ children }) {
  const { roomCode } = useParams();
  const location = useLocation();
  const session = getSession();
  const { dark, toggleTheme } = useTheme();
  const activeCode = (roomCode || session.roomCode || '').toUpperCase();

  const roomNav = activeCode
    ? [
        { to: `/room/${activeCode}/lobby`, label: 'Lobby', icon: Users },
        { to: `/room/${activeCode}/select`, label: 'Squad', icon: Shirt },
        { to: `/room/${activeCode}/team`, label: 'My Team', icon: Shirt },
        { to: `/room/${activeCode}/dashboard`, label: 'Dashboard', icon: LayoutDashboard },
        { to: `/room/${activeCode}/fixtures`, label: 'Fixtures', icon: Calendar },
        { to: `/room/${activeCode}/points`, label: 'Points', icon: ListOrdered },
        { to: `/room/${activeCode}/playoffs`, label: 'Playoffs', icon: Award },
      ]
    : [];

  return (
    <div className="min-h-screen flex flex-col text-slate-900 dark:text-zinc-100 transition-colors">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 h-15 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link to="/" className="flex items-center gap-2.5 font-bold text-base tracking-tight whitespace-nowrap group">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-sm shadow-emerald-600/25 transition-transform group-hover:scale-105">
                <Trophy className="w-4 h-4" />
              </span>
              <span>Dream Cricket</span>
            </Link>

            <nav className="hidden md:flex items-center gap-1 overflow-x-auto">
              <Link
                to="/players"
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  location.pathname === '/players'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-900'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                Players DB
              </Link>
              {roomNav.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-900'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeCode && (
              <Link
                to={`/room/${activeCode}/lobby`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-emerald-200/80 dark:border-emerald-900 px-2.5 py-1 text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/40"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {activeCode}
              </Link>
            )}
            {session.displayName && (
              <span className="hidden sm:inline text-xs font-medium text-slate-500 dark:text-zinc-400 px-1">
                {session.displayName}
              </span>
            )}
            <button
              onClick={toggleTheme}
              aria-label="Toggle light and dark mode"
              title={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-semibold transition-colors"
            >
              {dark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-600" />}
              <span className="hidden sm:inline">{dark ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>

        {roomNav.length > 0 && (
          <div className="md:hidden border-t border-slate-200/80 dark:border-zinc-800/80 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto">
            {roomNav.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-zinc-400 bg-slate-100/80 dark:bg-zinc-900'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 sm:py-8">{children}</main>

      <footer className="border-t border-slate-200/80 dark:border-zinc-800/80 py-5 px-4 text-center space-y-1 text-xs text-slate-500 dark:text-zinc-500">
        <div>Dream Cricket · Instant multiplayer, no account required · Built-in player database (up to 2026)</div>
        <div className="text-[11px] opacity-80">
          Unofficial fan-made simulator. Not affiliated with, endorsed by, or sponsored by the BCCI, IPL, or any official franchise.
        </div>
      </footer>
    </div>
  );
}
