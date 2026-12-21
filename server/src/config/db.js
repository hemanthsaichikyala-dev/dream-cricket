import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let memoryServer = null;

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();

  if (uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
      console.log(`[DB] Connected to MongoDB at ${uri.replace(/\/\/.*@/, '//<credentials>@')}`);
      return { mode: 'external' };
    } catch (err) {
      console.warn(`[DB] Failed to connect to MONGODB_URI (${err.message}). Falling back to in-memory MongoDB.`);
    }
  }

  memoryServer = await MongoMemoryServer.create({
    instance: { dbName: 'ipl_fantasy' },
  });
  const memUri = memoryServer.getUri();
  await mongoose.connect(memUri);
  console.log('[DB] Connected to in-memory MongoDB (development mode). Set MONGODB_URI for persistent storage.');
  return { mode: 'memory' };
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

