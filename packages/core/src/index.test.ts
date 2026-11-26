import { describe, it, expect } from 'vitest';
import { createRoom, addPlayer, removePlayer, CORE_VERSION } from './index';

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
