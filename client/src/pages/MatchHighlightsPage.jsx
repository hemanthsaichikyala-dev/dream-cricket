import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  FileText,
  ArrowLeft,
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Trophy,
  Award,
  List,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { ErrorBanner, LoadingSpinner } from '../components/UIStates.jsx';
import {
  FinalConfetti,
  FourAnimation,
  MilestoneCounter,
  SixAnimation,
  WicketStumpsAnimation,
} from '../components/HighlightAnimations.jsx';

const BADGE_STYLE = {
  six: 'bg-emerald-600 text-white',
  four: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  wicket: 'bg-red-600 text-white',
  run_out: 'bg-red-500 text-white',
  hat_trick: 'bg-purple-600 text-white',
  fifty: 'bg-amber-500 text-white',
  century: 'bg-amber-600 text-white',
  five_fer: 'bg-red-700 text-white',
  consecutive_boundaries: 'bg-emerald-700 text-white',
  last_over_thriller: 'bg-blue-600 text-white',
  winning_moment: 'bg-emerald-600 text-white',
  super_over: 'bg-purple-700 text-white',
};

const MARKER_COLOR = {
  six: 'bg-emerald-500 ring-emerald-500/25',
  four: 'bg-emerald-400 ring-emerald-400/25',
  consecutive_boundaries: 'bg-emerald-600 ring-emerald-600/25',
  wicket: 'bg-red-500 ring-red-500/25',
  run_out: 'bg-red-500 ring-red-500/25',
  five_fer: 'bg-red-700 ring-red-700/25',
  fifty: 'bg-amber-500 ring-amber-500/25',
  century: 'bg-amber-600 ring-amber-600/30',
  hat_trick: 'bg-purple-600 ring-purple-600/30',
  super_over: 'bg-purple-700 ring-purple-700/30',
  last_over_thriller: 'bg-blue-500 ring-blue-500/25',
  winning_moment: 'bg-emerald-600 ring-emerald-600/30',
};

const CARD_ACCENT = {
  six: 'border-emerald-200 dark:border-emerald-900/70',
  wicket: 'border-red-200 dark:border-red-900/70 bg-red-50/25 dark:bg-red-950/15',
  run_out: 'border-red-200 dark:border-red-900/70 bg-red-50/25 dark:bg-red-950/15',
  hat_trick: 'border-purple-200 dark:border-purple-900/70 bg-purple-50/25 dark:bg-purple-950/15',
  five_fer: 'border-red-300 dark:border-red-900 bg-red-50/25 dark:bg-red-950/15',
  fifty: 'border-amber-200 dark:border-amber-900/70 bg-amber-50/20 dark:bg-amber-950/10',
  century: 'border-amber-300 dark:border-amber-800 bg-amber-50/35 dark:bg-amber-950/20',
  winning_moment: 'border-emerald-400 dark:border-emerald-700 bg-emerald-50/35 dark:bg-emerald-950/20',
};

