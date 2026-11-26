export interface Player { id: string; name: string; score: number; connected: boolean }
export interface StrokePoint { x: number; y: number }
export interface Stroke { id: string; playerId: string; color: string; width: number; points: StrokePoint[] }
export interface ChatMessage { id: string; playerId: string; name: string; text: string; kind: 'chat' | 'guess'; timestamp: number }
export type Phase = 'lobby' | 'playing' | 'round-end' | 'game-over';

export interface RoomPayload {
  code: string;
  phase: Phase;
  round: number;
  totalRounds: number;
  drawerId: string | null;
  players: Player[];
  scores: Record<string, number>;
  guessedIds: string[];
  chat: ChatMessage[];
  strokes: Stroke[];
  leaderboard?: Player[];
}

export interface ResyncPayload {
  phase: Phase;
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
