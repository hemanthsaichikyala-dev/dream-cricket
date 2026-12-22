import { io } from 'socket.io-client';

const URL = import.meta.env.VITE_API_URL || undefined;

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(URL, {
      autoConnect: true,
      transports: ['websocket', 'polling'],
      extraHeaders: { 'ngrok-skip-browser-warning': 'true' },
    });
  }
  return socket;
}

