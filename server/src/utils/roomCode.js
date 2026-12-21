import { Tournament } from '../models/Tournament.js';

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomRoomCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return code;
}

export async function generateUniqueRoomCode(maxAttempts = 20) {
  for (let i = 0; i < maxAttempts; i++) {
    const code = randomRoomCode(6);
    const exists = await Tournament.exists({ roomCode: code });
    if (!exists) return code;
  }
  return randomRoomCode(8);
}

