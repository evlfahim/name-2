import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';

export function createGameServer() {
  const app = express();
  app.get('/health', (_req, res) => res.json({ ok: true, service: 'drawtogether' }));
  const httpServer = createServer(app);
  const io = new Server(httpServer, { cors: { origin: '*' } });
  io.on('connection', (socket) => {
    socket.on('ping', () => socket.emit('pong'));
  });
  return { app, httpServer, io };
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  const port = Number(process.env.PORT ?? 4000);
  const { httpServer } = createGameServer();
  httpServer.listen(port, () => console.log(`DrawTogether server on :${port}`));
}
