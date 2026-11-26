/**
 * Committed end-to-end integration check: boots the real server, connects two
 * simulated clients, and verifies join -> draw -> guess -> scoring -> leaderboard.
 * Run with: npm run e2e
 */
import { io, Socket } from 'socket.io-client';
import { createGameServer } from '../packages/server/src/index.ts';

const TIMEOUT = 8000;

function waitFor(socket: Socket, event: string, pred: (d: any) => boolean = () => true): Promise<any> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), TIMEOUT);
    const handler = (d: any) => {
      if (!pred(d)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(d);
    };
    socket.on(event, handler);
  });
}

function connect(port: number): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = io(`http://127.0.0.1:${port}`, { transports: ['websocket'] });
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
  });
}

async function main() {
  const { httpServer, io: serverIo, manager } = createGameServer();
  await new Promise<void>(r => httpServer.listen(0, '127.0.0.1', r));
  const port = (httpServer.address() as any).port;
  console.log(`e2e server on :${port}`);

  const alice = await connect(port); // host / drawer candidate
  const bob = await connect(port);
  const code = 'E2E' + Math.random().toString(36).slice(2, 6).toUpperCase();

  // Join
  const aliceJoined = waitFor(alice, 'room:joined');
  alice.emit('room:join', { code, name: 'Alice', totalRounds: 1 });
  const aliceJoin = await aliceJoined;
  if (!aliceJoin.playerId) throw new Error('Alice did not get a playerId');

  const bobJoined = waitFor(bob, 'room:joined');
  bob.emit('room:join', { code, name: 'Bob' });
  const bobJoin = await bobJoined;

  // Host starts
  const aliceStarted = waitFor(alice, 'game:started');
  const bobStarted = waitFor(bob, 'game:started');
  alice.emit('room:start', { code });
  const [aStart, bStart] = await Promise.all([aliceStarted, bobStarted]);
  const drawerIsAlice = aStart.drawerId === aliceJoin.playerId;
  const drawer = drawerIsAlice ? alice : bob;
  const guesser = drawerIsAlice ? bob : alice;
  const drawerStart = drawerIsAlice ? aStart : bStart;
  const prompt = drawerStart.prompt;
  if (!prompt) throw new Error('Drawer did not receive a prompt');
  console.log(`game started: round ${aStart.round}, drawer=${drawerIsAlice ? 'Alice' : 'Bob'}, prompt="${prompt}"`);

  // Drawing: drawer sends a stroke, guesser receives it
  const stroke = { id: 's1', playerId: drawerIsAlice ? aliceJoin.playerId : bobJoin.playerId, color: '#000', width: 4, points: [{ x: 1, y: 1 }, { x: 50, y: 50 }] };
  const strokeSeen = waitFor(guesser, 'stroke:batch', d => d.strokes?.some((s: any) => s.id === 's1'));
  drawer.emit('stroke:batch', { code, strokes: [stroke] });
  await strokeSeen;
  console.log('stroke synced to guesser');

  // Guessing: guesser submits correct prompt (round:end fires before guess:correct)
  const roundEndPromise = waitFor(guesser, 'round:end');
  const correctSeen = waitFor(guesser, 'guess:correct');
  guesser.emit('guess:submit', { code, text: prompt });
  const correct = await correctSeen;
  if (!(correct.points > 0)) throw new Error(`expected points > 0, got ${correct.points}`);
  console.log(`correct guess scored ${correct.points} points`);

  // Round should end (all guessers guessed) and leaderboard should be present
  const roundEnd = await roundEndPromise;
  if (!Array.isArray(roundEnd.leaderboard) || roundEnd.leaderboard.length !== 2) throw new Error('leaderboard missing on round:end');
  console.log('round ended; leaderboard:', roundEnd.leaderboard.map((p: any) => `${p.name}:${p.score}`).join(', '));

  // Host advances to game-over (1 round)
  const gameOver = waitFor(alice, 'room:update', d => d.phase === 'game-over');
  alice.emit('round:next', { code });
  const final = await gameOver;
  if (final.phase !== 'game-over') throw new Error('expected game-over');
  console.log('game over reached; final leaderboard:', (final.leaderboard ?? []).map((p: any) => `${p.name}:${p.score}`).join(', '));

  alice.disconnect(); bob.disconnect();
  manager.destroy();
  serverIo.close();
  httpServer.close();
  console.log('E2E PASS');
  process.exit(0);
}

main().catch(err => {
  console.error('E2E FAIL:', err.message);
  process.exit(1);
});
