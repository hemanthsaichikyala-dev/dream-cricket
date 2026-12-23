import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Gavel,
  ArrowRight,
  Sparkles,
  Search,
  Users,
  Timer,
  Send,
  MessageSquare,
  Smile,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  SlidersHorizontal,
  Moon,
  Sun,
  ArrowLeftRight,
  ListOrdered,
  Trash2,
} from 'lucide-react';
import { useRoom } from '../hooks/useRoom.js';
import { useTheme } from '../lib/theme.jsx';
import { api } from '../lib/api.js';
import { clearRoomSession } from '../lib/session.js';
import { getSocket } from '../lib/socket.js';
import { formatPrice, getBidIncrement, getBidIncrementLabel } from '../lib/iplTeams.js';
import { IplTeamLogo } from '../components/IplTeamLogo.jsx';
import { PlayerCard } from '../components/PlayerCard.jsx';
import { AuctionSpotlightCard } from '../components/AuctionSpotlightCard.jsx';
import { TeamCompositionBar } from '../components/TeamCompositionBar.jsx';
import { GiphyStickerPicker, CRICKET_STICKERS } from '../components/GiphyStickerPicker.jsx';
import { TradeDeskPanel } from '../components/TradeDeskPanel.jsx';
import { ErrorBanner, LoadingSpinner, EmptyState } from '../components/UIStates.jsx';

const QUICK_EMOJIS = ['🔥', '🏏', '😂', '👏', '😱', '💰', '⚡', '👑'];

