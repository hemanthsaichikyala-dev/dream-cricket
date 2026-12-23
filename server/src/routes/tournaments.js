import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { Tournament } from '../models/Tournament.js';
import { TournamentParticipant } from '../models/TournamentParticipant.js';
import { FantasyTeam } from '../models/FantasyTeam.js';
import { Auction } from '../models/Auction.js';
import { Player } from '../models/Player.js';
import { Match } from '../models/Match.js';
import { MatchEvent } from '../models/MatchEvent.js';
import { Scorecard } from '../models/Scorecard.js';
import { TournamentStanding } from '../models/TournamentStanding.js';
import { IPL_TEAMS, isValidIplTeamName } from '../data/iplTeams.js';
import { generateUniqueRoomCode } from '../utils/roomCode.js';
import { touchRoomActivity } from '../utils/roomCleanup.js';
import { validateFantasyTeam } from '../utils/teamValidator.js';
import { simulateT20Match } from '../engine/simulationEngine.js';
import {
  advancePlayoffBracket,
  generatePlayoffFixtures,
  initializeTournamentFixturesAndStandings,
  recalculateStandings,
} from '../engine/tournamentEngine.js';

const router = express.Router();
const auctionTimers = new Map();
const bidLocks = new Map();

function getBidIncrement(currentBidCr = 0) {
  const v = Number(currentBidCr) || 0;
  if (v >= 5) return 0.25; // ₹25 Lakhs at ₹5 Cr+
  if (v >= 3) return 0.20; // ₹20 Lakhs from ₹3 Cr to ₹4.99 Cr
  return 0.10;             // ₹10 Lakhs below ₹3 Cr
}

async function withRoomBidLock(roomCode, fn) {
  const code = cleanCode(roomCode);
  const prev = bidLocks.get(code) || Promise.resolve();
  const next = prev.then(fn, fn);
  bidLocks.set(code, next.catch(() => {}));
  return next;
}

export function clearAuctionTimer(roomCode) {
  const code = cleanCode(roomCode);
  const existing = auctionTimers.get(code);
  if (existing) {
    clearTimeout(existing);
    auctionTimers.delete(code);
  }
}

async function finalizeAuctionLot(io, roomCode, expectedPlayerId = null, expectedEndsAtMs = null) {
  const code = cleanCode(roomCode);

  return withRoomBidLock(code, async () => {
    const tournament = await Tournament.findOne({ roomCode: code });
    const auction = await Auction.findOne({ roomCode: code });
    if (!tournament || !auction || auction.status !== 'live' || !auction.currentPlayerId) return null;

    // Guard against stale timers: abort if lot changed or timer was extended by a new bid!
    if (expectedPlayerId && auction.currentPlayerId !== expectedPlayerId) return null;
    if (expectedEndsAtMs !== null) {
      const actualEndsMs = auction.timerEndsAt ? new Date(auction.timerEndsAt).getTime() : 0;
      if (!actualEndsMs || Math.abs(actualEndsMs - expectedEndsAtMs) > 500 || Date.now() < actualEndsMs - 250) {
        return null;
      }
    }

    clearAuctionTimer(code);

    const currentPlayer = await Player.findOne({ playerId: auction.currentPlayerId }).lean();
    let systemText = '';
    let soldEvent = null;

    if (currentPlayer) {
      if (auction.highestBidderId) {
        const winner = await TournamentParticipant.findOne({ roomCode: code, participantId: auction.highestBidderId });
        const team = await FantasyTeam.findOne({ roomCode: code, participantId: auction.highestBidderId });
        if (winner && team) {
          winner.remainingBudget = Number((winner.remainingBudget - auction.currentBid).toFixed(2));
          await winner.save();

          team.players.push(buildSquadEntry(currentPlayer, tournament.ratingMode, auction.currentBid, team.players.length + 1));
          if (!team.captainId) team.captainId = currentPlayer.playerId;
          else if (!team.viceCaptainId && team.captainId !== currentPlayer.playerId) team.viceCaptainId = currentPlayer.playerId;

          const validation = validateFantasyTeam({
            players: team.players,
            captainId: team.captainId,
            viceCaptainId: team.viceCaptainId,
          });
          team.isValid = validation.isValid;
          team.validationErrors = validation.errors;
          await team.save();
        }
        soldEvent = {
          playerId: currentPlayer.playerId,
          playerName: currentPlayer.name,
          role: currentPlayer.role,
          winnerParticipantId: auction.highestBidderId,
          winnerName: auction.highestBidderName,
          winnerTeamName: winner?.teamName || '',
          amount: auction.currentBid,
          status: 'sold',
        };
        auction.soldHistory.unshift(soldEvent);
        systemText = `SOLD! ${currentPlayer.name} → ${winner?.teamName || auction.highestBidderName} for ₹${auction.currentBid.toFixed(2)} Cr`;
      } else {
        soldEvent = {
          playerId: currentPlayer.playerId,
          playerName: currentPlayer.name,
          role: currentPlayer.role,
          status: 'unsold',
          amount: 0,
        };
        auction.soldHistory.unshift(soldEvent);
        systemText = `UNSOLD: ${currentPlayer.name}`;
      }
    }

    if (systemText) {
      const sysMsg = {
        id: uuidv4(),
        participantId: 'system',
        displayName: 'Auctioneer',
        teamName: '',
        kind: 'system',
        content: systemText,
        timestamp: new Date(),
      };
      auction.chatMessages.push(sysMsg);
      if (auction.chatMessages.length > 80) auction.chatMessages = auction.chatMessages.slice(-80);
      if (io) io.to(code).emit('auction:chat:message', sysMsg);
    }

    // Advance to next player
    auction.currentIndex += 1;
    auction.bidHistory = [];
    auction.highestBidderId = null;
    auction.highestBidderName = null;
    auction.timerEndsAt = null;

    if (auction.currentIndex < auction.playerPoolIds.length) {
      const nextId = auction.playerPoolIds[auction.currentIndex];
      const nextPlayer = await Player.findOne({ playerId: nextId }).lean();
      const openingSecs = [5, 10, 15, 20].includes(tournament.auctionOpeningTimerSeconds)
        ? tournament.auctionOpeningTimerSeconds
        : 10;
      const maxBase = Math.max(0.5, Number(tournament.auctionMaxBasePrice) || 2);
      const cappedBase = Math.min(Number(nextPlayer?.basePrice || 2), maxBase);
      const nextEndsMs = Date.now() + openingSecs * 1000;
      auction.currentPlayerId = nextId;
      auction.currentBid = Number(cappedBase.toFixed(2));
      auction.timerEndsAt = new Date(nextEndsMs);
      await auction.save();
      if (io) scheduleAutoSell(io, code, openingSecs, nextId, nextEndsMs);
    } else {
      auction.currentPlayerId = null;
      auction.status = 'completed';
      await auction.save();
    }

    if (io) {
      const state = await getRoomState(code);
      if (state) io.to(code).emit('room:update', state);
      if (soldEvent) io.to(code).emit('auction:lotClosed', soldEvent);
    }

    return auction;
  });
}

