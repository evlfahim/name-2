import { describe, it, expect } from 'vitest';
import {
  createRoom, addPlayer, removePlayer, setPlayerConnected, startGame,
  rotateDrawer, endRound, nextRound, resetToLobby, addStroke, undoStroke,
  clearStrokes, addGuess, isRoundComplete, CORE_VERSION, type RoomState
} from './index';

function roomWithPlayers(n: number, totalRounds = 3): RoomState {
  let room = createRoom('TEST', totalRounds);
  for (let i = 1; i <= n; i++) room = addPlayer(room, `p${i}`, `Player${i}`);
  return room;
}

describe('core smoke test', () => {
  it('exposes a version', () => {
    expect(CORE_VERSION).toBeTruthy();
  });

  it('creates a room and adds players', () => {
    let room = createRoom('ABC123', 3);
    expect(room.phase).toBe('lobby');
    room = addPlayer(room, 'p1', 'Ada');
    room = addPlayer(room, 'p2', 'Grace');
    expect(room.players).toHaveLength(2);
    expect(room.scores['p1']).toBe(0);
    room = removePlayer(room, 'p1');
    expect(room.players).toHaveLength(1);
  });
});

describe('lobby -> playing', () => {
  it('requires at least 2 players to start', () => {
    let room = createRoom('T', 3);
    room = addPlayer(room, 'p1', 'A');
    expect(startGame(room).phase).toBe('lobby');
    room = addPlayer(room, 'p2', 'B');
    room = startGame(room, { rng: () => 0 });
    expect(room.phase).toBe('playing');
    expect(room.round).toBe(1);
    expect(room.drawerId).toBe('p1');
    expect(room.prompt).toBeTruthy();
  });

  it('does not restart an in-progress game', () => {
    let room = roomWithPlayers(2);
    room = startGame(room, { rng: () => 0 });
    const again = startGame(room);
    expect(again.phase).toBe('playing');
    expect(again.round).toBe(1);
  });
});

describe('round rotation', () => {
  it('rotates drawer each round and ends after totalRounds', () => {
    let room = roomWithPlayers(3, 2);
    room = startGame(room, { rng: () => 0 });
    expect(room.drawerId).toBe('p1');
    room = endRound(room);
    expect(room.phase).toBe('round-end');
    room = nextRound(room, { rng: () => 0 });
    expect(room.phase).toBe('playing');
    expect(room.round).toBe(2);
    expect(room.drawerId).toBe('p2');
    room = endRound(room);
    room = nextRound(room, { rng: () => 0 });
    expect(room.phase).toBe('game-over');
  });

  it('rotateDrawer wraps around and skips disconnected players', () => {
    let room = roomWithPlayers(3);
    room = startGame(room, { rng: () => 0 });
    room = setPlayerConnected(room, 'p2', false);
    room = rotateDrawer(room);
    expect(room.drawerId).toBe('p3');
    room = rotateDrawer(room);
    expect(room.drawerId).toBe('p1');
  });

  it('removes drawer mid-round and rotates', () => {
    let room = roomWithPlayers(3);
    room = startGame(room, { rng: () => 0 });
    room = removePlayer(room, 'p1');
    expect(room.drawerId).toBe('p2');
    expect(room.phase).toBe('playing');
  });

  it('resets to lobby when all players leave', () => {
    let room = roomWithPlayers(2);
    room = startGame(room, { rng: () => 0 });
    room = removePlayer(room, 'p1');
    room = removePlayer(room, 'p2');
    expect(room.phase).toBe('lobby');
    expect(room.round).toBe(0);
  });
});

