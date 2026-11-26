export const CORE_VERSION = '0.1.0';

export interface Player {
  id: string;
  name: string;
  score: number;
  connected: boolean;
}

export type RoomPhase = 'lobby' | 'playing' | 'round-end' | 'game-over';

export interface StrokePoint { x: number; y: number }

export interface Stroke {
  id: string;
  playerId: string;
  color: string;
  width: number;
  points: StrokePoint[];
}

export interface RoomState {
  code: string;
  phase: RoomPhase;
  players: Player[];
  drawerId: string | null;
  prompt: string | null;
  round: number;
  totalRounds: number;
  strokes: Stroke[];
  scores: Record<string, number>;
}

/** Minimal smoke-testable core: creates a room and adds players. */
export function createRoom(code: string, totalRounds = 3): RoomState {
  return {
    code,
    phase: 'lobby',
    players: [],
    drawerId: null,
    prompt: null,
    round: 0,
    totalRounds,
    strokes: [],
    scores: {}
  };
}

export function addPlayer(room: RoomState, id: string, name: string): RoomState {
  if (room.players.some(p => p.id === id)) return room;
  const player: Player = { id, name, score: 0, connected: true };
  return {
    ...room,
    players: [...room.players, player],
    scores: { ...room.scores, [id]: 0 }
  };
}

export function removePlayer(room: RoomState, id: string): RoomState {
  return { ...room, players: room.players.filter(p => p.id !== id) };
}
