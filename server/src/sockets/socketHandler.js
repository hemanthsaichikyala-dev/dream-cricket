import { v4 as uuidv4 } from 'uuid';
import { TournamentParticipant } from '../models/TournamentParticipant.js';
import { Auction } from '../models/Auction.js';
import { getRoomState } from '../routes/tournaments.js';
import { touchRoomActivity } from '../utils/roomCleanup.js';

export function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    socket.on('room:join', async ({ roomCode, participantId }) => {
      if (!roomCode) return;
      const code = String(roomCode).trim().toUpperCase();
      socket.join(code);
      socket.data.roomCode = code;
      socket.data.participantId = participantId || null;

      if (participantId) {
        await TournamentParticipant.updateOne(
          { roomCode: code, participantId },
          { $set: { isConnected: true, socketId: socket.id } }
        );
      }
      touchRoomActivity(code).catch(() => {});

      const state = await getRoomState(code);
      if (state) {
        io.to(code).emit('room:update', state);
      }
    });

    socket.on('room:leave', async ({ roomCode }) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code) return;
      socket.leave(code);
    });

    // Real-time Auction Chat / Emojis / Stickers (supports GIPHY sticker URLs)
    socket.on('auction:chat', async ({ roomCode, participantId, kind = 'text', content, stickerId = null }) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      const text = String(content || '').trim().slice(0, 500);
      if (!code || !participantId || !text) return;

      const participant = await TournamentParticipant.findOne({ roomCode: code, participantId }).lean();
      if (!participant) return;

      const msg = {
        id: uuidv4(),
        participantId,
        displayName: participant.displayName,
        teamName: participant.teamName || '',
        kind: ['text', 'emoji', 'sticker'].includes(kind) ? kind : 'text',
        content: text,
        stickerId: stickerId || null,
        timestamp: new Date(),
      };

      await Auction.updateOne(
        { roomCode: code },
        {
          $push: {
            chatMessages: {
              $each: [msg],
              $slice: -80,
            },
          },
        }
      );

      touchRoomActivity(code).catch(() => {});
      io.to(code).emit('auction:chat:message', msg);
    });

    socket.on('disconnect', async () => {
      const { roomCode, participantId } = socket.data || {};
      if (roomCode && participantId) {
        await TournamentParticipant.updateOne(
          { roomCode, participantId, socketId: socket.id },
          { $set: { isConnected: false } }
        );
        const state = await getRoomState(roomCode);
        if (state) {
          io.to(roomCode).emit('room:update', state);
        }
      }
    });
  });
}
