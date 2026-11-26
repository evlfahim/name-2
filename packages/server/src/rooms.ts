import { GameHistoryStore } from './persistence.js';
import {
  RoomState, createRoom, addPlayer, removePlayer, setPlayerConnected,
  startGame, endRound, nextRound, resetToLobby, addStrokeBatch, undoStroke,
  clearStrokes, submitGuess, addChatMessage, buildResyncPayload, getLeaderboard,
  isRoundComplete, DEFAULT_PROMPTS
} from 'drawtogether-core';

export interface RoomContext {
  state: RoomState;
  roundStartedAt: number;
  timer: NodeJS.Timeout | null;
}

export const ROUND_SECONDS = 60;

export class RoomManager {
  private rooms = new Map<string, RoomContext>();
  private onRoomUpdate: (code: string, ctx: RoomContext) => void;
  private onRoundEnd: (code: string, ctx: RoomContext) => void;
  private historyStore: GameHistoryStore | null;

  constructor(opts: {
    onRoomUpdate?: (code: string, ctx: RoomContext) => void;
    onRoundEnd?: (code: string, ctx: RoomContext) => void;
    historyStore?: GameHistoryStore | null;
  } = {}) {
    this.onRoomUpdate = opts.onRoomUpdate ?? (() => {});
    this.onRoundEnd = opts.onRoundEnd ?? (() => {});
    this.historyStore = opts.historyStore ?? null;
  }

  private maybeRecordGameOver(ctx: RoomContext, prevPhase: string) {
    if (prevPhase !== 'game-over' && ctx.state.phase === 'game-over' && this.historyStore) {
      try { this.historyStore.recordGame(ctx.state); } catch (err) { console.error('history record failed', err); }
    }
  }

  get(code: string): RoomContext | undefined {
    return this.rooms.get(code);
  }

  getOrCreate(code: string, totalRounds = 3): RoomContext {
    let ctx = this.rooms.get(code);
    if (!ctx) {
      ctx = { state: createRoom(code, totalRounds), roundStartedAt: 0, timer: null };
      this.rooms.set(code, ctx);
    }
    return ctx;
  }

  private clearTimer(ctx: RoomContext) {
    if (ctx.timer) { clearTimeout(ctx.timer); ctx.timer = null; }
  }

  private armTimer(code: string, ctx: RoomContext) {
    this.clearTimer(ctx);
    ctx.roundStartedAt = Date.now();
    ctx.timer = setTimeout(() => {
      const c = this.rooms.get(code);
      if (!c || c.state.phase !== 'playing') return;
      c.state = endRound(c.state);
      this.onRoundEnd(code, c);
      this.onRoomUpdate(code, c);
    }, ROUND_SECONDS * 1000);
  }

  join(code: string, playerId: string, name: string, totalRounds?: number): RoomContext {
    const ctx = this.getOrCreate(code, totalRounds);
    ctx.state = addPlayer(ctx.state, playerId, name);
    return ctx;
  }

  leave(code: string, playerId: string): RoomContext | undefined {
    const ctx = this.rooms.get(code);
    if (!ctx) return undefined;
    ctx.state = removePlayer(ctx.state, playerId);
    if (ctx.state.phase === 'lobby' && ctx.state.players.length === 0) {
      this.clearTimer(ctx);
      this.rooms.delete(code);
      return undefined;
    }
    if (ctx.state.phase === 'playing' && ctx.state.drawerId === null) {
      // drawer left and rotation failed (no eligible players) — reset to lobby
      this.clearTimer(ctx);
      ctx.state = { ...ctx.state, phase: 'lobby', drawerId: null, prompt: null, round: 0, strokes: [], guessedIds: [] };
    }
    return ctx;
  }

  setConnected(code: string, playerId: string, connected: boolean): RoomContext | undefined {
    const ctx = this.rooms.get(code);
    if (!ctx) return undefined;
    ctx.state = setPlayerConnected(ctx.state, playerId, connected);
    return ctx;
  }

