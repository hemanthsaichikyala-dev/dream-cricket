import React, { useState } from 'react';
import { ArrowLeftRight, Check, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatPrice } from '../lib/iplTeams.js';
import { IplTeamLogo } from './IplTeamLogo.jsx';

export function TradeDeskPanel({
  roomCode,
  participants = [],
  teams = [],
  trades = [],
  myParticipantId,
  onError,
}) {
  const rivals = participants.filter((p) => p.participantId !== myParticipantId);
  const myTeam = teams.find((t) => t.participantId === myParticipantId);
  const me = participants.find((p) => p.participantId === myParticipantId);

  const [targetId, setTargetId] = useState(rivals[0]?.participantId || '');
  const [offerIds, setOfferIds] = useState([]);
  const [requestIds, setRequestIds] = useState([]);
  const [offerCash, setOfferCash] = useState('');
  const [requestCash, setRequestCash] = useState('');
  const [busy, setBusy] = useState(false);

  const targetParticipant = rivals.find((p) => p.participantId === targetId) || rivals[0];
  const targetTeam = targetParticipant ? teams.find((t) => t.participantId === targetParticipant.participantId) : null;

  const toggleId = (list, setList, id) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handlePropose = async (e) => {
    e.preventDefault();
    if (!targetParticipant) {
      onError?.('Need at least one other team to trade with.');
      return;
    }
    setBusy(true);
    onError?.('');
    try {
      await api.proposeTrade(roomCode, {
        fromParticipantId: myParticipantId,
        toParticipantId: targetParticipant.participantId,
        offerPlayerIds: offerIds,
        requestPlayerIds: requestIds,
        offerCash: Number(offerCash) || 0,
        requestCash: Number(requestCash) || 0,
      });
      setOfferIds([]);
      setRequestIds([]);
      setOfferCash('');
      setRequestCash('');
    } catch (err) {
      onError?.(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRespond = async (tradeId, action) => {
    setBusy(true);
    onError?.('');
    try {
      await api.respondTrade(roomCode, tradeId, myParticipantId, action);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
      {/* Propose Trade Form */}
      <form onSubmit={handlePropose} className="space-y-3 border-b border-slate-200 dark:border-zinc-800 pb-4">
        <div className="flex items-center justify-between">
          <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Propose Trade
          </span>
          <span className="text-[10px] text-slate-400">Players, Cash, or Both</span>
        </div>

        {rivals.length === 0 ? (
          <p className="text-slate-400">Waiting for another team to join before trading.</p>
        ) : (
          <>
            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">Trade With</label>
              <select
                className="input py-1.5 text-xs"
                value={targetParticipant?.participantId || ''}
                onChange={(e) => {
                  setTargetId(e.target.value);
                  setRequestIds([]);
                }}
              >
                {rivals.map((r) => (
                  <option key={r.participantId} value={r.participantId}>
                    {r.teamName} ({r.displayName}) — {formatPrice(r.remainingBudget)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* Offer side */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold uppercase text-slate-500">
                  You Give ({me ? formatPrice(me.remainingBudget) : ''})
                </div>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  className="input py-1 text-xs"
                  placeholder="Cash Cr (optional)"
                  value={offerCash}
                  onChange={(e) => setOfferCash(e.target.value)}
                />
                <div className="max-h-24 overflow-y-auto space-y-1 rounded-lg border border-slate-200 dark:border-zinc-800 p-1.5">
                  {(myTeam?.players || []).length === 0 ? (
                    <span className="text-[10px] text-slate-400">No players yet</span>
                  ) : (
                    myTeam.players.map((p) => (
                      <label key={p.playerId} className="flex items-center gap-1.5 cursor-pointer py-0.5">
                        <input
                          type="checkbox"
                          className="accent-emerald-600"
                          checked={offerIds.includes(p.playerId)}
                          onChange={() => toggleId(offerIds, setOfferIds, p.playerId)}
                        />
                        <span className="truncate">{p.name}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              {/* Request side */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold uppercase text-slate-500">
                  You Request ({targetParticipant ? formatPrice(targetParticipant.remainingBudget) : ''})
                </div>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  className="input py-1 text-xs"
                  placeholder="Cash Cr (optional)"
                  value={requestCash}
                  onChange={(e) => setRequestCash(e.target.value)}
                />
                <div className="max-h-24 overflow-y-auto space-y-1 rounded-lg border border-slate-200 dark:border-zinc-800 p-1.5">
                  {(targetTeam?.players || []).length === 0 ? (
                    <span className="text-[10px] text-slate-400">No players yet</span>
                  ) : (
                    targetTeam.players.map((p) => (
                      <label key={p.playerId} className="flex items-center gap-1.5 cursor-pointer py-0.5">
                        <input
                          type="checkbox"
                          className="accent-emerald-600"
                          checked={requestIds.includes(p.playerId)}
                          onChange={() => toggleId(requestIds, setRequestIds, p.playerId)}
                        />
                        <span className="truncate">{p.name}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
            </div>

            <button type="submit" disabled={busy} className="btn-primary w-full py-1.5 text-xs">
              Send Trade Offer
            </button>
          </>
        )}
      </form>

      {/* Trade Inbox & History */}
      <div className="space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
          Trade Offers &amp; History ({trades.length})
        </div>

        {trades.length === 0 ? (
          <p className="text-slate-400 text-center py-4">No trade proposals yet.</p>
        ) : (
          trades.map((t) => {
            const isIncoming = t.toParticipantId === myParticipantId && t.status === 'pending';
            const isSent = t.fromParticipantId === myParticipantId && t.status === 'pending';

            return (
              <div
                key={t.id}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 p-2.5 space-y-2 bg-slate-50/70 dark:bg-zinc-950/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 font-semibold">
                    <IplTeamLogo team={t.fromTeamName} size="xs" />
                    <span className="truncate">{t.fromTeamName}</span>
                    <ArrowLeftRight className="w-3 h-3 text-slate-400 shrink-0" />
                    <IplTeamLogo team={t.toTeamName} size="xs" />
                    <span className="truncate">{t.toTeamName}</span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                      t.status === 'accepted'
                        ? 'bg-emerald-600 text-white'
                        : t.status === 'pending'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-slate-200 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-zinc-300">
                  <div>
                    <span className="font-semibold text-slate-500">Sends: </span>
                    {[
                      ...(t.offerPlayerNames || []),
                      t.offerCash > 0 ? formatPrice(t.offerCash) : null,
                    ]
                      .filter(Boolean)
                      .join(', ') || 'Nothing'}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">Gets: </span>
                    {[
                      ...(t.requestPlayerNames || []),
                      t.requestCash > 0 ? formatPrice(t.requestCash) : null,
                    ]
                      .filter(Boolean)
                      .join(', ') || 'Nothing'}
                  </div>
                </div>

                {isIncoming && (
                  <div className="flex gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRespond(t.id, 'accept')}
                      className="btn-primary flex-1 py-1 text-[11px]"
                    >
                      <Check className="w-3 h-3" /> Accept
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRespond(t.id, 'reject')}
                      className="btn-secondary flex-1 py-1 text-[11px]"
                    >
                      <X className="w-3 h-3" /> Reject
                    </button>
                  </div>
                )}

                {isSent && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRespond(t.id, 'cancel')}
                    className="btn-secondary w-full py-1 text-[11px]"
                  >
                    Cancel Proposal
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
