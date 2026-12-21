import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Player } from '../models/Player.js';
import { buildDemoPlayers } from '../data/demoPlayers.js';

async function run() {
  await connectDatabase();
  const demo = buildDemoPlayers();
  for (const p of demo) {
    await Player.updateOne({ playerId: p.playerId }, { $set: p }, { upsert: true });
  }
  console.log(`Seeded ${demo.length} demo IPL players.`);
  await disconnectDatabase();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

