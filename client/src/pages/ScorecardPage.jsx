import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Sparkles, Award } from 'lucide-react';
import { api } from '../lib/api.js';
import { ErrorBanner, LoadingSpinner } from '../components/UIStates.jsx';

export function ScorecardPage() {
  const { matchId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getMatchScorecard(matchId)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [matchId]);

  if (loading) return <LoadingSpinner label="Loading scorecard..." />;
  if (error || !data) return <ErrorBanner message={error || 'Scorecard not found.'} />;

  const { match, scorecard } = data;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={`/room/${match.roomCode}/fixtures`} className="btn-secondary text-xs">
          <ArrowLeft className="w-3.5 h-3.5" /> Fixtures
        </Link>
        <Link to={`/match/${match._id}/highlights`} className="btn-primary text-xs">
          <Sparkles className="w-3.5 h-3.5" /> Match Highlights
        </Link>
      </div>

      <div className="card p-6 space-y-3">
        <div className="text-xs uppercase tracking-wide text-slate-500">{match.label} · {match.venue}</div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-lg bg-slate-50 dark:bg-zinc-950 p-4 border border-slate-200 dark:border-zinc-800">
            <div className="text-sm font-medium text-slate-500">{match.teamA.teamName}</div>
            <div className="text-2xl font-bold font-mono">{match.summary.teamAScore}</div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-zinc-950 p-4 border border-slate-200 dark:border-zinc-800">
            <div className="text-sm font-medium text-slate-500">{match.teamB.teamName}</div>
            <div className="text-2xl font-bold font-mono">{match.summary.teamBScore}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">{scorecard.resultText}</span>
          {scorecard.playerOfMatch?.name && (
            <span className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
              <Award className="w-3.5 h-3.5" />
              POTM: <strong>{scorecard.playerOfMatch.name}</strong> ({scorecard.playerOfMatch.reason})
            </span>
          )}
        </div>
      </div>

      {scorecard.innings.map((inn) => (
        <div key={inn.inningsNumber} className="card overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
            <h2 className="font-bold text-sm">
              Innings {inn.inningsNumber}: {inn.battingTeamName}
            </h2>
            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
              {inn.runs}/{inn.wickets} ({inn.overs} ov · RR {inn.runRate})
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-500 border-b border-slate-100 dark:border-zinc-800">
                <tr>
                  <th className="text-left px-4 py-2.5">Batter</th>
                  <th className="text-left px-4 py-2.5">Dismissal</th>
                  <th className="text-right px-3 py-2.5">R</th>
                  <th className="text-right px-3 py-2.5">B</th>
                  <th className="text-right px-3 py-2.5">4s</th>
                  <th className="text-right px-3 py-2.5">6s</th>
                  <th className="text-right px-4 py-2.5">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {inn.batting.map((b) => (
                  <tr key={b.playerId}>
                    <td className="px-4 py-2 font-semibold">{b.name}</td>
                    <td className="px-4 py-2 text-slate-500">{b.dismissal}</td>
                    <td className="px-3 py-2 text-right font-bold">{b.runs}</td>
                    <td className="px-3 py-2 text-right">{b.balls}</td>
                    <td className="px-3 py-2 text-right">{b.fours}</td>
                    <td className="px-3 py-2 text-right">{b.sixes}</td>
                    <td className="px-4 py-2 text-right font-mono">{b.strikeRate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2 text-xs text-slate-500 border-t border-slate-100 dark:border-zinc-800">
            Extras: {inn.extras?.total || 0} (w {inn.extras?.wides || 0}, nb {inn.extras?.noBalls || 0})
          </div>

          <div className="overflow-x-auto border-t border-slate-200 dark:border-zinc-800">
            <table className="w-full text-xs">
              <thead className="bg-slate-50/70 dark:bg-zinc-950/60 text-slate-500 border-b border-slate-100 dark:border-zinc-800">
                <tr>
                  <th className="text-left px-4 py-2.5">Bowler</th>
                  <th className="text-right px-3 py-2.5">O</th>
                  <th className="text-right px-3 py-2.5">M</th>
                  <th className="text-right px-3 py-2.5">R</th>
                  <th className="text-right px-3 py-2.5">W</th>
                  <th className="text-right px-3 py-2.5">Dots</th>
                  <th className="text-right px-4 py-2.5">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {inn.bowling.map((bw) => (
                  <tr key={bw.playerId}>
                    <td className="px-4 py-2 font-semibold">{bw.name}</td>
                    <td className="px-3 py-2 text-right font-mono">{bw.overs}</td>
                    <td className="px-3 py-2 text-right">{bw.maidens}</td>
                    <td className="px-3 py-2 text-right">{bw.runs}</td>
                    <td className="px-3 py-2 text-right font-bold text-emerald-600">{bw.wickets}</td>
                    <td className="px-3 py-2 text-right">{bw.dots}</td>
                    <td className="px-4 py-2 text-right font-mono">{bw.economy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