function scheduleAutoSell(io, roomCode, seconds, expectedPlayerId = null, expectedEndsAtMs = null) {
  const code = cleanCode(roomCode);
  clearAuctionTimer(code);
  const handle = setTimeout(() => {
    finalizeAuctionLot(io, code, expectedPlayerId, expectedEndsAtMs).catch((err) =>
      console.error('[AuctionTimer]', err.message)
    );
  }, Math.max(100, seconds * 1000));
  auctionTimers.set(code, handle);
}

function cleanCode(code) {
  return String(code || '').trim().toUpperCase();
}

export async function getRoomState(roomCode) {
  const code = cleanCode(roomCode);
  const tournament = await Tournament.findOne({ roomCode: code }).lean();
  if (!tournament) return null;

  const [participants, teams, auction, matches, standings] = await Promise.all([
    TournamentParticipant.find({ roomCode: code }).sort({ joinedAt: 1 }).lean(),
    FantasyTeam.find({ roomCode: code }).lean(),
    Auction.findOne({ roomCode: code }).lean(),
    Match.find({ roomCode: code }).sort({ matchNumber: 1 }).lean(),
    TournamentStanding.find({ roomCode: code }).sort({ rank: 1, points: -1, nrr: -1 }).lean(),
  ]);

  let currentAuctionPlayer = null;
  if (auction?.currentPlayerId) {
    currentAuctionPlayer = await Player.findOne({ playerId: auction.currentPlayerId }).lean();
  }

  return {
    tournament,
    participants,
    teams,
    auction: auction ? { ...auction, currentPlayer: currentAuctionPlayer } : null,
    matches,
    standings,
  };
}

function buildSquadEntry(player, ratingMode = 'career', purchasePrice = 0, order = 0) {
  const useRecent = ratingMode === 'recent';
  return {
    playerId: player.playerId,
    name: player.name,
    iplTeam: player.iplTeam,
    role: player.role,
    nationality: player.nationality,
    isOverseas: player.isOverseas,
    battingStyle: player.battingStyle,
    bowlingStyle: player.bowlingStyle,
    battingRating: useRecent ? player.recentBattingRating : player.battingRating,
    bowlingRating: useRecent ? player.recentBowlingRating : player.bowlingRating,
    fieldingRating: useRecent ? player.recentFieldingRating : player.fieldingRating,
    overallRating: useRecent ? player.recentOverallRating : player.overallRating,
    purchasePrice,
    order,
  };
}

async function emitRoomUpdate(req, roomCode) {
  const io = req.app.get('io');
  if (!io) return;
  const state = await getRoomState(roomCode);
  if (state) {
    io.to(cleanCode(roomCode)).emit('room:update', state);
  }
}

async function runMatchSimulation(match, tournament) {
  const [teamADoc, teamBDoc] = await Promise.all([
    FantasyTeam.findOne({ roomCode: tournament.roomCode, participantId: match.teamA.participantId }).lean(),
    FantasyTeam.findOne({ roomCode: tournament.roomCode, participantId: match.teamB.participantId }).lean(),
  ]);
  if (!teamADoc || !teamBDoc) {
    throw new Error('Both teams must exist before simulating.');
  }

  const result = simulateT20Match({
    teamA: teamADoc,
    teamB: teamBDoc,
    pitchType: match.pitchType || tournament.pitchType || 'balanced',
  });

  match.venue = result.venue;
  match.tossWinnerName = result.tossWinnerName;
  match.tossDecision = result.tossDecision;
  match.status = 'completed';
  match.summary = result.summary;
  match.simulatedAt = new Date();
  await match.save();

  await MatchEvent.deleteMany({ matchId: match._id });
  const eventDocs = result.highlights.map((ev) => ({
    ...ev,
    matchId: match._id,
    roomCode: tournament.roomCode,
  }));
  if (eventDocs.length > 0) await MatchEvent.insertMany(eventDocs);

  await Scorecard.updateOne(
    { matchId: match._id },
    {
      $set: {
        matchId: match._id,
        roomCode: tournament.roomCode,
        innings: result.innings,
        superOver: result.superOver,
        resultText: `${result.summary.winnerName} ${result.summary.margin}`,
        playerOfMatch: result.summary.playerOfMatch,
      },
    },
    { upsert: true }
  );

  if (match.stage === 'league') {
    await recalculateStandings(tournament.roomCode);
  } else {
    await advancePlayoffBracket(tournament.roomCode);
    if (match.stage === 'final') {
      tournament.status = 'completed';
      tournament.championParticipantId = result.summary.winnerParticipantId;
      tournament.championTeamName = result.summary.winnerName;
      await tournament.save();
    }
  }

  return match;
}

