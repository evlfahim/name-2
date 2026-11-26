import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    const url = import.meta.env.VITE_SERVER_URL ?? undefined;
    socket = io(url, { transports: ['websocket', 'polling'] });
  }
  return socket;
}

export function resetSocket() {
  if (socket) { socket.disconnect(); socket = null; }
}
