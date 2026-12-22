import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';
import { connectDatabase } from './config/db.js';
import { Player } from './models/Player.js';
import { buildDemoPlayers } from './data/demoPlayers.js';
import playersRouter from './routes/players.js';
import tournamentsRouter, { clearAuctionTimer } from './routes/tournaments.js';
import matchesRouter from './routes/matches.js';
import { registerSocketHandlers } from './sockets/socketHandler.js';
import { startInactiveRoomCleanup } from './utils/roomCleanup.js';

const PORT = Number(process.env.PORT) || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

async function bootstrap() {
  await connectDatabase();

  // Auto-seed / sync clearly marked demo IPL dataset on startup
  if (process.env.SKIP_DEMO_SEED !== 'true') {
    const demo = buildDemoPlayers();
    const ops = demo.map((p) => ({
      updateOne: {
        filter: { playerId: p.playerId },
        update: { $setOnInsert: p },
        upsert: true,
      },
    }));
    const result = await Player.bulkWrite(ops);
    if (result.upsertedCount > 0) {
      console.log(`[Seed] Added ${result.upsertedCount} DEMO IPL players (${demo.length} total in seed pool, marked isDemo: true).`);
    }
  }

  const app = express();
  app.use(cors({ origin: CLIENT_ORIGIN === '*' ? true : [CLIENT_ORIGIN, 'http://127.0.0.1:5173'], credentials: true }));
  app.use(express.json({ limit: '5mb' }));

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: CLIENT_ORIGIN === '*' ? true : [CLIENT_ORIGIN, 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST', 'PUT'],
    },
  });
  app.set('io', io);
  registerSocketHandlers(io);
  startInactiveRoomCleanup(io, clearAuctionTimer);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'ipl-fantasy-simulator', timestamp: new Date().toISOString() });
  });

  app.use('/api/players', playersRouter);
  app.use('/api/tournaments', tournamentsRouter);
  app.use('/api/matches', matchesRouter);

  server.listen(PORT, () => {
    console.log(`[Server] Dream Cricket API running on http://localhost:${PORT}`);
  });
}

process.on('unhandledRejection', (err) => {
  console.error('[UnhandledRejection]', err?.message || err);
});

bootstrap().catch((err) => {
  console.error('[Fatal]', err);
  process.exit(1);
});

