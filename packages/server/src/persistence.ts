import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
import { getLeaderboard, RoomState } from 'drawtogether-core';

export interface GameRecord {
  id: number;
  code: string;
  totalRounds: number;
  finalLeaderboard: Array<{ id: string; name: string; score: number }>;
  endedAt: number;
}

/** Optional SQLite persistence for finished games (leaderboards). */
export class GameHistoryStore {
  private db: InstanceType<typeof DatabaseSync>;

  constructor(dbPath: string) {
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS game_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL,
        total_rounds INTEGER NOT NULL,
        final_leaderboard TEXT NOT NULL,
        ended_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_game_history_ended_at ON game_history(ended_at DESC);
    `);
  }

  recordGame(state: RoomState, endedAt = Date.now()): void {
    const leaderboard = getLeaderboard(state).map(p => ({ id: p.id, name: p.name, score: p.score }));
    this.db.prepare(
      'INSERT INTO game_history (code, total_rounds, final_leaderboard, ended_at) VALUES (?, ?, ?, ?)'
    ).run(state.code, state.totalRounds, JSON.stringify(leaderboard), endedAt);
  }

  list(limit = 20): GameRecord[] {
    const rows = this.db.prepare(
      'SELECT id, code, total_rounds, final_leaderboard, ended_at FROM game_history ORDER BY ended_at DESC LIMIT ?'
    ).all(limit) as any[];
    return rows.map(r => ({
      id: r.id,
      code: r.code,
      totalRounds: r.total_rounds,
      finalLeaderboard: JSON.parse(r.final_leaderboard),
      endedAt: r.ended_at
    }));
  }

  close(): void {
    this.db.close();
  }
}