describe('strokes', () => {
  it('only drawer can add/undo/clear strokes', () => {
    let room = roomWithPlayers(2);
    room = startGame(room, { rng: () => 0 });
    const stroke = { id: 's1', playerId: 'p2', color: '#000', width: 4, points: [{ x: 1, y: 1 }] };
    expect(addStroke(room, stroke).strokes).toHaveLength(0);
    room = addStroke(room, { ...stroke, playerId: 'p1' });
    expect(room.strokes).toHaveLength(1);
    room = undoStroke(room, 'p1');
    expect(room.strokes).toHaveLength(0);
    room = addStroke(room, { ...stroke, playerId: 'p1' });
    room = clearStrokes(room, 'p1');
    expect(room.strokes).toHaveLength(0);
  });
});

describe('guesses and round completion', () => {
  it('flags correct guesses and detects completion', () => {
    let room = roomWithPlayers(3);
    room = startGame(room, { prompts: ['Cat'], rng: () => 0 });
    expect(room.prompt).toBe('Cat');
    room = addGuess(room, 'p2', 'cat!');
    expect(room.guessedIds).toContain('p2');
    room = addGuess(room, 'p2', 'cat'); // duplicate ignored
    expect(room.guessedIds.filter(g => g === 'p2')).toHaveLength(1);
    expect(isRoundComplete(room)).toBe(false);
    room = addGuess(room, 'p3', 'CAT');
    expect(isRoundComplete(room)).toBe(true);
  });

  it('ignores wrong guesses and drawer guesses', () => {
    let room = roomWithPlayers(2);
    room = startGame(room, { prompts: ['Cat'], rng: () => 0 });
    room = addGuess(room, 'p2', 'dog');
    expect(room.guessedIds).toHaveLength(0);
    room = addGuess(room, 'p1', 'cat');
    expect(room.guessedIds).toHaveLength(0);
  });
});

describe('resetToLobby', () => {
  it('resets scores and phase after game-over', () => {
    let room = roomWithPlayers(2, 1);
    room = startGame(room, { rng: () => 0 });
    room = endRound(room);
    room = nextRound(room, { rng: () => 0 });
    expect(room.phase).toBe('game-over');
    room = resetToLobby(room);
    expect(room.phase).toBe('lobby');
    expect(room.round).toBe(0);
    expect(room.scores['p1']).toBe(0);
  });
});

describe('stroke sync', () => {
  it('batches strokes and replays them for late joiners', async () => {
    const { addStrokeBatch, getCanvasReplay } = await import('./index');
    let room = roomWithPlayers(2);
    room = startGame(room, { rng: () => 0 });
    const drawer = room.drawerId!;
    room = addStrokeBatch(room, [
      { id: 's1', playerId: drawer, color: '#000', width: 4, points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] },
      { id: 's2', playerId: drawer, color: '#f00', width: 2, points: [{ x: 3, y: 3 }] },
      { id: 's3', playerId: 'p2', color: '#0f0', width: 2, points: [{ x: 9, y: 9 }] }
    ]);
    expect(room.strokes).toHaveLength(2);
    const replay = getCanvasReplay(room);
    expect(replay).toHaveLength(2);
    expect(replay[0].id).toBe('s1');
    expect(replay[0].points).toHaveLength(2);
  });

  it('resync payload hides prompt from non-drawers and includes it for drawer', async () => {
    const { buildResyncPayload } = await import('./index');
    let room = roomWithPlayers(2);
    room = startGame(room, { rng: () => 0 });
    const drawer = room.drawerId!;
    room = addStroke(room, { id: 's1', playerId: drawer, color: '#000', width: 3, points: [{ x: 1, y: 1 }] });
    const drawerPayload = buildResyncPayload(room, drawer);
    expect(drawerPayload.prompt).toBe(room.prompt);
    expect(drawerPayload.strokes).toHaveLength(1);
    const guesserPayload = buildResyncPayload(room, 'p2');
    expect(guesserPayload.prompt).toBeNull();
    expect(guesserPayload.strokes).toHaveLength(1);
    expect(guesserPayload.phase).toBe('playing');
  });

  it('resync-on-reconnect preserves strokes and scores', async () => {
    const { buildResyncPayload } = await import('./index');
    let room = roomWithPlayers(2);
    room = startGame(room, { rng: () => 0 });
    const drawer = room.drawerId!;
    room = addStroke(room, { id: 's1', playerId: drawer, color: '#000', width: 3, points: [{ x: 1, y: 1 }] });
    room = setPlayerConnected(room, 'p2', false);
    room = setPlayerConnected(room, 'p2', true);
    const payload = buildResyncPayload(room, 'p2');
    expect(payload.strokes).toHaveLength(1);
    expect(payload.scores['p2']).toBe(0);
    expect(payload.players.find(p => p.id === 'p2')?.connected).toBe(true);
  });
});

