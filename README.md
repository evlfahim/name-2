# DrawTogether

Real-time multiplayer drawing game — friends guess a prompt from live strokes, with smooth canvas sync, chat, and speed-based scoring.

![Desktop](docs/screenshots/desktop.png)
![Mobile](docs/screenshots/mobile.png)

## Why DrawTogether

| | DrawTogether | Sulfur.IO | DoodleVerse | Bingo-Game | gridlock / sketchclash |
|---|---|---|---|---|---|
| Local-first, zero external services | ✅ | ❌ (Flutter/MongoDB) | ❌ (heavy Next.js) | ✅ | ✅ |
| Turn-based rounds + auto drawer rotation | ✅ | ❌ | ❌ | ❌ | ❌ |
| Speed-based scoring + final leaderboard | ✅ | ❌ | ❌ | ❌ | ❌ |
| Live canvas sync + replay for late joiners | ✅ | ✅ | ✅ | ❌ | ✅ |
| Chat with auto-detected guesses | ✅ | ❌ | ❌ | ❌ | ❌ |
| Reconnection / resync | ✅ | ❌ | ❌ | ❌ | ❌ |
| Lightweight React/Vite frontend | ✅ | ❌ | ❌ (R3F 3D) | ✅ | ✅ |
| Framework-agnostic core (plugin-ready) | ✅ | ❌ | ❌ | ❌ | ❌ |

## Features

- **Room lobby** — create/join with a custom name, lobby size, and round count; shareable room code
- **Live shared canvas** — batched strokes, color picker, brush width, undo/clear, and replay for late joiners
- **Turn-based rounds** — 60s timer, new random prompt each turn, auto-rotation of the drawer
- **Live chat** — auto-detected correct guesses, flagged for the room, per-player score tracking
- **Speed-based scoring** — faster guess = more points, live scoreboard and final leaderboard
- **Reconnection support** — late joiners and reconnecting players resync canvas state and scores
- **Responsive UI** — hand-drawn aesthetic, custom fonts, mobile-friendly touch drawing
- **Optional SQLite persistence** — room history and leaderboards behind a config flag (no paid services)

## Install and run

Requires Node.js 20+.

```bash
npm install
npm run dev --workspace packages/server   # server on :4000
npm run dev --workspace packages/client   # client on :5173
```

Open http://localhost:5173, create a room, share the room code, and start the game.

## Tests

```bash
npm test          # Vitest across all packages (core, server, client UI)
npm run e2e       # end-to-end: boots the real server, connects two simulated clients,
                  # verifies join → drawing → guessing → scoring → leaderboard → game-over
npm run typecheck
npm run build
```

## Configuring rooms

- **Room code** — generated/shared by the host; players join with the code + a display name (validated: non-empty, ≤ 24 chars).
- **Lobby size & round count** — set by the host when creating the room (round count 1–10, default 3).
- **Round timer** — 60 seconds per round (`roundSeconds: 60` in the server payload).
- **Prompts** — `DEFAULT_PROMPTS` in `packages/core/src/index.ts`; swap the list or pass custom prompts via the core API.
- **Scoring** — speed-based: `speedPoints(elapsedMs)` in core awards up to 100 points, decreasing with elapsed time.
- **Persistence (optional)** — set `DRAWTOGETHER_DB=./data/history.db` (or pass `{ dbPath }` to `createGameServer`) to enable SQLite persistence of finished games via Node's built-in `node:sqlite`. When unset, persistence is disabled and `GET /history` returns `{ enabled: false, games: [] }`. When enabled, `GET /history` returns the 20 most recent finished games.
- **Health check** — `GET /health` returns `{ ok: true, service: 'drawtogether' }`.

## How the game works

1. **Lobby** — host creates a room (name, round count); players join with the code.
2. **Playing** — host starts the game; the drawer receives the prompt (others get `null`), draws live strokes (batched every ~80ms), and guesses are auto-detected and scored.
3. **Round end** — when all non-drawers guess or the timer expires, the round ends and the drawer rotates.
4. **Game over** — after the configured number of rounds, a final leaderboard is shown.

Late joiners and reconnecting players resync via `buildResyncPayload` (strokes, scores, guessed IDs, chat, round-end timestamp).

## Turning the core into a plugin

The game engine is framework-agnostic and lives in `packages/core` (`drawtogether-core`).

### 1. As an npm package

`packages/core/package.json` declares `name: "drawtogether-core"`. To publish:

```bash
cd packages/core
npm run build   # tsc -> dist/
# point "main"/"types"/"exports" at dist/ and run: npm publish
```

Consumers then `import { createRoom, addPlayer, startGame, addStrokeBatch, submitGuess, getLeaderboard } from 'drawtogether-core'`.

### 2. As a React component

The client consumes the core through the server; to embed the game in another app, wrap the client's `<DrawTogetherRoom roomId=.../>` component (or the Canvas/Chat/Scoreboard components) in your own shell. The core API is the contract.

### 3. As a server export

`packages/server/src/index.ts` exports `createGameServer({ dbPath? })`, which returns the Express app + Socket.IO server. Mount it in any Node app:

```ts
import { createGameServer } from 'drawtogether-server';
const { app, httpServer, io } = createGameServer({ dbPath: './data/history.db' });
httpServer.listen(4000);
```

This gives the host app full room lifecycle, stroke sync, chat, scoring, and leaderboard without forking the UI.

## Status

All steps complete: scaffold, core state machine, stroke sync, chat/guess scoring, server, client, responsive/mobile theme, optional SQLite persistence, and end-to-end verification.
