import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from './App';
import { getSocket, resetSocket } from './socket';

// Mock the socket module with a controllable fake
const handlers = new Map<string, Function[]>();
const emitted: { event: string; payload: any }[] = [];
const fakeSocket = {
  on: vi.fn((ev: string, fn: Function) => { handlers.set(ev, [...(handlers.get(ev) ?? []), fn]); }),
  off: vi.fn((ev: string, fn: Function) => { handlers.set(ev, (handlers.get(ev) ?? []).filter(f => f !== fn)); }),
  emit: vi.fn((ev: string, payload: any) => { emitted.push({ event: ev, payload }); }),
  disconnect: vi.fn()
};
vi.mock('./socket', () => ({
  getSocket: () => fakeSocket,
  resetSocket: () => { handlers.clear(); emitted.length = 0; }
}));

function fire(ev: string, payload: any) {
  for (const fn of handlers.get(ev) ?? []) fn(payload);
}

describe('App UI', () => {
  beforeEach(() => { handlers.clear(); emitted.length = 0; });

  it('joins a room and shows the lobby', async () => {
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText('Your name'), { target: { value: 'Alice' } });
    fireEvent.change(screen.getByPlaceholderText('Room code'), { target: { value: 'TEST1' } });
    fireEvent.click(screen.getByText('Join Room'));
    expect(emitted.some(e => e.event === 'room:join' && e.payload.code === 'TEST1' && e.payload.name === 'Alice')).toBe(true);

    fire('room:joined', {
      code: 'TEST1', playerId: 'p1',
      resync: { phase: 'lobby', round: 0, totalRounds: 3, drawerId: null, prompt: null, strokes: [], scores: { p1: 0 }, guessedIds: [], players: [{ id: 'p1', name: 'Alice', score: 0, connected: true }], chat: [] }
    });
    await waitFor(() => expect(screen.getByText('In lobby (1)')).toBeTruthy());
  });

  it('shows prompt to drawer and scoreboard during play', async () => {
    render(<App />);
    fire('room:joined', {
      code: 'TEST1', playerId: 'p1',
      resync: { phase: 'playing', round: 1, totalRounds: 1, drawerId: 'p1', prompt: 'Cat', strokes: [], scores: { p1: 0, p2: 0 }, guessedIds: [], players: [{ id: 'p1', name: 'Alice', score: 0, connected: true }, { id: 'p2', name: 'Bob', score: 0, connected: true }], chat: [], roundEndsAt: Date.now() + 60000 }
    });
    await waitFor(() => expect(screen.getByText('Cat')).toBeTruthy());
    expect(screen.getByText('Scoreboard')).toBeTruthy();
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.getByText('Bob')).toBeTruthy();
  });

  it('shows leaderboard on game-over', async () => {
    render(<App />);
    fire('room:joined', {
      code: 'TEST1', playerId: 'p1',
      resync: { phase: 'game-over', round: 1, totalRounds: 1, drawerId: null, prompt: null, strokes: [], scores: { p1: 10, p2: 5 }, guessedIds: [], players: [{ id: 'p1', name: 'Alice', score: 10, connected: true }, { id: 'p2', name: 'Bob', score: 5, connected: true }], chat: [] }
    });
    await waitFor(() => expect(screen.getByText('Game Over!')).toBeTruthy());
    expect(screen.getByText(/1\. Alice/)).toBeTruthy();
    expect(screen.getByText(/2\. Bob/)).toBeTruthy();
  });
});