describe('chat and guess detection', () => {
  it('normalizes guesses and flags correct answers with speed-based points', async () => {
    const { submitGuess, normalizeGuess, speedPoints } = await import('./index');
    expect(normalizeGuess('  Cat!  ')).toBe('cat');
    expect(normalizeGuess('  Air   Plane ')).toBe('air plane');
    expect(speedPoints(0)).toBe(100);
    expect(speedPoints(60000)).toBe(10);
    expect(speedPoints(30000)).toBe(55);

    let room = roomWithPlayers(3);
    room = startGame(room, { prompts: ['Cat'], rng: () => 0 });
    const res = submitGuess(room, 'p2', '  cat!! ', { roundStartedAt: 1000, now: 1000 });
    expect(res.correct).toBe(true);
    expect(res.points).toBe(100);
    expect(res.room.guessedIds).toContain('p2');
    expect(res.room.scores['p2']).toBe(100);
    expect(res.room.players.find(p => p.id === 'p2')?.score).toBe(100);
    expect(res.message?.kind).toBe('guess');
  });

  it('scores slower guesses lower and ignores duplicates', async () => {
    const { submitGuess } = await import('./index');
    let room = roomWithPlayers(2);
    room = startGame(room, { prompts: ['Cat'], rng: () => 0 });
    const res = submitGuess(room, 'p2', 'cat', { roundStartedAt: 0, now: 30000 });
    expect(res.points).toBe(55);
    const dup = submitGuess(res.room, 'p2', 'cat', { roundStartedAt: 0, now: 31000 });
    expect(dup.correct).toBe(false);
    expect(dup.room.scores['p2']).toBe(55);
  });

  it('records wrong guesses as chat but does not flag or score', async () => {
    const { submitGuess } = await import('./index');
    let room = roomWithPlayers(2);
    room = startGame(room, { prompts: ['Cat'], rng: () => 0 });
    const res = submitGuess(room, 'p2', 'dog', { now: 100 });
    expect(res.correct).toBe(false);
    expect(res.room.guessedIds).toHaveLength(0);
    expect(res.room.chat).toHaveLength(1);
    expect(res.room.chat[0].kind).toBe('chat');
  });

  it('adds plain chat messages and caps history', async () => {
    const { addChatMessage, MAX_CHAT_MESSAGES } = await import('./index');
    let room = roomWithPlayers(2);
    for (let i = 0; i < MAX_CHAT_MESSAGES + 10; i++) {
      room = addChatMessage(room, 'p1', `msg ${i}`).room;
    }
    expect(room.chat).toHaveLength(MAX_CHAT_MESSAGES);
    expect(room.chat[room.chat.length - 1].text).toBe(`msg ${MAX_CHAT_MESSAGES + 9}`);
  });

  it('leaderboard sorts by score desc', async () => {
    const { submitGuess, getLeaderboard } = await import('./index');
    let room = roomWithPlayers(3);
    room = startGame(room, { prompts: ['Cat'], rng: () => 0 });
    room = submitGuess(room, 'p2', 'cat', { roundStartedAt: 0, now: 10000 }).room;
    room = submitGuess(room, 'p3', 'cat', { roundStartedAt: 0, now: 5000 }).room;
    const board = getLeaderboard(room);
    expect(board[0].id).toBe('p3');
    expect(board[1].id).toBe('p2');
  });
});