// POST /api/tournaments (Create Tournament)
router.post('/', async (req, res) => {
  try {
    const displayName = String(req.body.displayName || '').trim();
    if (!displayName) return res.status(400).json({ error: 'Display name is required.' });

    const maxParticipants = Math.max(2, Math.min(10, Number(req.body.maxParticipants) || 6));
    const selectionMode = ['auction', 'draft', 'free'].includes(req.body.selectionMode)
      ? req.body.selectionMode
      : 'auction';
    const ratingMode = req.body.ratingMode === 'recent' ? 'recent' : 'career';
    const pitchType = ['balanced', 'batting', 'pace', 'spin'].includes(req.body.pitchType)
      ? req.body.pitchType
      : 'balanced';
    const auctionBudget = Math.max(50, Math.min(200, Number(req.body.auctionBudget) || 100));
    const auctionMaxBasePrice = Math.max(0.5, Math.min(15, Number(req.body.auctionMaxBasePrice) || 2));
    const auctionOpeningTimerSeconds = [5, 10, 15, 20].includes(Number(req.body.auctionOpeningTimerSeconds))
      ? Number(req.body.auctionOpeningTimerSeconds)
      : 10;
    const auctionTimerSeconds = Number(req.body.auctionTimerSeconds) === 5 ? 5 : 10;
    const tournamentName = String(req.body.name || 'IPL Fantasy Tournament').trim();

    const requestedTeam = String(req.body.teamName || IPL_TEAMS[0].name).trim();
    if (!isValidIplTeamName(requestedTeam)) {
      return res.status(400).json({ error: 'Please select a valid IPL team name from the list.' });
    }

    const roomCode = await generateUniqueRoomCode();
    const participantId = req.body.participantId || uuidv4();
    const teamName = requestedTeam;

    const tournament = await Tournament.create({
      roomCode,
      name: tournamentName,
      hostParticipantId: participantId,
      maxParticipants,
      selectionMode,
      ratingMode,
      pitchType,
      auctionBudget,
      auctionMaxBasePrice,
      auctionOpeningTimerSeconds,
      auctionTimerSeconds,
      season: req.body.season || 'Career',
      status: 'lobby',
    });

    await TournamentParticipant.create({
      tournamentId: tournament._id,
      roomCode,
      participantId,
      displayName,
      teamName,
      isHost: true,
      isReady: true,
      remainingBudget: auctionBudget,
    });

    await FantasyTeam.create({
      tournamentId: tournament._id,
      roomCode,
      participantId,
      displayName,
      teamName,
      players: [],
    });

    const state = await getRoomState(roomCode);
    res.status(201).json({ participantId, roomCode, state });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/join
router.post('/join', async (req, res) => {
  try {
    const roomCode = cleanCode(req.body.roomCode);
    const displayName = String(req.body.displayName || '').trim();
    if (!roomCode) return res.status(400).json({ error: 'Room code is required.' });
    if (!displayName) return res.status(400).json({ error: 'Display name is required.' });

    const tournament = await Tournament.findOne({ roomCode });
    if (!tournament) return res.status(404).json({ error: 'Room not found. Check the room code and try again.' });

    // Reconnection check: if same participantId already belongs to this room, allow re-entry!
    const existingById = req.body.participantId
      ? await TournamentParticipant.findOne({ roomCode, participantId: req.body.participantId })
      : null;

    if (existingById) {
      existingById.isConnected = true;
      await existingById.save();
      const state = await getRoomState(roomCode);
      await emitRoomUpdate(req, roomCode);
      return res.json({ participantId: existingById.participantId, roomCode, reconnected: true, state });
    }

    if (tournament.status !== 'lobby') {
      return res.status(403).json({ error: 'Cannot join: team selection has already started for this tournament.' });
    }

    const currentCount = await TournamentParticipant.countDocuments({ roomCode });
    if (currentCount >= tournament.maxParticipants) {
      return res.status(403).json({ error: 'This tournament room is already full.' });
    }

    const duplicateName = await TournamentParticipant.findOne({ roomCode, displayName }).collation({
      locale: 'en',
      strength: 2,
    });
    if (duplicateName) {
      return res.status(409).json({ error: `Display name "${displayName}" is already taken in this room.` });
    }

    const participantId = req.body.participantId || uuidv4();
    const requestedTeam = String(req.body.teamName || '').trim();
    if (!requestedTeam || !isValidIplTeamName(requestedTeam)) {
      return res.status(400).json({ error: 'Please select an available IPL team name from the list.' });
    }
    const teamTaken = await TournamentParticipant.exists({ roomCode, teamName: requestedTeam });
    if (teamTaken) {
      return res.status(409).json({ error: `${requestedTeam} is already chosen by another participant in this room.` });
    }
    const teamName = requestedTeam;

    await TournamentParticipant.create({
      tournamentId: tournament._id,
      roomCode,
      participantId,
      displayName,
      teamName,
      isHost: false,
      isReady: false,
      remainingBudget: tournament.auctionBudget,
    });

    await FantasyTeam.create({
      tournamentId: tournament._id,
      roomCode,
      participantId,
      displayName,
      teamName,
      players: [],
    });

    await emitRoomUpdate(req, roomCode);
    const state = await getRoomState(roomCode);
    res.status(200).json({ participantId, roomCode, state });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/tournaments/:roomCode
router.get('/:roomCode', async (req, res) => {
  try {
    const state = await getRoomState(req.params.roomCode);
    if (!state) return res.status(404).json({ error: 'Tournament room not found.' });
    res.json(state);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Keep lastActivityAt fresh on every room action so active rooms are never auto-deleted
router.use('/:roomCode', (req, _res, next) => {
  const code = cleanCode(req.params.roomCode);
  if (code && code !== 'JOIN' && req.method !== 'DELETE') {
    touchRoomActivity(code).catch(() => {});
  }
  next();
});

// DELETE /api/tournaments/:roomCode (Host disbands the room and notifies all participants)
router.delete('/:roomCode', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const participantId = req.body?.participantId || req.query?.participantId;
    const tournament = await Tournament.findOne({ roomCode });
    if (!tournament) return res.status(404).json({ error: 'Tournament room not found.' });
    if (tournament.hostParticipantId !== participantId) {
      return res.status(403).json({ error: 'Only the host can disband this room.' });
    }

    clearAuctionTimer(roomCode);

    await Promise.all([
      MatchEvent.deleteMany({ roomCode }),
      Scorecard.deleteMany({ roomCode }),
      Match.deleteMany({ roomCode }),
      TournamentStanding.deleteMany({ roomCode }),
      Auction.deleteMany({ roomCode }),
      FantasyTeam.deleteMany({ roomCode }),
      TournamentParticipant.deleteMany({ roomCode }),
      Tournament.deleteOne({ _id: tournament._id }),
    ]);

    const io = req.app.get('io');
    if (io) {
      io.to(roomCode).emit('room:disbanded', {
        roomCode,
        message: 'The host has disbanded this tournament room.',
      });
    }

    res.json({ disbanded: true, roomCode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/tournaments/:roomCode/settings (Host updates auction timer 5s/10s)
router.put('/:roomCode/settings', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const { participantId, auctionTimerSeconds, auctionOpeningTimerSeconds, auctionMaxBasePrice } = req.body;
    const tournament = await Tournament.findOne({ roomCode });
    if (!tournament) return res.status(404).json({ error: 'Tournament not found.' });
    if (tournament.hostParticipantId !== participantId) {
      return res.status(403).json({ error: 'Only the host can change tournament settings.' });
    }
    if (auctionTimerSeconds !== undefined) {
      tournament.auctionTimerSeconds = Number(auctionTimerSeconds) === 5 ? 5 : 10;
    }
    if (auctionOpeningTimerSeconds !== undefined && [5, 10, 15, 20].includes(Number(auctionOpeningTimerSeconds))) {
      tournament.auctionOpeningTimerSeconds = Number(auctionOpeningTimerSeconds);
    }
    if (auctionMaxBasePrice !== undefined) {
      tournament.auctionMaxBasePrice = Math.max(0.5, Math.min(15, Number(auctionMaxBasePrice) || 2));
    }
    await tournament.save();

    // Immediately apply updated timers to the active auction phase when running
    const auction = await Auction.findOne({ roomCode });
    const io = req.app.get('io');
    if (auction && auction.currentPlayerId && (auction.status === 'live' || auction.status === 'paused')) {
      const openingChanged = auctionOpeningTimerSeconds !== undefined && !auction.highestBidderId;
      const bidChanged = auctionTimerSeconds !== undefined && Boolean(auction.highestBidderId);
      if (openingChanged || bidChanged) {
        const nextSecs = openingChanged
          ? tournament.auctionOpeningTimerSeconds
          : tournament.auctionTimerSeconds;
        if (auction.status === 'live') {
          const nextEndsMs = Date.now() + nextSecs * 1000;
          auction.timerEndsAt = new Date(nextEndsMs);
          auction.remainingTimeMs = 0;
          await auction.save();
          if (io) scheduleAutoSell(io, roomCode, nextSecs, auction.currentPlayerId, nextEndsMs);
        } else {
          auction.remainingTimeMs = nextSecs * 1000;
          auction.timerEndsAt = null;
          await auction.save();
        }
      }
    }

    await emitRoomUpdate(req, roomCode);
    res.json({ tournament, auction });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/ready
router.post('/:roomCode/ready', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const { participantId, isReady } = req.body;
    const p = await TournamentParticipant.findOne({ roomCode, participantId });
    if (!p) return res.status(404).json({ error: 'Participant not found.' });
    p.isReady = typeof isReady === 'boolean' ? isReady : !p.isReady;
    await p.save();
    await emitRoomUpdate(req, roomCode);
    res.json({ isReady: p.isReady });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/start-selection (Host only)
router.post('/:roomCode/start-selection', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const { participantId } = req.body;
    const tournament = await Tournament.findOne({ roomCode });
    if (!tournament) return res.status(404).json({ error: 'Tournament not found.' });
    if (tournament.hostParticipantId !== participantId) {
      return res.status(403).json({ error: 'Only the host can start team selection.' });
    }

    const participants = await TournamentParticipant.find({ roomCode }).sort({ joinedAt: 1 });
    if (participants.length < 2) {
      return res.status(400).json({ error: 'At least 2 participants are required to start the tournament.' });
    }

    tournament.status = 'selection';
    if (tournament.selectionMode === 'draft') {
      const order = participants.map((p) => p.participantId);
      // Shuffle draft order
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      tournament.draftOrder = order;
      tournament.draftCurrentIndex = 0;
      tournament.draftRound = 1;
      tournament.draftDirection = 1;
    }

    if (tournament.selectionMode === 'auction') {
      const players = await Player.find({}).lean();
      // Fisher-Yates shuffle so every auction has a random player order
      for (let i = players.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [players[i], players[j]] = [players[j], players[i]];
      }
      const poolIds = players.map((p) => p.playerId);
      const firstPlayer = players[0] || null;
      const openingSecs = [5, 10, 15, 20].includes(tournament.auctionOpeningTimerSeconds)
        ? tournament.auctionOpeningTimerSeconds
        : 10;
      const maxBase = Math.max(0.5, Number(tournament.auctionMaxBasePrice) || 2);
      const initialBase = Number(Math.min(firstPlayer?.basePrice || 2, maxBase).toFixed(2));
      const initialEndsMs = firstPlayer ? Date.now() + openingSecs * 1000 : null;
      await Auction.updateOne(
        { roomCode },
        {
          $set: {
            tournamentId: tournament._id,
            roomCode,
            status: 'live',
            playerPoolIds: poolIds,
            currentIndex: 0,
            currentPlayerId: firstPlayer?.playerId || null,
            currentBid: initialBase,
            highestBidderId: null,
            highestBidderName: null,
            timerEndsAt: initialEndsMs ? new Date(initialEndsMs) : null,
            bidHistory: [],
            soldHistory: [],
            chatMessages: [],
          },
        },
        { upsert: true }
      );
      if (firstPlayer) {
        scheduleAutoSell(req.app.get('io'), roomCode, openingSecs, firstPlayer.playerId, initialEndsMs);
      }
    }

    await tournament.save();
    await emitRoomUpdate(req, roomCode);
    const state = await getRoomState(roomCode);
    res.json(state);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/tournaments/:roomCode/team (Free selection save & Captain/VC update)
router.put('/:roomCode/team', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const { participantId, teamName, playerIds, captainId, viceCaptainId } = req.body;
    const tournament = await Tournament.findOne({ roomCode });
    if (!tournament) return res.status(404).json({ error: 'Tournament not found.' });

    const team = await FantasyTeam.findOne({ roomCode, participantId });
    if (!team) return res.status(404).json({ error: 'Team not found.' });

    if (teamName && String(teamName).trim()) {
      team.teamName = String(teamName).trim();
      await TournamentParticipant.updateOne({ roomCode, participantId }, { $set: { teamName: team.teamName } });
    }

    if (Array.isArray(playerIds) && tournament.selectionMode === 'free') {
      const uniqueIds = [...new Set(playerIds)];
      if (uniqueIds.length > 11) {
        return res.status(400).json({ error: 'A team cannot have more than 11 players.' });
      }
      const docs = await Player.find({ playerId: { $in: uniqueIds } }).lean();
      const map = new Map(docs.map((d) => [d.playerId, d]));
      team.players = uniqueIds
        .map((id, idx) => {
          const p = map.get(id);
          return p ? buildSquadEntry(p, tournament.ratingMode, p.basePrice, idx + 1) : null;
        })
        .filter(Boolean);
    }

    if (captainId !== undefined) team.captainId = captainId;
    if (viceCaptainId !== undefined) team.viceCaptainId = viceCaptainId;

    const validation = validateFantasyTeam({
      players: team.players,
      captainId: team.captainId,
      viceCaptainId: team.viceCaptainId,
    });
    team.isValid = validation.isValid;
    team.validationErrors = validation.errors;
    await team.save();

    await emitRoomUpdate(req, roomCode);
    res.json({ team, validation });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/draft/pick
router.post('/:roomCode/draft/pick', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const { participantId, playerId } = req.body;
    const tournament = await Tournament.findOne({ roomCode });
    if (!tournament || tournament.selectionMode !== 'draft') {
      return res.status(400).json({ error: 'Draft is not active in this room.' });
    }

    const activeParticipantId = tournament.draftOrder[tournament.draftCurrentIndex];
    if (activeParticipantId !== participantId) {
      return res.status(403).json({ error: 'It is not your turn to draft.' });
    }

    // Prevent duplicate selection across ALL teams
    const alreadyTaken = await FantasyTeam.exists({ roomCode, 'players.playerId': playerId });
    if (alreadyTaken) {
      return res.status(409).json({ error: 'This player has already been drafted by another team.' });
    }

    const team = await FantasyTeam.findOne({ roomCode, participantId });
    if (!team) return res.status(404).json({ error: 'Team not found.' });
    if (team.players.length >= 11) {
      return res.status(400).json({ error: 'Your team already has 11 players.' });
    }

    const player = await Player.findOne({ playerId }).lean();
    if (!player) return res.status(404).json({ error: 'Player not found.' });

    const overseasCount = team.players.filter((p) => p.isOverseas).length;
    if (player.isOverseas && overseasCount >= 4) {
      return res.status(400).json({ error: 'Overseas limit reached (max 4 overseas players).' });
    }

    team.players.push(buildSquadEntry(player, tournament.ratingMode, 0, team.players.length + 1));
    if (!team.captainId) team.captainId = player.playerId;
    else if (!team.viceCaptainId && team.captainId !== player.playerId) team.viceCaptainId = player.playerId;

    const validation = validateFantasyTeam({
      players: team.players,
      captainId: team.captainId,
      viceCaptainId: team.viceCaptainId,
    });
    team.isValid = validation.isValid;
    team.validationErrors = validation.errors;
    await team.save();

    // Advance snake draft
    const n = tournament.draftOrder.length;
    let nextIdx = tournament.draftCurrentIndex + tournament.draftDirection;
    if (nextIdx >= n) {
      nextIdx = n - 1;
      tournament.draftDirection = -1;
      tournament.draftRound += 1;
    } else if (nextIdx < 0) {
      nextIdx = 0;
      tournament.draftDirection = 1;
      tournament.draftRound += 1;
    }
    tournament.draftCurrentIndex = nextIdx;
    await tournament.save();

    await emitRoomUpdate(req, roomCode);
    res.json({ team, nextParticipantId: tournament.draftOrder[nextIdx] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/auction/bid (Backend calculates tiered increment: +10L / +20L / +25L)
router.post('/:roomCode/auction/bid', async (req, res) => {
  const roomCode = cleanCode(req.params.roomCode);
  const { participantId } = req.body;

  try {
    const result = await withRoomBidLock(roomCode, async () => {
      const tournament = await Tournament.findOne({ roomCode });
      const auction = await Auction.findOne({ roomCode });
      if (!tournament || !auction || auction.status === 'idle' || auction.status === 'completed' || !auction.currentPlayerId) {
        return { status: 400, error: 'Auction is not live right now.' };
      }
      if (auction.status === 'paused') {
        return { status: 400, error: 'Auction is currently paused by the host.' };
      }

      const participant = await TournamentParticipant.findOne({ roomCode, participantId });
      const team = await FantasyTeam.findOne({ roomCode, participantId });
      if (!participant || !team) return { status: 404, error: 'Participant not found.' };

      if (team.players.length >= 24) {
        return { status: 400, error: 'Your squad is already full (max 24 players).' };
      }

      const currentPlayer = await Player.findOne({ playerId: auction.currentPlayerId }).lean();
      if (currentPlayer?.isOverseas && team.players.filter((p) => p.isOverseas).length >= 8) {
        return { status: 400, error: 'Overseas squad limit reached (max 8 overseas in a 24-player squad).' };
      }

      // Prevent bidding against yourself: must wait for another participant to outbid you
      if (auction.highestBidderId && auction.highestBidderId === participantId) {
        return { status: 400, error: 'You are already the highest bidder. Wait for another team to outbid you.' };
      }

      // Always calculate the next bid on the backend so rapid back-to-back taps never collide
      const increment = auction.highestBidderId ? getBidIncrement(auction.currentBid) : 0;
      const bidAmount = Number((auction.currentBid + increment).toFixed(2));

      if (bidAmount > participant.remainingBudget) {
        return { status: 400, error: `Insufficient budget (remaining ₹${participant.remainingBudget.toFixed(2)} Cr).` };
      }

      const timerSeconds = tournament.auctionTimerSeconds === 5 ? 5 : 10;
      const nextEndsMs = Date.now() + timerSeconds * 1000;
      auction.currentBid = bidAmount;
      auction.highestBidderId = participantId;
      auction.highestBidderName = participant.displayName;
      auction.timerEndsAt = new Date(nextEndsMs);
      auction.bidHistory.unshift({
        participantId,
        displayName: participant.displayName,
        amount: bidAmount,
        timestamp: new Date(),
      });
      if (auction.bidHistory.length > 20) auction.bidHistory = auction.bidHistory.slice(0, 20);
      await auction.save();

      const io = req.app.get('io');
      scheduleAutoSell(io, roomCode, timerSeconds, auction.currentPlayerId, nextEndsMs);
      await emitRoomUpdate(req, roomCode);
      return { status: 200, data: { auction, timerSeconds, increment, bidAmount } };
    });

    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/trades (Propose player-only, money-only, or player+money trade)
router.post('/:roomCode/trades', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const {
      fromParticipantId,
      toParticipantId,
      offerPlayerIds = [],
      requestPlayerIds = [],
      offerCash = 0,
      requestCash = 0,
    } = req.body;

    if (!fromParticipantId || !toParticipantId || fromParticipantId === toParticipantId) {
      return res.status(400).json({ error: 'Select a valid team to trade with.' });
    }

    const cleanOfferCash = Math.max(0, Number(Number(offerCash || 0).toFixed(2)));
    const cleanRequestCash = Math.max(0, Number(Number(requestCash || 0).toFixed(2)));
    const cleanOfferIds = [...new Set(Array.isArray(offerPlayerIds) ? offerPlayerIds : [])];
    const cleanRequestIds = [...new Set(Array.isArray(requestPlayerIds) ? requestPlayerIds : [])];

    if (
      cleanOfferIds.length === 0 &&
      cleanRequestIds.length === 0 &&
      cleanOfferCash === 0 &&
      cleanRequestCash === 0
    ) {
      return res.status(400).json({ error: 'Add at least one player or cash amount to propose a trade.' });
    }

    const [auction, fromP, toP, fromTeam, toTeam] = await Promise.all([
      Auction.findOne({ roomCode }),
      TournamentParticipant.findOne({ roomCode, participantId: fromParticipantId }),
      TournamentParticipant.findOne({ roomCode, participantId: toParticipantId }),
      FantasyTeam.findOne({ roomCode, participantId: fromParticipantId }),
      FantasyTeam.findOne({ roomCode, participantId: toParticipantId }),
    ]);

    if (!auction || !fromP || !toP || !fromTeam || !toTeam) {
      return res.status(404).json({ error: 'Auction or teams not found.' });
    }

    const offerEntries = cleanOfferIds.map((id) => fromTeam.players.find((p) => p.playerId === id)).filter(Boolean);
    const requestEntries = cleanRequestIds.map((id) => toTeam.players.find((p) => p.playerId === id)).filter(Boolean);

    if (offerEntries.length !== cleanOfferIds.length) {
      return res.status(400).json({ error: 'You can only offer players currently in your squad.' });
    }
    if (requestEntries.length !== cleanRequestIds.length) {
      return res.status(400).json({ error: 'Requested players are not in the target team.' });
    }
    if (cleanOfferCash > fromP.remainingBudget) {
      return res.status(400).json({ error: `Insufficient purse to offer ₹${cleanOfferCash.toFixed(2)} Cr.` });
    }
    if (cleanRequestCash > toP.remainingBudget) {
      return res.status(400).json({ error: `${toP.teamName} only has ₹${toP.remainingBudget.toFixed(2)} Cr remaining.` });
    }

    const newFromCount = fromTeam.players.length - offerEntries.length + requestEntries.length;
    const newToCount = toTeam.players.length - requestEntries.length + offerEntries.length;
    if (newFromCount > 24 || newToCount > 24) {
      return res.status(400).json({ error: 'Trade would exceed the 24-player squad limit.' });
    }

    const trade = {
      id: uuidv4(),
      fromParticipantId,
      fromDisplayName: fromP.displayName,
      fromTeamName: fromP.teamName,
      toParticipantId,
      toDisplayName: toP.displayName,
      toTeamName: toP.teamName,
      offerPlayerIds: cleanOfferIds,
      offerPlayerNames: offerEntries.map((p) => p.name),
      requestPlayerIds: cleanRequestIds,
      requestPlayerNames: requestEntries.map((p) => p.name),
      offerCash: cleanOfferCash,
      requestCash: cleanRequestCash,
      status: 'pending',
      createdAt: new Date(),
    };

    auction.trades.unshift(trade);
    if (auction.trades.length > 40) auction.trades = auction.trades.slice(0, 40);

    const sysMsg = {
      id: uuidv4(),
      participantId: 'system',
      displayName: 'Trade Desk',
      teamName: '',
      kind: 'system',
      content: `TRADE OFFER: ${fromP.teamName} sent a proposal to ${toP.teamName}`,
      timestamp: new Date(),
    };
    auction.chatMessages.push(sysMsg);
    if (auction.chatMessages.length > 80) auction.chatMessages = auction.chatMessages.slice(-80);
    await auction.save();

    const io = req.app.get('io');
    if (io) io.to(roomCode).emit('auction:chat:message', sysMsg);
    await emitRoomUpdate(req, roomCode);
    res.status(201).json({ trade });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/trades/:tradeId/respond (accept / reject / cancel)
router.post('/:roomCode/trades/:tradeId/respond', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const { tradeId } = req.params;
    const { participantId, action } = req.body;

    if (!['accept', 'reject', 'cancel'].includes(action)) {
      return res.status(400).json({ error: 'Invalid trade action.' });
    }

    const auction = await Auction.findOne({ roomCode });
    if (!auction) return res.status(404).json({ error: 'Auction not found.' });

    const trade = auction.trades.find((t) => t.id === tradeId);
    if (!trade || trade.status !== 'pending') {
      return res.status(404).json({ error: 'Pending trade not found.' });
    }

    if (action === 'cancel') {
      if (trade.fromParticipantId !== participantId) {
        return res.status(403).json({ error: 'Only the sender can cancel this trade.' });
      }
      trade.status = 'cancelled';
      await auction.save();
      await emitRoomUpdate(req, roomCode);
      return res.json({ trade });
    }

    if (trade.toParticipantId !== participantId) {
      return res.status(403).json({ error: 'Only the receiving team can accept or reject this trade.' });
    }

    if (action === 'reject') {
      trade.status = 'rejected';
      await auction.save();
      await emitRoomUpdate(req, roomCode);
      return res.json({ trade });
    }

    // Execute trade atomically
    const [fromP, toP, fromTeam, toTeam] = await Promise.all([
      TournamentParticipant.findOne({ roomCode, participantId: trade.fromParticipantId }),
      TournamentParticipant.findOne({ roomCode, participantId: trade.toParticipantId }),
      FantasyTeam.findOne({ roomCode, participantId: trade.fromParticipantId }),
      FantasyTeam.findOne({ roomCode, participantId: trade.toParticipantId }),
    ]);

    if (!fromP || !toP || !fromTeam || !toTeam) {
      return res.status(404).json({ error: 'One of the teams no longer exists.' });
    }

    const offerEntries = trade.offerPlayerIds.map((id) => fromTeam.players.find((p) => p.playerId === id)).filter(Boolean);
    const requestEntries = trade.requestPlayerIds.map((id) => toTeam.players.find((p) => p.playerId === id)).filter(Boolean);

    if (offerEntries.length !== trade.offerPlayerIds.length || requestEntries.length !== trade.requestPlayerIds.length) {
      trade.status = 'cancelled';
      await auction.save();
      return res.status(409).json({ error: 'Trade cancelled: one or more players are no longer in those squads.' });
    }

    const netFromCash = trade.requestCash - trade.offerCash;
    const netToCash = trade.offerCash - trade.requestCash;
    if (fromP.remainingBudget + netFromCash < 0 || toP.remainingBudget + netToCash < 0) {
      return res.status(400).json({ error: 'Insufficient purse to complete this trade.' });
    }

    // Transfer cash
    fromP.remainingBudget = Number((fromP.remainingBudget + netFromCash).toFixed(2));
    toP.remainingBudget = Number((toP.remainingBudget + netToCash).toFixed(2));

    // Swap players
    const offerSet = new Set(trade.offerPlayerIds);
    const requestSet = new Set(trade.requestPlayerIds);
    fromTeam.players = [
      ...fromTeam.players.filter((p) => !offerSet.has(p.playerId)),
      ...requestEntries,
    ];
    toTeam.players = [
      ...toTeam.players.filter((p) => !requestSet.has(p.playerId)),
      ...offerEntries,
    ];

    // Update C/VC if traded away
    if (offerSet.has(fromTeam.captainId)) fromTeam.captainId = fromTeam.players[0]?.playerId || null;
    if (offerSet.has(fromTeam.viceCaptainId)) fromTeam.viceCaptainId = fromTeam.players[1]?.playerId || null;
    if (requestSet.has(toTeam.captainId)) toTeam.captainId = toTeam.players[0]?.playerId || null;
    if (requestSet.has(toTeam.viceCaptainId)) toTeam.viceCaptainId = toTeam.players[1]?.playerId || null;

    await Promise.all([fromP.save(), toP.save(), fromTeam.save(), toTeam.save()]);

    trade.status = 'accepted';
    const sysMsg = {
      id: uuidv4(),
      participantId: 'system',
      displayName: 'Trade Desk',
      teamName: '',
      kind: 'system',
      content: `TRADE DONE! ${fromP.teamName} ↔ ${toP.teamName} completed!`,
      timestamp: new Date(),
    };
    auction.chatMessages.push(sysMsg);
    if (auction.chatMessages.length > 80) auction.chatMessages = auction.chatMessages.slice(-80);
    await auction.save();

    const io = req.app.get('io');
    if (io) io.to(roomCode).emit('auction:chat:message', sysMsg);
    await emitRoomUpdate(req, roomCode);
    res.json({ trade });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/auction/pause (Host pauses anytime mid-auction)
router.post('/:roomCode/auction/pause', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const { participantId } = req.body;
    const tournament = await Tournament.findOne({ roomCode });
    const auction = await Auction.findOne({ roomCode });
    if (!tournament || !auction) return res.status(404).json({ error: 'Auction not found.' });
    if (tournament.hostParticipantId !== participantId) {
      return res.status(403).json({ error: 'Only the host can pause the auction.' });
    }
    if (auction.status !== 'live') {
      return res.status(400).json({ error: 'Auction is not currently running.' });
    }

    clearAuctionTimer(roomCode);
    const remMs = auction.timerEndsAt
      ? Math.max(1000, new Date(auction.timerEndsAt).getTime() - Date.now())
      : (auction.highestBidderId ? tournament.auctionTimerSeconds : tournament.auctionOpeningTimerSeconds) * 1000;

    auction.status = 'paused';
    auction.remainingTimeMs = remMs;
    auction.timerEndsAt = null;

    const sysMsg = {
      id: uuidv4(),
      participantId: 'system',
      displayName: 'Auctioneer',
      teamName: '',
      kind: 'system',
      content: 'Auction PAUSED by the host.',
      timestamp: new Date(),
    };
    auction.chatMessages.push(sysMsg);
    if (auction.chatMessages.length > 80) auction.chatMessages = auction.chatMessages.slice(-80);
    await auction.save();

    const io = req.app.get('io');
    if (io) io.to(roomCode).emit('auction:chat:message', sysMsg);
    await emitRoomUpdate(req, roomCode);
    res.json({ auction });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/auction/resume (Host resumes from saved remaining time)
router.post('/:roomCode/auction/resume', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const { participantId } = req.body;
    const tournament = await Tournament.findOne({ roomCode });
    const auction = await Auction.findOne({ roomCode });
    if (!tournament || !auction) return res.status(404).json({ error: 'Auction not found.' });
    if (tournament.hostParticipantId !== participantId) {
      return res.status(403).json({ error: 'Only the host can resume the auction.' });
    }
    if (auction.status !== 'paused') {
      return res.status(400).json({ error: 'Auction is not paused.' });
    }

    const fallbackSecs = auction.highestBidderId
      ? tournament.auctionTimerSeconds
      : tournament.auctionOpeningTimerSeconds;
    const remMs = auction.remainingTimeMs > 0 ? auction.remainingTimeMs : (fallbackSecs || 10) * 1000;

    const resumeEndsMs = Date.now() + remMs;
    auction.status = 'live';
    auction.timerEndsAt = new Date(resumeEndsMs);
    auction.remainingTimeMs = 0;

    const sysMsg = {
      id: uuidv4(),
      participantId: 'system',
      displayName: 'Auctioneer',
      teamName: '',
      kind: 'system',
      content: 'Auction RESUMED by the host.',
      timestamp: new Date(),
    };
    auction.chatMessages.push(sysMsg);
    if (auction.chatMessages.length > 80) auction.chatMessages = auction.chatMessages.slice(-80);
    await auction.save();

    const io = req.app.get('io');
    if (io) {
      io.to(roomCode).emit('auction:chat:message', sysMsg);
      scheduleAutoSell(io, roomCode, remMs / 1000, auction.currentPlayerId, resumeEndsMs);
    }
    await emitRoomUpdate(req, roomCode);
    res.json({ auction });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/auction/sell (Host sells/passes current player immediately)
router.post('/:roomCode/auction/sell', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const { participantId } = req.body;
    const tournament = await Tournament.findOne({ roomCode });
    if (!tournament) return res.status(404).json({ error: 'Auction not found.' });
    if (tournament.hostParticipantId !== participantId) {
      return res.status(403).json({ error: 'Only the host can close a lot.' });
    }

    const io = req.app.get('io');
    const auction = await finalizeAuctionLot(io, roomCode);
    res.json({ auction });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/auto-fill-teams (Handy helper for testing or quick start)
router.post('/:roomCode/auto-fill-teams', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const { participantId } = req.body;
    const tournament = await Tournament.findOne({ roomCode });
    if (!tournament) return res.status(404).json({ error: 'Tournament not found.' });
    if (tournament.hostParticipantId !== participantId) {
      return res.status(403).json({ error: 'Only the host can auto-fill remaining spots.' });
    }

    const teams = await FantasyTeam.find({ roomCode });
    const usedIds = new Set();
    if (tournament.selectionMode !== 'free') {
      for (const t of teams) for (const p of t.players) usedIds.add(p.playerId);
    }

    const allPlayers = await Player.find({}).sort({ overallRating: -1 }).lean();

    for (const team of teams) {
      const pickUnique = (predicate) => {
        const idx = allPlayers.findIndex((p) => {
          if (tournament.selectionMode !== 'free' && usedIds.has(p.playerId)) return false;
          if (team.players.some((tp) => tp.playerId === p.playerId)) return false;
          const overseasCount = team.players.filter((tp) => tp.isOverseas).length;
          if (p.isOverseas && overseasCount >= 4) return false;
          return predicate(p);
        });
        if (idx === -1) return null;
        const p = allPlayers[idx];
        usedIds.add(p.playerId);
        return p;
      };

      // Ensure at least 1 WK
      if (team.players.filter((p) => p.role === 'WK').length < 1) {
        const wk = pickUnique((p) => p.role === 'WK');
        if (wk) team.players.push(buildSquadEntry(wk, tournament.ratingMode, wk.basePrice, team.players.length + 1));
      }
      // Ensure at least 5 bowling options (BOWL/AR)
      while (team.players.filter((p) => p.role === 'BOWL' || p.role === 'AR').length < 5 && team.players.length < 11) {
        const bw = pickUnique((p) => p.role === 'BOWL' || p.role === 'AR');
        if (!bw) break;
        team.players.push(buildSquadEntry(bw, tournament.ratingMode, bw.basePrice, team.players.length + 1));
      }
      // Ensure at least 5 batting options (BAT/WK/AR)
      while (team.players.filter((p) => ['BAT', 'WK', 'AR'].includes(p.role)).length < 5 && team.players.length < 11) {
        const bt = pickUnique((p) => ['BAT', 'WK', 'AR'].includes(p.role));
        if (!bt) break;
        team.players.push(buildSquadEntry(bt, tournament.ratingMode, bt.basePrice, team.players.length + 1));
      }
      // Fill up to 11
      while (team.players.length < 11) {
        const anyP = pickUnique(() => true);
        if (!anyP) break;
        team.players.push(buildSquadEntry(anyP, tournament.ratingMode, anyP.basePrice, team.players.length + 1));
      }

      if (!team.captainId && team.players[0]) team.captainId = team.players[0].playerId;
      if (!team.viceCaptainId && team.players[1]) team.viceCaptainId = team.players[1].playerId;

      const validation = validateFantasyTeam({
        players: team.players,
        captainId: team.captainId,
        viceCaptainId: team.viceCaptainId,
      });
      team.isValid = validation.isValid;
      team.validationErrors = validation.errors;
      await team.save();
    }

    await emitRoomUpdate(req, roomCode);
    const state = await getRoomState(roomCode);
    res.json(state);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/start-league (Host starts round-robin)
router.post('/:roomCode/start-league', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const { participantId } = req.body;
    const tournament = await Tournament.findOne({ roomCode });
    if (!tournament) return res.status(404).json({ error: 'Tournament not found.' });
    if (tournament.hostParticipantId !== participantId) {
      return res.status(403).json({ error: 'Only the host can start the league.' });
    }

    const teams = await FantasyTeam.find({ roomCode });
    for (const t of teams) {
      const v = validateFantasyTeam({ players: t.players, captainId: t.captainId, viceCaptainId: t.viceCaptainId });
      if (!v.isValid) {
        return res.status(400).json({
          error: `Team "${t.teamName}" is incomplete: ${v.errors[0]}`,
        });
      }
      t.isLocked = true;
      t.isValid = true;
      t.validationErrors = [];
      await t.save();
    }

    await initializeTournamentFixturesAndStandings(tournament, teams);
    tournament.status = 'league';
    await tournament.save();

    await emitRoomUpdate(req, roomCode);
    const state = await getRoomState(roomCode);
    res.json(state);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/matches/:matchId/simulate
router.post('/:roomCode/matches/:matchId/simulate', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const tournament = await Tournament.findOne({ roomCode });
    const match = await Match.findOne({ _id: req.params.matchId, roomCode });
    if (!tournament || !match) return res.status(404).json({ error: 'Match not found.' });
    if (match.status === 'completed') return res.status(400).json({ error: 'Match is already completed.' });
    if (!match.teamA.participantId || !match.teamB.participantId) {
      return res.status(400).json({ error: 'Teams for this playoff match are not decided yet.' });
    }

    await runMatchSimulation(match, tournament);
    await emitRoomUpdate(req, roomCode);
    const state = await getRoomState(roomCode);
    res.json({ match, state });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/simulate-all-league
router.post('/:roomCode/simulate-all-league', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const tournament = await Tournament.findOne({ roomCode });
    if (!tournament) return res.status(404).json({ error: 'Tournament not found.' });

    const scheduled = await Match.find({ roomCode, stage: 'league', status: 'scheduled' }).sort({ matchNumber: 1 });
    for (const m of scheduled) {
      await runMatchSimulation(m, tournament);
    }

    await emitRoomUpdate(req, roomCode);
    const state = await getRoomState(roomCode);
    res.json({ simulated: scheduled.length, state });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tournaments/:roomCode/start-playoffs
router.post('/:roomCode/start-playoffs', async (req, res) => {
  try {
    const roomCode = cleanCode(req.params.roomCode);
    const tournament = await Tournament.findOne({ roomCode });
    if (!tournament) return res.status(404).json({ error: 'Tournament not found.' });

    const remaining = await Match.countDocuments({ roomCode, stage: 'league', status: 'scheduled' });
    if (remaining > 0) {
      return res.status(400).json({ error: `Complete all league matches first (${remaining} remaining).` });
    }

    await generatePlayoffFixtures(tournament);
    tournament.status = 'playoffs';
    await tournament.save();

    await emitRoomUpdate(req, roomCode);
    const state = await getRoomState(roomCode);
    res.json(state);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