  start(code: string): RoomContext | undefined {
    const ctx = this.rooms.get(code);
    if (!ctx) return undefined;
    const next = startGame(ctx.state, { prompts: DEFAULT_PROMPTS });
    if (next === ctx.state) return ctx; // not startable
    ctx.state = next;
    this.armTimer(code, ctx);
    return ctx;
  }

  endRoundNow(code: string): RoomContext | undefined {
    const ctx = this.rooms.get(code);
    if (!ctx || ctx.state.phase !== 'playing') return ctx;
    this.clearTimer(ctx);
    ctx.state = endRound(ctx.state);
    this.onRoundEnd(code, ctx);
    return ctx;
  }

  nextRound(code: string): RoomContext | undefined {
    const ctx = this.rooms.get(code);
    if (!ctx || ctx.state.phase !== 'round-end') return ctx;
    const prevPhase = ctx.state.phase;
    const next = nextRound(ctx.state, { prompts: DEFAULT_PROMPTS });
    ctx.state = next;
    this.maybeRecordGameOver(ctx, prevPhase);
    if (ctx.state.phase === 'playing') this.armTimer(code, ctx);
    else this.clearTimer(ctx);
    return ctx;
  }

  resetToLobby(code: string): RoomContext | undefined {
    const ctx = this.rooms.get(code);
    if (!ctx) return undefined;
    this.clearTimer(ctx);
    ctx.state = resetToLobby(ctx.state);
    return ctx;
  }

  addStrokes(code: string, playerId: string, strokes: any[]): RoomContext | undefined {
    const ctx = this.rooms.get(code);
    if (!ctx) return undefined;
    ctx.state = addStrokeBatch(ctx.state, strokes);
    return ctx;
  }

  undo(code: string, playerId: string): RoomContext | undefined {
    const ctx = this.rooms.get(code);
    if (!ctx) return undefined;
    ctx.state = undoStroke(ctx.state, playerId);
    return ctx;
  }

  clear(code: string, playerId: string): RoomContext | undefined {
    const ctx = this.rooms.get(code);
    if (!ctx) return undefined;
    ctx.state = clearStrokes(ctx.state, playerId);
    return ctx;
  }

  chat(code: string, playerId: string, text: string): { ctx: RoomContext; message: any } | undefined {
    const ctx = this.rooms.get(code);
    if (!ctx) return undefined;
    const { room, message } = addChatMessage(ctx.state, playerId, text);
    ctx.state = room;
    return { ctx, message };
  }

  guess(code: string, playerId: string, text: string): { ctx: RoomContext; correct: boolean; points: number; message: any } | undefined {
    const ctx = this.rooms.get(code);
    if (!ctx) return undefined;
    const res = submitGuess(ctx.state, playerId, text, { roundStartedAt: ctx.roundStartedAt });
    ctx.state = res.room;
    if (isRoundComplete(ctx.state)) {
      this.clearTimer(ctx);
      ctx.state = endRound(ctx.state);
      this.onRoundEnd(code, ctx);
    }
    return { ctx, correct: res.correct, points: res.points, message: res.message };
  }

  resync(code: string, playerId: string) {
    const ctx = this.rooms.get(code);
    if (!ctx) return undefined;
    return buildResyncPayload(ctx.state, playerId);
  }

  leaderboard(code: string) {
    const ctx = this.rooms.get(code);
    if (!ctx) return undefined;
    return getLeaderboard(ctx.state);
  }

  findRoomForPlayer(playerId: string): string | undefined {
    for (const [code, ctx] of this.rooms) {
      if (ctx.state.players.some(p => p.id === playerId)) return code;
    }
    return undefined;
  }

  destroy() {
    for (const ctx of this.rooms.values()) this.clearTimer(ctx);
    this.rooms.clear();
  }
}
