import { Tournament } from '../models/Tournament.js';
import { TournamentParticipant } from '../models/TournamentParticipant.js';
import { FantasyTeam } from '../models/FantasyTeam.js';
import { Auction } from '../models/Auction.js';
import { Match } from '../models/Match.js';
import { MatchEvent } from '../models/MatchEvent.js';
import { Scorecard } from '../models/Scorecard.js';
import { TournamentStanding } from '../models/TournamentStanding.js';

const INACTIVITY_LIMIT_MS = 15 * 60 * 1000; // 15 minutes
const SWEEP_INTERVAL_MS = 60 * 1000; // check every 1 minute

export async function touchRoomActivity(roomCode) {
  if (!roomCode) return;
  const code = String(roomCode).trim().toUpperCase();
  await Tournament.updateOne({ roomCode: code }, { $set: { lastActivityAt: new Date() } });
}

export async function deleteRoomCompletely(roomCode, io = null, message = 'Room closed due to 15 minutes of inactivity.', clearTimerFn = null) {
  const code = String(roomCode || '').trim().toUpperCase();
  if (!code) return;

  if (typeof clearTimerFn === 'function') clearTimerFn(code);

  await Promise.all([
    MatchEvent.deleteMany({ roomCode: code }),
    Scorecard.deleteMany({ roomCode: code }),
    Match.deleteMany({ roomCode: code }),
    TournamentStanding.deleteMany({ roomCode: code }),
    Auction.deleteMany({ roomCode: code }),
    FantasyTeam.deleteMany({ roomCode: code }),
    TournamentParticipant.deleteMany({ roomCode: code }),
    Tournament.deleteOne({ roomCode: code }),
  ]);

  if (io) {
    io.to(code).emit('room:disbanded', { roomCode: code, message });
  }
}

export function startInactiveRoomCleanup(io, clearTimerFn = null) {
  const runSweep = async () => {
    try {
      const cutoff = new Date(Date.now() - INACTIVITY_LIMIT_MS);
      const staleRooms = await Tournament.find({
        $or: [
          { lastActivityAt: { $lt: cutoff } },
          { lastActivityAt: { $exists: false }, updatedAt: { $lt: cutoff } },
        ],
      })
        .select('roomCode')
        .lean();

      for (const room of staleRooms) {
        await deleteRoomCompletely(
          room.roomCode,
          io,
          'This room was automatically deleted after 15 minutes of inactivity.',
          clearTimerFn
        );
        console.log(`[Cleanup] Deleted inactive room ${room.roomCode} (>15m idle).`);
      }
    } catch (err) {
      console.error('[Cleanup] Error sweeping inactive rooms:', err.message);
    }
  };

  // Run first check after 30s, then every 60s
  setTimeout(runSweep, 30_000);
  return setInterval(runSweep, SWEEP_INTERVAL_MS);
}
