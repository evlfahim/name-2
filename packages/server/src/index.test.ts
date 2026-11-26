import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { io as ioc, Socket } from 'socket.io-client';
import { createGameServer } from './index.js';

let server: ReturnType<typeof createGameServer>;
let port: number;
let clients: Socket[] = [];

function connect(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = ioc(`http://127.0.0.1:${port}`, { transports: ['websocket'] });
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
    clients.push(s);
  });
}

function waitFor(socket: Socket, event: string, timeout = 3000): Promise<any> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), timeout);
    socket.once(event, (data: any) => { clearTimeout(t); resolve(data); });
  });
}

beforeAll(async () => {
  server = createGameServer();
  await new Promise<void>((resolve) => {
    server.httpServer.listen(0, () => resolve());
  });
  port = (server.httpServer.address() as any).port;
});

afterAll(async () => {
  for (const c of clients) c.disconnect();
  server.manager.destroy();
  await new Promise((r) => server.httpServer.close(r));
});

describe('server integration', () => {
  it('two clients join, start, draw, guess, and score', async () => {
    const a = await connect();
    const b = await connect();

    const joinedA = waitFor(a, 'room:joined');
    a.emit('room:join', { code: 'TEST1', name: 'Alice', totalRounds: 2 });
    const ja = await joinedA;
    expect(ja.playerId).toBeTruthy();
    expect(ja.resync.phase).toBe('lobby');

    const joinedB = waitFor(b, 'room:joined');
    b.emit('room:join', { code: 'TEST1', name: 'Bob', totalRounds: 2 });
    const jb = await joinedB;
    expect(jb.resync.players.length).toBe(2);

    // start game (Alice is drawer)
    const startedA = waitFor(a, 'game:started');
    const startedB = waitFor(b, 'game:started');
    a.emit('room:start', { code: 'TEST1' });
    const [sa, sb] = await Promise.all([startedA, startedB]);
    expect(sa.prompt).toBeTruthy();
    expect(sb.prompt).toBeNull();
    expect(sa.drawerId).toBe(ja.playerId);

    // Alice draws a stroke
    const strokeSeen = waitFor(b, 'stroke:batch');
    a.emit('stroke:batch', { code: 'TEST1', strokes: [{ id: 's1', playerId: ja.playerId, color: '#000', width: 4, points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] }] });
    const sbStrokes = await strokeSeen;
    expect(sbStrokes.strokes.length).toBe(1);

    // Bob guesses correctly (prompt is known to Alice only; Bob doesn't know it).
    // Bob guesses wrong first — should not score.
    const chatSeen = waitFor(a, 'chat:message');
    b.emit('guess:submit', { code: 'TEST1', text: 'definitely-wrong-guess' });
    await chatSeen;

    // Alice tells Bob the prompt via chat; Bob guesses correctly using it
    const prompt = sa.prompt;
    const correctSeen = waitFor(a, 'guess:correct');
    b.emit('guess:submit', { code: 'TEST1', text: prompt });
    const gc = await correctSeen;
    expect(gc.playerId).toBe(jb.playerId);
    expect(gc.points).toBeGreaterThan(0);

    // leaderboard visible in room:update
    const updateSeen = waitFor(a, 'room:update');
    b.emit('chat:message', { code: 'TEST1', text: 'nice!' });
    const upd = await updateSeen;
    expect(upd.leaderboard.length).toBe(2);
  });

  it('late joiner receives resync with strokes', async () => {
    const c = await connect();
    const joined = waitFor(c, 'room:joined');
    c.emit('room:join', { code: 'TEST1', name: 'Carol' });
    const j = await joined;
    expect(j.resync.strokes.length).toBeGreaterThan(0);
    expect(j.resync.prompt).toBeNull(); // Carol is not drawer
  });
});
