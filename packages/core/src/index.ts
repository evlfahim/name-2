export const CORE_VERSION = '0.3.0';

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

export interface ChatMessage {
  id: string;
  playerId: string;
  name: string;
  text: string;
  kind: 'chat' | 'guess';
  timestamp: number;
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
  guessedIds: string[];
  chat: ChatMessage[];
}

export const DEFAULT_PROMPTS = [
  'Cat', 'Sun', 'House', 'Airplane', 'Guitar', 'Tree', 'Pizza', 'Rocket',
  'Umbrella', 'Fish', 'Car', 'Star', 'Moon', 'Dog', 'Bicycle', 'Flower',
  'Mountain', 'Cloud', 'Key', 'Balloon'
];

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
    scores: {},
    guessedIds: [],
    chat: []
  };
}

export function addPlayer(room: RoomState, id: string, name: string): RoomState {
  if (room.players.some(p => p.id === id)) return room;
  const player: Player = { id, name, score: 0, connected: true };
  return {
    ...room,
    players: [...room.players, player],
    scores: { ...room.scores, [id]: room.scores[id] ?? 0 }
  };
}

export function removePlayer(room: RoomState, id: string): RoomState {
  const players = room.players.filter(p => p.id !== id);
  const scores = { ...room.scores };
  delete scores[id];
  const guessedIds = room.guessedIds.filter(g => g !== id);
  let next: RoomState = { ...room, players, scores, guessedIds };
  // If the drawer left mid-round, rotate to the next remaining player.
  if (room.phase === 'playing' && room.drawerId === id) {
    next = rotateDrawer(next);
  }
  // If the room emptied, reset to lobby.
  if (players.length === 0) {
    next = { ...next, phase: 'lobby', drawerId: null, prompt: null, round: 0, strokes: [], guessedIds: [] };
  }
  return next;
}

export function setPlayerConnected(room: RoomState, id: string, connected: boolean): RoomState {
  return {
    ...room,
    players: room.players.map(p => (p.id === id ? { ...p, connected } : p))
  };
}

function pickPrompt(room: RoomState, prompts: string[], rng: () => number): string {
  const pool = prompts.length > 0 ? prompts : DEFAULT_PROMPTS;
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[idx];
}

/** Start the game from the lobby. Requires at least 2 players. */
export function startGame(
  room: RoomState,
  opts: { prompts?: string[]; rng?: () => number } = {}
): RoomState {
  if (room.phase !== 'lobby') return room;
  if (room.players.length < 2) return room;
  const rng = opts.rng ?? Math.random;
  const drawer = room.players[0];
  return {
    ...room,
    phase: 'playing',
    round: 1,
    drawerId: drawer.id,
    prompt: pickPrompt(room, opts.prompts ?? DEFAULT_PROMPTS, rng),
    strokes: [],
    guessedIds: [],
    chat: room.chat
  };
}

/** Rotate the drawer to the next connected player (wraps around). */
export function rotateDrawer(room: RoomState): RoomState {
  const eligible = room.players.filter(p => p.connected);
  if (eligible.length === 0) return { ...room, drawerId: null };
  const currentIdx = eligible.findIndex(p => p.id === room.drawerId);
  const next = eligible[(currentIdx + 1) % eligible.length];
  return { ...room, drawerId: next.id };
}

/** End the current round (timer expiry or all guessed). */
export function endRound(room: RoomState): RoomState {
  if (room.phase !== 'playing') return room;
  return { ...room, phase: 'round-end' };
}

/** Advance from round-end to the next round, or to game-over. */
export function nextRound(
  room: RoomState,
  opts: { prompts?: string[]; rng?: () => number } = {}
): RoomState {
  if (room.phase !== 'round-end') return room;
  if (room.round >= room.totalRounds) {
    return { ...room, phase: 'game-over', drawerId: null, prompt: null };
  }
  const rng = opts.rng ?? Math.random;
  const rotated = rotateDrawer(room);
  return {
    ...rotated,
    phase: 'playing',
    round: room.round + 1,
    prompt: pickPrompt(room, opts.prompts ?? DEFAULT_PROMPTS, rng),
    strokes: [],
    guessedIds: [],
    chat: room.chat
  };
}

/** Reset a finished game back to the lobby. */
export function resetToLobby(room: RoomState): RoomState {
  if (room.phase !== 'game-over') return room;
  return {
    ...room,
    phase: 'lobby',
    round: 0,
    drawerId: null,
    prompt: null,
    strokes: [],
    guessedIds: [],
    chat: [],
    players: room.players.map(p => ({ ...p, score: 0 })),
    scores: Object.fromEntries(room.players.map(p => [p.id, 0]))
  };
}

export function addStroke(room: RoomState, stroke: Stroke): RoomState {
  if (room.phase !== 'playing') return room;
  if (stroke.playerId !== room.drawerId) return room;
  return { ...room, strokes: [...room.strokes, stroke] };
}

export function undoStroke(room: RoomState, playerId: string): RoomState {
  if (room.phase !== 'playing') return room;
  if (playerId !== room.drawerId) return room;
  const strokes = [...room.strokes];
  // Remove the most recent stroke by this player.
  for (let i = strokes.length - 1; i >= 0; i--) {
    if (strokes[i].playerId === playerId) {
      strokes.splice(i, 1);
      return { ...room, strokes };
    }
  }
  return room;
}

export function clearStrokes(room: RoomState, playerId: string): RoomState {
  if (room.phase !== 'playing') return room;
  if (playerId !== room.drawerId) return room;
  return { ...room, strokes: [] };
}

