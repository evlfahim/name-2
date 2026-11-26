import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GameHistoryStore } from './persistence.js';
import { createRoom, addPlayer, startGame, nextRound, endRound } from 'drawtogether-core';

describe('GameHistoryStore', () => {
  let dir: string;
  let store: GameHistoryStore;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'dt-history-'));
    store = new GameHistoryStore(join(dir, 'history.db'));
  });
  afterEach(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('records and lists finished games', () => {
    let state = createRoom('TEST1', 1);
    state = addPlayer(state, 'p1', 'Alice');
    state = addPlayer(state, 'p2', 'Bob');
    state = startGame(state, { prompts: ['Cat'], rng: () => 0 });
    state = endRound(state);
    state = nextRound(state, { prompts: ['Cat'], rng: () => 0 });
    expect(state.phase).toBe('game-over');
    store.recordGame(state);
    const games = store.list();
    expect(games).toHaveLength(1);
    expect(games[0].code).toBe('TEST1');
    expect(games[0].finalLeaderboard).toHaveLength(2);
    expect(games[0].finalLeaderboard[0]).toHaveProperty('name');
  });

  it('persists across store instances', () => {
    let state = createRoom('TEST2', 1);
    state = addPlayer(state, 'p1', 'Alice');
    store.recordGame(state);
    store.close();
    const store2 = new GameHistoryStore(join(dir, 'history.db'));
    expect(store2.list()).toHaveLength(1);
    store2.close();
    store = new GameHistoryStore(join(dir, 'history.db')); // keep afterEach happy
  });
});
