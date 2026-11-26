import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { RoomManager } from './rooms.js';
import { GameHistoryStore } from './persistence.js';
import { getLeaderboard } from 'drawtogether-core';

export function createGameServer(opts: { dbPath?: string } = {}) {
  const historyStore = opts.dbPath ? new GameHistoryStore(opts.dbPath) : null;
  const app = express();
  app.use(express.json());
  app.get('/health', (_req, res) => res.json({ ok: true, service: 'drawtogether' }));
  app.get('/history', (_req, res) => {
    if (!historyStore) return res.json({ enabled: false, games: [] });
    res.json({ enabled: true, games: historyStore.list(20) });
  });

  const httpServer = createServer(app);
  const io = new Server(httpServer, { cors: { origin: '*' } });

  const manager = new RoomManager({
    historyStore,
    onRoomUpdate: (code, ctx) => {
      io.to(code).emit('room:update', deltaPayload(ctx));
    },
    onRoundEnd: (code, ctx) => {
      io.to(code).emit('round:end', {
        code,
        round: ctx.state.round,
        phase: ctx.state.phase,
        leaderboard: getLeaderboardSafe(ctx)
      });
    }
  });

  function getLeaderboardSafe(ctx: any) {
    return getLeaderboard(ctx.state);
  }

  const CODE_RE = /^[A-Z0-9]{4,8}$/;

  function emitError(socket: any, message: string) {
    socket.emit('error', { message });
  }

  function isHost(code: string, playerId: string): boolean {
    const ctx = manager.get(code);
    return !!ctx && ctx.state.players[0]?.id === playerId;
  }

  io.on('connection', (socket) => {
    socket.on('ping', () => socket.emit('pong'));

    socket.on('room:join', ({ code, name, totalRounds }: { code: string; name: string; totalRounds?: number }) => {
      const cleanCode = typeof code === 'string' ? code.trim().toUpperCase() : '';
      const cleanName = typeof name === 'string' ? name.trim() : '';
      if (!CODE_RE.test(cleanCode)) return emitError(socket, 'Invalid room code');
      if (!cleanName) return emitError(socket, 'Name is required');
      if (cleanName.length > 24) return emitError(socket, 'Name too long (max 24 chars)');
      if (totalRounds !== undefined && (!Number.isInteger(totalRounds) || totalRounds < 1 || totalRounds > 10)) {
        return emitError(socket, 'Round count must be between 1 and 10');
      }
      const ctx = manager.join(cleanCode, socket.id, cleanName, totalRounds);
      socket.join(cleanCode);
      const resync = manager.resync(cleanCode, socket.id);
      if (resync) {
        const ctx2 = manager.get(cleanCode);
        resync.roundEndsAt = ctx2 && ctx2.state.phase === 'playing' && ctx2.roundStartedAt
          ? ctx2.roundStartedAt + 60000
          : null;
      }
      socket.emit('room:joined', {
        code: cleanCode,
        playerId: socket.id,
        resync
      });
      // broadcast updated lobby
      socket.to(cleanCode).emit('room:update', lobbyPayload(ctx));
    });

    socket.on('room:start', ({ code }: { code: string }) => {
      if (!isHost(code, socket.id)) return emitError(socket, 'Only the host can start the game');
      const ctx = manager.start(code);
      if (!ctx) return;
      // send prompt only to drawer
      for (const p of ctx.state.players) {
        const isDrawer = p.id === ctx.state.drawerId;
        io.to(p.id).emit('game:started', {
          code,
          round: ctx.state.round,
          totalRounds: ctx.state.totalRounds,
          drawerId: ctx.state.drawerId,
          prompt: isDrawer ? ctx.state.prompt : null,
          roundSeconds: 60,
          roundEndsAt: ctx.roundStartedAt + 60000
        });
      }
      io.to(code).emit('room:update', lobbyPayload(ctx));
    });

    socket.on('stroke:batch', ({ code, strokes }: { code: string; strokes: any[] }) => {
      const before = manager.get(code)?.state.strokes.length ?? 0;
      const ctx = manager.addStrokes(code, socket.id, strokes ?? []);
      if (!ctx) return;
      const added = ctx.state.strokes.slice(before);
      if (added.length) socket.to(code).emit('stroke:batch', { code, strokes: added });
    });

    socket.on('stroke:undo', ({ code }: { code: string }) => {
      const before = manager.get(code)?.state.strokes ?? [];
      const ctx = manager.undo(code, socket.id);
      if (!ctx) return;
      const after = ctx.state.strokes;
      const removedIds = before.filter(st => !after.some(a => a.id === st.id)).map(st => st.id);
      io.to(code).emit('strokes:cleared', { code, removedIds });
    });

    socket.on('stroke:clear', ({ code }: { code: string }) => {
      const ctx = manager.clear(code, socket.id);
      if (!ctx) return;
      io.to(code).emit('strokes:cleared', { code, cleared: true });
    });

    socket.on('chat:message', ({ code, text }: { code: string; text: string }) => {
      const res = manager.chat(code, socket.id, text);
      if (!res || !res.message) return;
      io.to(code).emit('chat:message', res.message);
      io.to(code).emit('room:update', lobbyPayload(res.ctx));
    });

    socket.on('guess:submit', ({ code, text }: { code: string; text: string }) => {
      const res = manager.guess(code, socket.id, text);
      if (!res) return;
      if (res.message) io.to(code).emit('chat:message', res.message);
      if (res.correct) {
        io.to(code).emit('guess:correct', { code, playerId: socket.id, points: res.points, scores: res.ctx.state.scores });
      }
      io.to(code).emit('room:update', lobbyPayload(res.ctx));
    });

    socket.on('round:next', ({ code }: { code: string }) => {
      if (!isHost(code, socket.id)) return emitError(socket, 'Only the host can advance rounds');
      const ctx = manager.nextRound(code);
      if (!ctx) return;
      if (ctx.state.phase === 'playing') {
        for (const p of ctx.state.players) {
          const isDrawer = p.id === ctx.state.drawerId;
          io.to(p.id).emit('game:started', {
            code,
            round: ctx.state.round,
            totalRounds: ctx.state.totalRounds,
            drawerId: ctx.state.drawerId,
            prompt: isDrawer ? ctx.state.prompt : null,
            roundSeconds: 60,
            roundEndsAt: ctx.roundStartedAt + 60000
          });
        }
      }
      io.to(code).emit('room:update', lobbyPayload(ctx));
    });

    socket.on('game:reset', ({ code }: { code: string }) => {
      if (!isHost(code, socket.id)) return emitError(socket, 'Only the host can reset the game');
      const ctx = manager.resetToLobby(code);
      if (!ctx) return;
      io.to(code).emit('room:update', lobbyPayload(ctx));
    });

    socket.on('disconnect', () => {
      const code = manager.findRoomForPlayer(socket.id);
      if (code) {
        manager.setConnected(code, socket.id, false);
        const ctx = manager.get(code);
        if (ctx) io.to(code).emit('room:update', lobbyPayload(ctx));
      }
    });
  });

  function deltaPayload(ctx: any) {
    // Deltas only: chat and strokes are sent via dedicated events (chat:message, stroke:batch, strokes:cleared)
    return {
      code: ctx.state.code,
      phase: ctx.state.phase,
      round: ctx.state.round,
      totalRounds: ctx.state.totalRounds,
      drawerId: ctx.state.drawerId,
      players: ctx.state.players,
      scores: ctx.state.scores,
      guessedIds: ctx.state.guessedIds,
      leaderboard: getLeaderboardSafe(ctx)
    };
  }

  const lobbyPayload = deltaPayload;

  return { app, httpServer, io, manager, historyStore };
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  const port = Number(process.env.PORT ?? 4000);
  const { httpServer } = createGameServer({ dbPath: process.env.DRAWTOGETHER_DB });
  httpServer.listen(port, () => console.log(`DrawTogether server on :${port}`));
}
