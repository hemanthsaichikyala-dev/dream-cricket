import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, FileText, Sparkles, Home } from 'lucide-react';
import { useRoom } from '../hooks/useRoom.js';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/UIStates.jsx';

export function ChampionPage() {
  const { roomCode } = useParams();
  const { state, loading, error } = useRoom(roomCode);

  if (loading) return <LoadingSpinner label="Loading champion..." />;
  if (!state) return <ErrorBanner message={error || 'Room not found.'} />;

  const { tournament, matches } = state;
  const finalMatch = matches.find((m) => m.stage === 'final' && m.status === 'completed');

  if (!tournament.championTeamName) {
    return (
      <EmptyState
        title="Champion not decided yet"
        description="Finish the league and simulate the Grand Final to crown your tournament champion."
        action={<Link to={`/room/${tournament.roomCode}/playoffs`} className="btn-primary">Go to Playoffs</Link>}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="max-w-2xl mx-auto py-8 text-center space-y-6"
    >
      <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-emerald-600 text-white mx-auto shadow-md">
        <Trophy className="w-10 h-10" />
      </div>

      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-widest text-emerald-600">{tournament.name} Champion</div>
        <h1 className="text-4xl font-bold tracking-tight">{tournament.championTeamName}</h1>
        {finalMatch && (
          <p className="text-sm text-slate-600 dark:text-zinc-400">
            Final Result: {finalMatch.teamA.teamName} ({finalMatch.summary.teamAScore}) vs {finalMatch.teamB.teamName} ({finalMatch.summary.teamBScore})
            <br />
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              {finalMatch.summary.winnerName} {finalMatch.summary.margin}
            </span>
          </p>
        )}
      </div>

      {finalMatch?.summary?.playerOfMatch?.name && (
        <div className="card p-4 max-w-sm mx-auto">
          <div className="text-xs uppercase text-slate-500">Player of the Final</div>
          <div className="text-lg font-bold mt-1">{finalMatch.summary.playerOfMatch.name}</div>
          <div className="text-xs text-slate-500">{finalMatch.summary.playerOfMatch.reason}</div>
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-3 pt-2">
        {finalMatch && (
          <>
            <Link to={`/match/${finalMatch._id}/highlights`} className="btn-secondary">
              <Sparkles className="w-4 h-4" /> Final Highlights
            </Link>
            <Link to={`/match/${finalMatch._id}/scorecard`} className="btn-secondary">
              <FileText className="w-4 h-4" /> Final Scorecard
            </Link>
          </>
        )}
        <Link to={`/room/${tournament.roomCode}/points`} className="btn-secondary">Points Table</Link>
        <Link to="/" className="btn-primary">
          <Home className="w-4 h-4" /> New Tournament
        </Link>
      </div>
    </motion.div>
  );
}