function AnimatedScoreText({ scoreStr = '', isWinner = false }) {
  const match = String(scoreStr).match(/^(\d+)(.*)$/);
  const runsTarget = match ? Number(match[1]) : null;
  const suffix = match ? match[2] : '';
  const [runs, setRuns] = useState(runsTarget ?? 0);

  useEffect(() => {
    if (runsTarget === null) return;
    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !isWinner) {
      setRuns(runsTarget);
      return;
    }
    const start = performance.now();
    const duration = 700;
    let rafId;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setRuns(Math.round(runsTarget * eased));
      if (p < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [runsTarget, isWinner]);

  if (runsTarget === null) return <span className="font-mono text-base">{scoreStr}</span>;

  return (
    <span
      className={`font-mono text-base tabular-nums ${
        isWinner ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-slate-600 dark:text-zinc-300'
      }`}
    >
      {runs}
      {suffix}
    </span>
  );
}

function renderCommentary(ev) {
  const playerToHighlight = ev.type === 'five_fer' ? ev.bowlerName : ev.batterName;
  if (!playerToHighlight || !['fifty', 'century', 'five_fer', 'hat_trick'].includes(ev.type)) {
    return ev.commentary;
  }
  const idx = ev.commentary.indexOf(playerToHighlight);
  if (idx === -1) return ev.commentary;
  return (
    <>
      {ev.commentary.slice(0, idx)}
      <span className="font-semibold text-amber-700 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-950/60 px-1 rounded">
        {playerToHighlight}
      </span>
      {ev.commentary.slice(idx + playerToHighlight.length)}
    </>
  );
}

export function MatchHighlightsPage() {
  const { matchId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('ALL');

  // Match Presentation Mode state
  const [presentationMode, setPresentationMode] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [revealedCount, setRevealedCount] = useState(0);
  const latestCardRef = useRef(null);

  useEffect(() => {
    api.getMatchHighlights(matchId)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [matchId]);

  const filtered = useMemo(() => {
    if (!data?.events) return [];
    const events = data.events;
    if (filter === 'ALL') return events;
    if (filter === 'WICKETS') {
      return events.filter((e) => ['wicket', 'run_out', 'hat_trick', 'five_fer'].includes(e.type));
    }
    if (filter === 'BOUNDARIES') {
      return events.filter((e) => ['four', 'six', 'consecutive_boundaries'].includes(e.type));
    }
    return events.filter((e) =>
      ['fifty', 'century', 'last_over_thriller', 'super_over', 'winning_moment'].includes(e.type)
    );
  }, [data, filter]);

  // Reset playback cleanly when switching filters while in presentation mode
  useEffect(() => {
    if (presentationMode) {
      setRevealedCount(Math.min(1, filtered.length));
      setIsPlaying(false);
    }
  }, [filter]);

  // Presentation playback timer
  useEffect(() => {
    if (!presentationMode || !isPlaying) return;
    if (revealedCount >= filtered.length) {
      setIsPlaying(false);
      return;
    }
    const intervalMs = Math.round(1600 / speed);
    const timer = setTimeout(() => {
      setRevealedCount((c) => Math.min(c + 1, filtered.length));
    }, intervalMs);
    return () => clearTimeout(timer);
  }, [presentationMode, isPlaying, revealedCount, filtered.length, speed]);

  // Smooth scroll to newly revealed event during presentation mode
  useEffect(() => {
    if (!presentationMode || revealedCount <= 0) return;
    latestCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [presentationMode, revealedCount]);

  if (loading) return <LoadingSpinner label="Loading match highlights..." />;
  if (error || !data) return <ErrorBanner message={error || 'Highlights not available.'} />;

  const { match } = data;
  const visibleEvents = presentationMode ? filtered.slice(0, revealedCount) : filtered;
  const activeEvent = presentationMode && visibleEvents.length > 0 ? visibleEvents[visibleEvents.length - 1] : null;
  const timelineProgress =
    filtered.length > 0 ? Math.min(100, Math.round((visibleEvents.length / filtered.length) * 100)) : 0;

  const teamAWon = match.summary.winnerParticipantId === match.teamA.participantId;
  const teamBWon = match.summary.winnerParticipantId === match.teamB.participantId;
  const isFinalMatch = match.stage === 'final';

  const startPresentation = () => {
    if (filtered.length === 0) return;
    setPresentationMode(true);
    setRevealedCount(1);
    setIsPlaying(true);
  };

  const exitPresentation = () => {
    setPresentationMode(false);
    setIsPlaying(false);
    setRevealedCount(0);
  };

  const skipNext = () => {
    setRevealedCount((c) => Math.min(c + 1, filtered.length));
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to={`/room/${match.roomCode}/fixtures`} className="btn-secondary text-xs">
            <ArrowLeft className="w-3.5 h-3.5" /> Fixtures
          </Link>
          <div className="flex items-center gap-2">
            {!presentationMode ? (
              <button
                onClick={startPresentation}
                disabled={filtered.length === 0}
                className="btn-secondary text-xs border-emerald-600/40 text-emerald-700 dark:text-emerald-300"
              >
                <Play className="w-3.5 h-3.5" /> Play Highlights
              </button>
            ) : (
              <button onClick={exitPresentation} className="btn-secondary text-xs">
                <List className="w-3.5 h-3.5" /> Show All
              </button>
            )}
            <Link to={`/match/${match._id}/scorecard`} className="btn-primary text-xs">
              <FileText className="w-3.5 h-3.5" /> Full Scorecard
            </Link>
          </div>
        </div>

        {/* Scoreboard / Final Result Card */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="card p-5 space-y-2.5 relative overflow-hidden"
        >
          {isFinalMatch && <FinalConfetti />}

          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
              {match.label} · Highlights
            </div>
            {match.summary.winnerName && (
              <motion.span
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2, duration: 0.3 }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900"
              >
                <motion.span
                  animate={{ rotate: [0, -8, 8, -4, 0] }}
                  transition={{ delay: 0.45, duration: 0.55 }}
                  className="inline-flex"
                >
                  <Trophy className="w-3 h-3 text-amber-500" />
                </motion.span>
                {isFinalMatch ? 'Champion' : 'Result'}
              </motion.span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-lg font-bold">
            <span className={teamAWon ? 'text-emerald-700 dark:text-emerald-300' : ''}>
              {match.teamA.teamName}{' '}
              <AnimatedScoreText scoreStr={match.summary.teamAScore} isWinner={teamAWon} />
            </span>
            <span className="text-xs text-slate-400">vs</span>
            <span className={teamBWon ? 'text-emerald-700 dark:text-emerald-300' : ''}>
              {match.teamB.teamName}{' '}
              <AnimatedScoreText scoreStr={match.summary.teamBScore} isWinner={teamBWon} />
            </span>
          </div>

          <motion.p
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.3 }}
            className="text-sm text-emerald-700 dark:text-emerald-400 font-medium"
          >
            {match.summary.winnerName} {match.summary.margin}
          </motion.p>

          {match.summary.playerOfMatch?.name && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.35, duration: 0.3 }}
              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300"
            >
              <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>
                Player of the Match: <strong className="text-slate-900 dark:text-zinc-100">{match.summary.playerOfMatch.name}</strong> ({match.summary.playerOfMatch.reason})
              </span>
            </motion.div>
          )}
        </motion.div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'WICKETS', 'BOUNDARIES', 'KEY MOMENTS'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`relative px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  filter === f
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:border-emerald-500/40'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 font-mono">
            {presentationMode ? `${visibleEvents.length}/${filtered.length}` : `${filtered.length} moments`}
          </span>
        </div>

        {/* Presentation Mode Control Bar */}
        <AnimatePresence>
          {presentationMode && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="sticky top-16 z-20 card px-4 py-3 border-emerald-500/40 shadow-sm flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <div className="text-xs min-w-0">
                  <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {activeEvent
                      ? `Inn ${activeEvent.innings} · Over ${activeEvent.overLabel} · Score ${activeEvent.scoreSnapshot}`
                      : 'Ready to play'}
                  </div>
                  <div className="text-slate-500 truncate">
                    {revealedCount >= filtered.length
                      ? 'Highlights complete'
                      : `Showing ${visibleEvents.length} of ${filtered.length} highlights`}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {revealedCount >= filtered.length ? (
                  <button onClick={startPresentation} className="btn-primary px-2.5 py-1 text-xs">
                    <RotateCcw className="w-3.5 h-3.5" /> Replay
                  </button>
                ) : (
                  <button
                    onClick={() => setIsPlaying((p) => !p)}
                    className="btn-primary px-2.5 py-1 text-xs"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {isPlaying ? 'Pause' : 'Resume'}
                  </button>
                )}

                <button
                  onClick={skipNext}
                  disabled={revealedCount >= filtered.length}
                  className="btn-secondary px-2.5 py-1 text-xs"
                  title="Skip to next highlight"
                >
                  <SkipForward className="w-3.5 h-3.5" /> Next
                </button>

                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-xs font-mono"
                >
                  <option value={0.5}>0.5×</option>
                  <option value={1}>1×</option>
                  <option value={2}>2×</option>
                </select>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Chronological Vertical Timeline */}
        <div className="relative pl-6 ml-2">
          {/* Base timeline track */}
          <div className="absolute left-[7px] top-2 bottom-2 w-[2px] bg-slate-200 dark:bg-zinc-800 rounded-full" />
          {/* Progressively animated timeline line */}
          <motion.div
            className="absolute left-[7px] top-2 w-[2px] bg-emerald-500/70 rounded-full origin-top"
            initial={{ height: 0 }}
            animate={{ height: `calc(${timelineProgress}% - 8px)` }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          />

          <div className="space-y-2.5">
            <AnimatePresence mode="popLayout">
              {visibleEvents.map((ev, i) => {
                const isLatest = presentationMode && i === visibleEvents.length - 1;
                const isWicket = ev.type === 'wicket' || ev.type === 'run_out' || ev.type === 'hat_trick';
                const isSix = ev.type === 'six';
                const isFour = ev.type === 'four';
                const isMilestone = ev.type === 'fifty' || ev.type === 'century' || ev.type === 'five_fer';

                return (
                  <motion.div
                    key={ev._id || `${filter}-${ev.sequence || i}`}
                    ref={isLatest ? latestCardRef : null}
                    layout="position"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{
                      duration: 0.25,
                      delay: presentationMode ? 0 : Math.min(i * 0.03, 0.36),
                      ease: 'easeOut',
                    }}
                    whileHover={{ y: -2, transition: { duration: 0.15 } }}
                    className={`relative card p-3.5 space-y-1.5 transition-shadow hover:shadow-md ${
                      CARD_ACCENT[ev.type] || ''
                    } ${isWicket ? 'anim-wicket-card' : ''}`}
                  >
                    {/* Color-coded timeline marker */}
                    <span
                      className={`absolute -left-[22px] top-4 w-3 h-3 rounded-full ring-4 ${
                        MARKER_COLOR[ev.type] || 'bg-slate-400 ring-slate-400/20'
                      }`}
                    />

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-slate-500">
                          Inn {ev.innings} · {ev.overLabel}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            BADGE_STYLE[ev.type] || 'bg-slate-200 text-slate-700'
                          } ${isSix || isFour ? 'anim-badge-highlight' : ''}`}
                        >
                          {ev.type.replaceAll('_', ' ')}
                        </span>
                        {ev.type === 'fifty' && <MilestoneCounter target={50} suffix=" RUNS" />}
                        {ev.type === 'century' && <MilestoneCounter target={100} suffix=" RUNS" isMajor />}
                        {ev.type === 'five_fer' && <MilestoneCounter target={5} suffix=" WKTS" isMajor />}
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {isSix && <SixAnimation />}
                        {isFour && <FourAnimation />}
                        {isWicket && <WicketStumpsAnimation />}
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            isSix || isFour
                              ? 'text-emerald-700 dark:text-emerald-400 anim-score-pop'
                              : isWicket
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {ev.scoreSnapshot}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-slate-800 dark:text-zinc-100 leading-relaxed">
                      {isMilestone || ev.type === 'hat_trick' ? renderCommentary(ev) : ev.commentary}
                    </p>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