export function AuctionDraftPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const { dark, toggleTheme } = useTheme();
  const { state, loading, error, setError, disbandedMessage, me, myTeam, isHost, session } = useRoom(roomCode);
  const [players, setPlayers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDisband, setConfirmDisband] = useState(false);

  // Live countdown timer state
  const [timeLeftMs, setTimeLeftMs] = useState(0);

  // Real-time chat state
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [showStickers, setShowStickers] = useState(false);
  const chatScrollRef = useRef(null);

  // Team inspector modal/accordion state (know your team & all rival teams + purse)
  const [expandedTeamId, setExpandedTeamId] = useState(null);
  const [rightTab, setRightTab] = useState('chat'); // 'chat' | 'teams' | 'log'

  // Live bid flash & SOLD/UNSOLD stamp overlay state
  const [bidPulseKey, setBidPulseKey] = useState(0);
  const [lotClosedBanner, setLotClosedBanner] = useState(null);
  const lastBidKeyRef = useRef('');

  useEffect(() => {
    api.getPlayers({ ratingMode: state?.tournament?.ratingMode || 'career' })
      .then((res) => setPlayers(res.players))
      .catch(() => {});
  }, [state?.tournament?.ratingMode]);

  // Seed chat history from room state on initial load / reconnect
  useEffect(() => {
    if (state?.auction?.chatMessages) {
      setChatMessages(state.auction.chatMessages);
    }
  }, [state?.auction?.roomCode]);

  // Listen to live chat messages & SOLD/UNSOLD lot close events
  useEffect(() => {
    const socket = getSocket();
    const onChat = (msg) => {
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev.slice(-79), msg];
      });
    };
    let bannerTimer;
    const onLotClosed = (ev) => {
      setLotClosedBanner(ev);
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => setLotClosedBanner(null), 2300);
    };
    socket.on('auction:chat:message', onChat);
    socket.on('auction:lotClosed', onLotClosed);
    return () => {
      clearTimeout(bannerTimer);
      socket.off('auction:chat:message', onChat);
      socket.off('auction:lotClosed', onLotClosed);
    };
  }, []);

  // Clear any previous SOLD/UNSOLD stamp the instant a new bid lands
  useEffect(() => {
    if (state?.auction?.highestBidderId && lotClosedBanner) {
      setLotClosedBanner(null);
    }
  }, [state?.auction?.highestBidderId, state?.auction?.currentPlayerId, lotClosedBanner]);

  // Trigger clean bid animation whenever a new bid lands
  useEffect(() => {
    const a = state?.auction;
    if (!a?.highestBidderId) return;
    const key = `${a.currentPlayerId}-${a.highestBidderId}-${a.currentBid}`;
    if (lastBidKeyRef.current && lastBidKeyRef.current !== key) {
      setBidPulseKey((k) => k + 1);
    }
    lastBidKeyRef.current = key;
  }, [state?.auction?.currentPlayerId, state?.auction?.highestBidderId, state?.auction?.currentBid]);

  // Scroll ONLY inside the chat container (never jumps the whole page/screen)
  useEffect(() => {
    if (rightTab === 'chat' && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, rightTab]);

  // Smooth countdown timer synced to backend auction.timerEndsAt (freezes when paused)
  useEffect(() => {
    if (state?.auction?.status === 'paused') {
      setTimeLeftMs(Math.max(0, Number(state.auction.remainingTimeMs) || 0));
      return;
    }
    const endsAt = state?.auction?.timerEndsAt ? new Date(state.auction.timerEndsAt).getTime() : 0;
    if (!endsAt) {
      setTimeLeftMs(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, endsAt - Date.now());
      setTimeLeftMs(rem);
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [state?.auction?.timerEndsAt, state?.auction?.status, state?.auction?.remainingTimeMs]);

  if (loading) return <LoadingSpinner label="Entering auction/draft room..." />;
  if (disbandedMessage) {
    return (
      <EmptyState
        title="Room Disbanded"
        description={disbandedMessage}
        action={<Link to="/" className="btn-primary">Back to Home</Link>}
      />
    );
  }
  if (!state) return <ErrorBanner message={error || 'Room not found.'} />;

  const handleDisband = async () => {
    setBusy(true);
    setError('');
    try {
      await api.disbandRoom(state.tournament.roomCode, session.participantId);
      clearRoomSession();
      navigate('/');
    } catch (err) {
      setError(err.message);
      setConfirmDisband(false);
    } finally {
      setBusy(false);
    }
  };

  const { tournament, participants, teams, auction } = state;
  const takenIds = new Set(teams.flatMap((t) => t.players.map((p) => p.playerId)));
  const timerSeconds = tournament.auctionTimerSeconds === 5 ? 5 : 10;
  const openingTimerSeconds = [5, 10, 15, 20].includes(tournament.auctionOpeningTimerSeconds)
    ? tournament.auctionOpeningTimerSeconds
    : 10;
  const maxBasePrice = Math.max(0.5, Number(tournament.auctionMaxBasePrice) || 2);

  const handleAutoFill = async () => {
    setBusy(true);
    setError('');
    try {
      await api.autoFillTeams(tournament.roomCode, session.participantId);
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

  const sendChat = (kind, content, stickerId = null) => {
    const trimmed = String(content || '').trim();
    if (!trimmed) return;
    getSocket().emit('auction:chat', {
      roomCode: tournament.roomCode,
      participantId: session.participantId,
      kind,
      content: trimmed,
      stickerId,
    });
    if (kind === 'text') setChatInput('');
  };

  const changeTimerSetting = async (patch) => {
    try {
      await api.updateSettings(tournament.roomCode, {
        participantId: session.participantId,
        ...patch,
      });
    } catch (err) {
      setError(err.message);
    }
  };

  // ==================== AUCTION MODE ====================
  if (tournament.selectionMode === 'auction') {
    const currentPlayer = auction?.currentPlayer;
    // Tiered increment (+10L below 3Cr, +20L from 3-5Cr, +25L at 5Cr+); backend calculates actual next bid
    const inc = getBidIncrement(auction?.currentBid || 0);
    const incLabel = getBidIncrementLabel(auction?.currentBid || 0);
    const minBid = auction?.highestBidderId
      ? Number((auction.currentBid + inc).toFixed(2))
      : Number((auction?.currentBid || 2).toFixed(2));
    const timeLeftSec = Math.ceil(timeLeftMs / 1000);
    const activeMaxSeconds = auction?.highestBidderId ? timerSeconds : openingTimerSeconds;
    const timerPct = activeMaxSeconds > 0 ? Math.min(100, (timeLeftMs / (activeMaxSeconds * 1000)) * 100) : 0;
    const isLeading = auction?.highestBidderId === session.participantId;
    const highestParticipant = participants.find((p) => p.participantId === auction?.highestBidderId);

    // Zero-latency bidding: no client-side lock; backend serializes and calculates the exact next bid
    const placeBid = () => {
      setError('');
      api.auctionBid(tournament.roomCode, session.participantId).catch((err) => {
        setError(err.message);
      });
    };

    const sellLot = async () => {
      setBusy(true);
      setError('');
      try {
        await api.auctionSell(tournament.roomCode, session.participantId);
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
    };

    const isPaused = auction?.status === 'paused';

    const togglePause = async () => {
      setBusy(true);
      setError('');
      try {
        if (isPaused) {
          await api.auctionResume(tournament.roomCode, session.participantId);
        } else {
          await api.auctionPause(tournament.roomCode, session.participantId);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="space-y-4">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {me && <IplTeamLogo team={me.teamName} size="md" />}
            <div>
              <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
                <Gavel className="w-5 h-5 text-emerald-600" />
                Live IPL Auction
                {isPaused && (
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                    Paused
                  </span>
                )}
              </h1>
              <p className="text-xs text-slate-500">
                Room <span className="font-mono font-semibold">{tournament.roomCode}</span> · Inc{' '}
                <strong className="text-emerald-600">+10L / +20L / +25L</strong> · Open{' '}
                <strong>{openingTimerSeconds}s</strong> · Bid{' '}
                <strong>{timerSeconds}s</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={toggleTheme}
              aria-label="Toggle light and dark mode"
              className="btn-secondary text-xs px-3 py-2"
              title={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {dark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-600" />}
              <span>{dark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
            {isHost && auction?.currentPlayer && (
              <button
                onClick={togglePause}
                disabled={busy}
                className={
                  isPaused
                    ? 'btn-primary text-xs'
                    : 'inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-800 dark:text-amber-200 font-semibold px-3.5 py-2 text-xs transition-colors'
                }
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                {isPaused ? 'Resume Auction' : 'Pause Auction'}
              </button>
            )}
            <Link to={`/room/${tournament.roomCode}/team`} className="btn-secondary text-xs">
              My Team
            </Link>
            {isHost && (
              <>
                <button onClick={handleStartLeague} disabled={busy} className="btn-primary text-xs">
                  Start League <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setConfirmDisband(true)}
                  disabled={busy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-700 dark:text-red-300 font-semibold px-3 py-2 text-xs transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Disband
                </button>
              </>
            )}
          </div>
        </div>

        {/* Easy Host Live Controls Strip */}
        {isHost && (
          <div className="card px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 dark:bg-zinc-900/70">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-zinc-300">
              <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600" />
              Host Live Controls
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Start bidding time:</span>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-0.5">
                  {[5, 10, 15, 20].map((s) => (
                    <button
                      key={s}
                      onClick={() => changeTimerSetting({ auctionOpeningTimerSeconds: s })}
                      className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                        openingTimerSeconds === s
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {s}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Each bid time:</span>
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-0.5">
                  {[5, 10].map((s) => (
                    <button
                      key={s}
                      onClick={() => changeTimerSetting({ auctionTimerSeconds: s })}
                      className={`px-2 py-0.5 rounded font-semibold transition-colors ${
                        timerSeconds === s
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {s}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Max base:</span>
                <select
                  aria-label="Max Base Price"
                  value={maxBasePrice}
                  onChange={(e) => changeTimerSetting({ auctionMaxBasePrice: Number(e.target.value) })}
                  className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1 text-xs font-semibold"
                >
                  <option value={1}>₹1 Cr</option>
                  <option value={2}>₹2 Cr</option>
                  <option value={5}>₹5 Cr</option>
                  <option value={10}>₹10 Cr</option>
                  <option value={12}>₹12 Cr</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Paused Banner for All Bidders */}
        {isPaused && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 flex items-center justify-between gap-3 text-sm text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2 font-medium">
              <Pause className="w-4 h-4 shrink-0" />
              <span>
                Auction is paused by the host. Bidding will resume with{' '}
                <strong className="font-mono">{timeLeftSec}s</strong> left on the clock.
              </span>
            </div>
            {isHost && (
              <button onClick={togglePause} disabled={busy} className="btn-primary px-3 py-1 text-xs shrink-0">
                <Play className="w-3.5 h-3.5" /> Resume
              </button>
            )}
          </div>
        )}

        <ErrorBanner message={error} onDismiss={() => setError('')} />
        <TeamCompositionBar players={myTeam?.players || []} budget={me?.remainingBudget} maxPlayers={24} maxOverseas={8} />

        {/* Main Broadcast Auction Arena */}
        <div className="grid lg:grid-cols-12 gap-4 items-start">
          {/* LEFT: Current Lot + Bidding Stage */}
          <div className="lg:col-span-7 space-y-4">
            <div
              className={`card p-4 sm:p-5 space-y-4 relative overflow-hidden transition-colors ${
                !isPaused && auction.timerEndsAt && timeLeftSec <= 2 && currentPlayer
                  ? 'anim-timer-urgent border-red-500/80'
                  : 'border-slate-200/90 dark:border-zinc-800'
              }`}
            >
              {/* SOLD! / UNSOLD Lively Gavel Stamp Overlay (pointer-events-none so it never blocks clicking!) */}
              {lotClosedBanner && !auction.highestBidderId && (
                <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/92 dark:bg-zinc-950/92 backdrop-blur-md p-6 text-center gap-3 overflow-hidden">
                  {lotClosedBanner.status === 'sold' && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
                      {[
                        { tx: '-88px', ty: '-58px', c: 'bg-emerald-500' },
                        { tx: '86px', ty: '-52px', c: 'bg-amber-400' },
                        { tx: '-110px', ty: '18px', c: 'bg-emerald-400' },
                        { tx: '108px', ty: '24px', c: 'bg-sky-400' },
                        { tx: '-56px', ty: '68px', c: 'bg-amber-500' },
                        { tx: '62px', ty: '64px', c: 'bg-emerald-500' },
                        { tx: '0px', ty: '-82px', c: 'bg-amber-400' },
                        { tx: '-34px', ty: '-72px', c: 'bg-sky-400' },
                      ].map((sp, i) => (
                        <span
                          key={i}
                          className={`absolute w-2.5 h-2.5 rounded-sm anim-sold-burst ${sp.c}`}
                          style={{ '--tx': sp.tx, '--ty': sp.ty, animationDelay: `${i * 30}ms` }}
                        />
                      ))}
                    </div>
                  )}
                  <div
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg anim-gavel-swing ${
                      lotClosedBanner.status === 'sold'
                        ? 'bg-emerald-600 text-white shadow-emerald-600/30'
                        : 'bg-red-500/15 text-red-600 border border-red-400/40'
                    }`}
                  >
                    <Gavel className="w-6 h-6" />
                  </div>
                  <div
                    key={`${lotClosedBanner.playerId}-${lotClosedBanner.status}`}
                    className={`anim-gavel-stamp px-6 py-1.5 rounded-xl border-4 font-black text-3xl sm:text-4xl tracking-widest uppercase shadow-md ${
                      lotClosedBanner.status === 'sold'
                        ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/70'
                        : 'border-red-500 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/70'
                    }`}
                  >
                    {lotClosedBanner.status === 'sold' ? 'SOLD!' : 'UNSOLD'}
                  </div>
                  <div className="text-xl font-extrabold">{lotClosedBanner.playerName}</div>
                  {lotClosedBanner.status === 'sold' && (
                    <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-sm font-bold text-emerald-800 dark:text-emerald-200">
                      {lotClosedBanner.winnerTeamName && (
                        <IplTeamLogo team={lotClosedBanner.winnerTeamName} size="sm" />
                      )}
                      <span>
                        {lotClosedBanner.winnerTeamName || lotClosedBanner.winnerName} ·{' '}
                        <span className="font-mono text-emerald-600 dark:text-emerald-400">
                          {formatPrice(lotClosedBanner.amount)}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              )}

              {currentPlayer ? (
                <>
                  {/* Broadcast Stage Header Strip */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-900 font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      <span className={`h-2 w-2 rounded-full ${isPaused ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'}`} />
                      {isPaused ? 'Paused' : 'Live'} · Lot #{(auction?.currentIndex || 0) + 1}/{auction?.playerPoolIds?.length || 0}
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800/80 text-slate-600 dark:text-zinc-300 font-medium">
                      Base <strong className="font-mono">{formatPrice(Math.min(currentPlayer.basePrice || 2, maxBasePrice))}</strong>
                    </span>
                  </div>

                  {/* Live Countdown Progress Bar (Opening Unsold Timer OR Post-Bid Auto-Sold Timer) */}
                  {(auction.timerEndsAt || isPaused) && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-zinc-300">
                          <Timer className={`w-3.5 h-3.5 ${!isPaused && timeLeftSec <= 2 ? 'text-red-500 animate-bounce' : ''}`} />
                          {isPaused
                            ? 'Timer paused'
                            : auction.highestBidderId
                            ? 'Going once, going twice… Auto-sold in'
                            : 'Unsold if no opening bid in'}
                        </span>
                        <span
                          className={`font-mono text-sm font-black px-2 py-0.5 rounded-md ${
                            isPaused
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                              : timeLeftSec <= 2
                              ? 'bg-red-500 text-white animate-pulse'
                              : timeLeftSec <= 4
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                              : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {timeLeftSec}s
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-200/80 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-100 rounded-full ${
                            isPaused
                              ? 'bg-amber-400'
                              : timeLeftSec <= 2
                              ? 'bg-gradient-to-r from-red-600 to-rose-500'
                              : timeLeftSec <= 4
                              ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                              : 'bg-gradient-to-r from-emerald-600 to-teal-400'
                          }`}
                          style={{ width: `${timerPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Spotlight Broadcast Player Card */}
                  <AuctionSpotlightCard player={currentPlayer} ratingMode={tournament.ratingMode} />

                  {/* Bid Action Panel (NO key on parent so the Bid button never remounts during rapid clicks!) */}
                  <div className="relative rounded-2xl bg-gradient-to-r from-slate-50 to-emerald-50/40 dark:from-zinc-950 dark:to-emerald-950/25 border border-slate-200 dark:border-zinc-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {bidPulseKey > 0 && auction.highestBidderId && (
                      <div
                        key={`flash-${bidPulseKey}`}
                        className="absolute inset-0 rounded-2xl pointer-events-none anim-bid-flash border border-emerald-500/0"
                      />
                    )}
                    {bidPulseKey > 0 && auction.highestBidderId && (
                      <span
                        key={`pill-${bidPulseKey}`}
                        className="absolute -top-2.5 left-4 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold shadow-sm anim-plus-10l pointer-events-none"
                      >
                        {incLabel} BID
                      </span>
                    )}
                    <div className="flex items-center gap-3 min-w-0">
                      {highestParticipant && (
                        <div className="p-1 rounded-xl bg-white dark:bg-zinc-900 border border-emerald-200 dark:border-emerald-900 shadow-sm shrink-0">
                          <IplTeamLogo team={highestParticipant.teamName} size="lg" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Current Bid
                          </span>
                          {auction.highestBidderId && (
                            <span
                              className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full ${
                                isLeading
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}
                            >
                              {isLeading ? "You're Leading" : 'Outbid!'}
                            </span>
                          )}
                        </div>
                        <div
                          key={`price-${bidPulseKey}`}
                          className={`text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400 font-mono leading-tight ${
                            bidPulseKey > 0 && auction.highestBidderId ? 'anim-score-pop' : ''
                          }`}
                        >
                          {formatPrice(auction.currentBid)}
                        </div>
                        <div className="text-xs text-slate-500">
                          {highestParticipant
                            ? `${highestParticipant.teamName} (${auction.highestBidderName})${isLeading ? ' · You!' : ''}`
                            : 'Waiting for opening bid'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                      <button
                        onClick={placeBid}
                        disabled={isPaused || isLeading}
                        className="btn-primary py-3 sm:py-2.5 px-5 text-sm font-bold w-full sm:w-auto active:scale-95 transition-transform"
                      >
                        {isPaused
                          ? 'Paused'
                          : isLeading
                          ? "You're Highest Bidder"
                          : auction.highestBidderId
                          ? `Bid ${incLabel} (${formatPrice(minBid)})`
                          : `Open (${formatPrice(minBid)})`}
                      </button>
                    </div>
                  </div>

                  {/* Bid History */}
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Recent Bids
                    </h3>
                    <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                      {(auction.bidHistory || []).length === 0 ? (
                        <p className="text-xs text-slate-400">No bids on this lot yet.</p>
                      ) : (
                        auction.bidHistory.slice(0, 6).map((b, i) => {
                          const pInfo = participants.find((x) => x.participantId === b.participantId);
                          return (
                            <div
                              key={i}
                              className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-zinc-800 last:border-0"
                            >
                              <div className="flex items-center gap-2">
                                {pInfo && <IplTeamLogo team={pInfo.teamName} size="xs" />}
                                <span className="font-medium">{pInfo?.teamName || b.displayName}</span>
                              </div>
                              <span className="font-mono font-semibold text-emerald-600">{formatPrice(b.amount)}</span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-12 space-y-2">
                  <h2 className="font-semibold text-lg">Auction Pool Complete</h2>
                  <p className="text-sm text-slate-500">All players have been processed. The host can start the league!</p>
                </div>
              )}
            </div>

            {/* All Teams & Purse Strip (Always visible underneath the stage!) */}
            <div className="card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-600" />
                  All Teams, Squads &amp; Remaining Purse
                </h2>
                <span className="text-[11px] text-slate-400">Click a team to view bought players</span>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                {participants.map((p) => {
                  const t = teams.find((x) => x.participantId === p.participantId);
                  const count = t?.players?.length || 0;
                  const ovCount = t?.players?.filter((pl) => pl.isOverseas).length || 0;
                  const isExpanded = expandedTeamId === p.participantId;
                  const isMe = p.participantId === session.participantId;
                  const pursePct = Math.max(
                    0,
                    Math.min(100, (Number(p.remainingBudget || 0) / Math.max(1, tournament.auctionBudget || 100)) * 100)
                  );

                  return (
                    <div
                      key={p.participantId}
                      className={`rounded-xl border transition-all ${
                        isMe
                          ? 'border-emerald-500/70 bg-emerald-50/35 dark:bg-emerald-950/20 shadow-sm shadow-emerald-600/5'
                          : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:border-slate-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedTeamId(isExpanded ? null : p.participantId)}
                        className="w-full p-3 space-y-2 text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <IplTeamLogo team={p.teamName} size="md" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-xs truncate">{p.teamName}</span>
                                {isMe && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-600 text-white font-bold">
                                    YOU
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {p.displayName} · {count}/24 · OS {ovCount}/8
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                              {formatPrice(p.remainingBudget)}
                            </span>
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                          </div>
                        </div>

                        {/* Mini Purse Progress Bar */}
                        <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              pursePct < 20 ? 'bg-red-500' : pursePct < 45 ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${pursePct}%` }}
                          />
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="px-3 pb-3 pt-1 border-t border-slate-100 dark:border-zinc-800 space-y-1 max-h-44 overflow-y-auto">
                          {count === 0 ? (
                            <p className="text-[11px] text-slate-400 py-1">No players bought yet.</p>
                          ) : (
                            t.players.map((pl) => (
                              <div key={pl.playerId} className="flex items-center justify-between text-[11px] py-0.5">
                                <span className="truncate">
                                  <span className="font-semibold">{pl.name}</span>{' '}
                                  <span className="text-slate-400">({pl.role}{pl.isOverseas ? ' · ✈' : ''})</span>
                                </span>
                                <span className="font-mono text-emerald-600 shrink-0 ml-2">
                                  {formatPrice(pl.purchasePrice)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: Chat / Trades / Bidding Order Queue / Sold Log */}
          <div className="lg:col-span-5 card flex flex-col h-[460px] lg:h-[620px] overflow-hidden">
            <div className="flex overflow-x-auto border-b border-slate-200 dark:border-zinc-800">
              {[
                { id: 'chat', label: 'Chat', icon: MessageSquare },
                { id: 'queue', label: 'Order', icon: ListOrdered },
                { id: 'trades', label: `Trades (${(auction?.trades || []).filter((t) => t.status === 'pending').length})`, icon: ArrowLeftRight },
                { id: 'log', label: `Sold (${auction?.soldHistory?.length || 0})`, icon: Gavel },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setRightTab(tab.id)}
                  className={`flex-1 min-w-[74px] py-2.5 px-2 text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap border-b-2 transition-colors ${
                    rightTab === tab.id
                      ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-zinc-200'
                  }`}
                >
                  <tab.icon className="w-3.5 h-3.5 shrink-0" />
                  {tab.label}
                </button>
              ))}
            </div>

            {rightTab === 'chat' ? (
              <>
                {/* Messages */}
                <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-2.5 overscroll-contain">
                  {chatMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 gap-1">
                      <Smile className="w-5 h-5 opacity-50" />
                      <p>Chat with fellow bidders, drop emojis, or send cricket stickers!</p>
                    </div>
                  ) : (
                    chatMessages.map((msg) => {
                      if (msg.kind === 'system') {
                        return (
                          <div
                            key={msg.id}
                            className="text-center text-[11px] font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900"
                          >
                            {msg.content}
                          </div>
                        );
                      }

                      const isMine = msg.participantId === session.participantId;
                      const stickerObj =
                        msg.kind === 'sticker'
                          ? CRICKET_STICKERS.find((s) => s.id === msg.stickerId)
                          : null;

                      return (
                        <div key={msg.id} className={`flex items-start gap-2 ${isMine ? 'flex-row-reverse' : ''}`}>
                          <IplTeamLogo team={msg.teamName} size="xs" className="mt-1" />
                          <div className={`max-w-[78%] ${isMine ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
                            <span className="text-[10px] text-slate-400 px-1">
                              {msg.displayName}
                            </span>
                            {msg.kind === 'emoji' ? (
                              <span className="text-2xl leading-none px-1">{msg.content}</span>
                            ) : msg.kind === 'sticker' ? (
                              /^https?:\/\//i.test(msg.content) ? (
                                <img
                                  src={msg.content}
                                  alt="Sticker"
                                  className="w-24 h-24 object-contain rounded-xl bg-transparent"
                                />
                              ) : (
                                <span
                                  className={`inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-black tracking-wider uppercase shadow-sm rotate-[-2deg] ${
                                    stickerObj?.style || 'bg-emerald-600 text-white'
                                  }`}
                                >
                                  {msg.content}
                                </span>
                              )
                            ) : (
                              <div
                                className={`rounded-xl px-3 py-1.5 text-xs leading-relaxed ${
                                  isMine
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100'
                                }`}
                              >
                                {msg.content}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Quick Emoji Bar */}
                <div className="px-3 py-1.5 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-1 bg-slate-50/70 dark:bg-zinc-950/60">
                  <div className="flex items-center gap-0.5 overflow-x-auto">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => sendChat('emoji', em)}
                        className="px-1.5 py-1 rounded hover:bg-slate-200 dark:hover:bg-zinc-800 text-base transition-transform hover:scale-110"
                        title={`Send ${em}`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowStickers((s) => !s)}
                    className={`px-2 py-1 rounded text-[10px] font-bold uppercase shrink-0 border ${
                      showStickers
                        ? 'border-emerald-600 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40'
                        : 'border-slate-200 dark:border-zinc-700 text-slate-500'
                    }`}
                  >
                    Stickers
                  </button>
                </div>

                {/* Searchable GIPHY Sticker Picker + Built-in Cricket Stickers */}
                {showStickers && (
                  <GiphyStickerPicker
                    onSelectSticker={({ kind, content, stickerId }) => sendChat(kind, content, stickerId)}
                    onClose={() => setShowStickers(false)}
                  />
                )}

                {/* Text Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendChat('text', chatInput);
                  }}
                  className="p-2.5 border-t border-slate-200 dark:border-zinc-800 flex items-center gap-2 bg-white dark:bg-zinc-900"
                >
                  <input
                    className="input py-1.5 text-xs"
                    placeholder="Message bidders..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    maxLength={200}
                  />
                  <button type="submit" disabled={!chatInput.trim()} className="btn-primary px-3 py-1.5 text-xs">
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </>
            ) : rightTab === 'queue' ? (
              <div className="flex-1 overflow-y-auto p-3 space-y-1.5 overscroll-contain">
                <div className="flex items-center justify-between text-[11px] text-slate-500 px-1 pb-1.5 border-b border-slate-100 dark:border-zinc-800">
                  <span className="font-semibold uppercase tracking-wide">Bidding Order Queue</span>
                  <span className="font-mono">{auction?.playerPoolIds?.length || 0} players</span>
                </div>
                {(auction?.playerPoolIds || []).map((pid, idx) => {
                  const pl = players.find((x) => x.playerId === pid);
                  const isLive = idx === (auction?.currentIndex || 0);
                  const isDone = idx < (auction?.currentIndex || 0);
                  const ovr =
                    tournament.ratingMode === 'recent'
                      ? pl?.recentOverallRating ?? pl?.overallRating
                      : pl?.overallRating;
                  return (
                    <div
                      key={pid}
                      className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs border ${
                        isLive
                          ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/35'
                          : isDone
                          ? 'border-transparent opacity-45'
                          : 'border-slate-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-950/40'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[10px] font-bold text-slate-400 w-7 shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold truncate flex items-center gap-1.5">
                            {pl?.name || pid}
                            {isLive && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold uppercase">
                                Live
                              </span>
                            )}
                          </div>
                          {pl && (
                            <div className="text-[10px] text-slate-500">
                              {pl.role} · {pl.iplTeam} · OVR {ovr}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        {isDone ? (
                          <span className="text-[10px] font-semibold text-slate-400 uppercase">Done</span>
                        ) : (
                          <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {formatPrice(Math.min(pl?.basePrice || 2, maxBasePrice))}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : rightTab === 'trades' ? (
              <TradeDeskPanel
                roomCode={tournament.roomCode}
                participants={participants}
                teams={teams}
                trades={auction?.trades || []}
                myParticipantId={session.participantId}
                onError={(msg) => setError(msg)}
              />
            ) : (
              <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
                {(auction?.soldHistory || []).length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">No players sold yet.</p>
                ) : (
                  auction.soldHistory.map((s, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-2 text-xs py-2 border-b border-slate-100 dark:border-zinc-800 last:border-0"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{s.playerName}</div>
                        <div className="text-[11px] text-slate-400">{s.role}</div>
                      </div>
                      {s.status === 'sold' ? (
                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-emerald-600">{formatPrice(s.amount)}</div>
                          <div className="text-[11px] text-slate-500">{s.winnerName}</div>
                        </div>
                      ) : (
                        <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-400">
                          Unsold
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Disband Confirmation Modal */}
        {confirmDisband && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="card p-6 max-w-sm w-full space-y-4 shadow-xl">
              <div className="space-y-1">
                <h3 className="text-lg font-bold">Disband Room?</h3>
                <p className="text-sm text-slate-600 dark:text-zinc-400">
                  This will permanently close room <span className="font-mono font-semibold">{tournament.roomCode}</span>,
                  stop the live auction, remove all teams, and disconnect all participants.
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => setConfirmDisband(false)} disabled={busy} className="btn-secondary">
                  Cancel
                </button>
                <button
                  onClick={handleDisband}
                  disabled={busy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 text-sm"
                >
                  <Trash2 className="w-4 h-4" />
                  {busy ? 'Disbanding...' : 'Yes, Disband'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== SNAKE DRAFT MODE ====================
  const activeParticipantId = tournament.draftOrder?.[tournament.draftCurrentIndex];
  const activeParticipant = participants.find((p) => p.participantId === activeParticipantId);
  const isMyTurn = activeParticipantId === session.participantId;

  const filtered = players.filter((p) => {
    if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleDraftPick = async (player) => {
    setBusy(true);
    setError('');
    try {
      await api.draftPick(tournament.roomCode, session.participantId, player.playerId);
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
          <h1 className="text-2xl font-bold">Snake Draft Room</h1>
          <p className="text-sm text-slate-500">
            Round {tournament.draftRound} · On the clock:{' '}
            <span className="font-semibold text-emerald-600">{activeParticipant?.teamName || '—'}</span>
            {isMyTurn && ' (Your Turn!)'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/room/${tournament.roomCode}/team`} className="btn-secondary">My Team</Link>
          {isHost && (
            <button onClick={handleStartLeague} disabled={busy} className="btn-primary">
              Start League <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />
      <TeamCompositionBar players={myTeam?.players || []} />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input className="input pl-9" placeholder="Search player..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {['ALL', 'BAT', 'WK', 'AR', 'BOWL'].map((r) => (
          <button
            key={r}
            onClick={() => setRoleFilter(r)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              roleFilter === r
                ? 'bg-emerald-600 text-white'
                : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {filtered.map((p) => {
          const taken = takenIds.has(p.playerId);
          return (
            <PlayerCard
              key={p.playerId}
              player={p}
              ratingMode={tournament.ratingMode}
              disabled={taken || !isMyTurn || busy}
              badge={taken ? 'Drafted' : undefined}
              actionLabel={taken ? 'Taken' : isMyTurn ? 'Draft Player' : 'Wait Turn'}
              onAction={handleDraftPick}
            />
          );
        })}
      </div>
    </div>
  );
}