export function addGuess(room: RoomState, playerId: string, guess: string): RoomState {
  return submitGuess(room, playerId, guess).room;
}

export function isRoundComplete(room: RoomState): boolean {
  if (room.phase !== 'playing') return false;
  const guessers = room.players.filter(p => p.id !== room.drawerId);
  if (guessers.length === 0) return false;
  return guessers.every(p => room.guessedIds.includes(p.id));
}

/** Add a batch of strokes (e.g. from a batched client flush). Drawer-only. */
export function addStrokeBatch(room: RoomState, strokes: Stroke[]): RoomState {
  if (room.phase !== 'playing') return room;
  const valid = strokes.filter(s => s.playerId === room.drawerId && s.points.length > 0);
  if (valid.length === 0) return room;
  return { ...room, strokes: [...room.strokes, ...valid] };
}

/** Canvas replay payload for a late joiner: ordered strokes to redraw. */
export function getCanvasReplay(room: RoomState): Stroke[] {
  return room.strokes.map(s => ({ ...s, points: s.points.map(p => ({ ...p })) }));
}

export interface ResyncPayload {
  phase: RoomPhase;
  round: number;
  totalRounds: number;
  drawerId: string | null;
  prompt: string | null;
  strokes: Stroke[];
  scores: Record<string, number>;
  guessedIds: string[];
  players: Player[];
  chat: ChatMessage[];
  roundEndsAt?: number | null;
}

/**
 * Build the full resync payload for a (re)connecting player.
 * The prompt is only included for the drawer; other players get null.
 */
export function buildResyncPayload(room: RoomState, playerId: string): ResyncPayload {
  const isDrawer = room.drawerId === playerId;
  return {
    phase: room.phase,
    round: room.round,
    totalRounds: room.totalRounds,
    drawerId: room.drawerId,
    prompt: isDrawer ? room.prompt : null,
    strokes: getCanvasReplay(room),
    scores: { ...room.scores },
    guessedIds: [...room.guessedIds],
    players: room.players.map(p => ({ ...p })),
    chat: room.chat.map(m => ({ ...m }))
  };
}

// ---------- Chat & guess detection ----------

export function normalizeGuess(s: string): string {
  return s.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ');
}

export const MAX_CHAT_MESSAGES = 50;

export function addChatMessage(
  room: RoomState,
  playerId: string,
  text: string,
  opts: { id?: string; timestamp?: number } = {}
): { room: RoomState; message: ChatMessage | null } {
  const player = room.players.find(p => p.id === playerId);
  const trimmed = text.trim();
  if (!player || !trimmed) return { room, message: null };
  const message: ChatMessage = {
    id: opts.id ?? `m${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    playerId,
    name: player.name,
    text: trimmed.slice(0, 500),
    kind: 'chat',
    timestamp: opts.timestamp ?? Date.now()
  };
  const chat = [...room.chat, message].slice(-MAX_CHAT_MESSAGES);
  return { room: { ...room, chat }, message };
}

export interface GuessResult {
  room: RoomState;
  correct: boolean;
  points: number;
  message: ChatMessage | null;
}

/**
 * Submit a guess. Correct guesses are flagged, scored (speed-based), and
 * recorded as a chat message of kind 'guess'. Wrong guesses are ignored
 * (but still recorded as chat so the room sees the attempt).
 */
export function submitGuess(
  room: RoomState,
  playerId: string,
  guess: string,
  opts: { roundStartedAt?: number; now?: number; id?: string } = {}
): GuessResult {
  const player = room.players.find(p => p.id === playerId);
  const trimmed = guess.trim();
  if (!player || !trimmed) return { room, correct: false, points: 0, message: null };

  const norm = normalizeGuess(trimmed);
  const isCorrect =
    room.phase === 'playing' &&
    playerId !== room.drawerId &&
    !!room.prompt &&
    norm === normalizeGuess(room.prompt) &&
    !room.guessedIds.includes(playerId);

  const now = opts.now ?? Date.now();
  const message: ChatMessage = {
    id: opts.id ?? `m${now}-${Math.random().toString(36).slice(2, 8)}`,
    playerId,
    name: player.name,
    text: trimmed.slice(0, 500),
    kind: isCorrect ? 'guess' : 'chat',
    timestamp: now
  };

  let next: RoomState = { ...room, chat: [...room.chat, message].slice(-MAX_CHAT_MESSAGES) };

  if (!isCorrect) return { room: next, correct: false, points: 0, message };

  const roundStartedAt = opts.roundStartedAt ?? now;
  const elapsed = Math.max(0, now - roundStartedAt);
  const points = speedPoints(elapsed);

  next = {
    ...next,
    guessedIds: [...next.guessedIds, playerId],
    scores: { ...next.scores, [playerId]: (next.scores[playerId] ?? 0) + points },
    players: next.players.map(p => (p.id === playerId ? { ...p, score: (p.score ?? 0) + points } : p))
  };
  return { room: next, correct: true, points, message };
}

/** Speed-based scoring: 100 pts at t=0, decaying to 10 pts at 60s. */
export function speedPoints(elapsedMs: number, maxMs = 60000): number {
  const t = Math.min(1, Math.max(0, elapsedMs / maxMs));
  return Math.round(100 - t * 90);
}

/** Leaderboard sorted by score desc. */
export function getLeaderboard(room: RoomState): Player[] {
  return [...room.players].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}
