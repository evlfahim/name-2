# DrawTogether

Real-time multiplayer drawing game — friends guess a prompt from live strokes.

## Layout
- `packages/core` — framework-agnostic game engine (`drawtogether-core`): room state machine, stroke sync, scoring, chat. No DOM/React imports.
- `packages/server` — Express + Socket.IO server (`drawtogether-server`): room lifecycle, 60s round timer, leaderboard, optional SQLite persistence.
- `packages/client` — React + Vite + Tailwind frontend: lobby, shared canvas, chat, scoreboard, timer, leaderboard.

## Quick start
```bash
npm install
npm run dev --workspace packages/server   # server on :4000
npm run dev --workspace packages/client   # client on :5173
```
Open http://localhost:5173, create a room, share the room code, and start the game.

## Commands
- `npm test` — Vitest across all packages (core, server, client UI)
- `npm run e2e` — committed end-to-end integration check: boots the real server, connects two simulated clients, and verifies join → drawing → guessing → scoring → leaderboard → game-over
- `npm run typecheck` / `npm run build`
- `npm run dev --workspace packages/server` — start server on :4000
- `npm run dev --workspace packages/client` — start client on :5173

## Configuring rooms
- Room code: generated/shared by the host; players join with the code + a display name.
- Lobby size & round count: set by the host when creating the room (round count configurable; default 3).
- Round timer: 60 seconds per round (`roundSeconds: 60` in the server payload).
- Prompts: `DEFAULT_PROMPTS` in `packages/core/src/index.ts`; swap the list or pass custom prompts via the core API.
- Scoring: speed-based — `speedPoints(elapsedMs)` in core awards up to 100 points, decreasing with elapsed time.
- Persistence (optional): set `DRAWTOGETHER_DB=./data/history.db` (or pass `{ dbPath }` to `createGameServer`) to enable SQLite persistence of finished games via Node's built-in `node:sqlite`. When unset, persistence is disabled and `GET /history` returns `{ enabled: false, games: [] }`. When enabled, `GET /history` returns the 20 most recent finished games.
- Health check: `GET /health` returns `{ ok: true, service: 'drawtogether' }`.

## How the game works
1. **Lobby** — host creates a room (name, round count); players join with the code.
2. **Playing** — host starts the game; the drawer receives the prompt (others get `null`), draws live strokes (batched every ~80ms), and guesses are auto-detected and scored.
3. **Round end** — when all non-drawers guess or the timer expires, the round ends and the drawer rotates.
4. **Game over** — after the configured number of rounds, a final leaderboard is shown.

Late joiners and reconnecting players resync via `buildResyncPayload` (strokes, scores, guessed IDs, chat).

## Turning the core into a plugin
The game engine is framework-agnostic and lives in `packages/core` (`drawtogether-core`).

### 1. As an npm package
`packages/core/package.json` already declares `name: "drawtogether-core"` with `exports: { ".": "./src/index.ts" }`. To publish:
```bash
cd packages/core
npm run build   # tsc -> dist/
# point "main"/"types"/"exports" at dist/ and run: npm publish
```
Consumers then `import { createRoom, startGame, submitGuess, ... } from 'drawtogether-core'`.

### 2. As a React component
The client already consumes the core through the server; to embed the game in another app, wrap the client's `<DrawTogetherRoom roomId=.../>` component (or the Canvas/Chat/Scoreboard components) in your own shell. The core API is the contract:
```ts
import { createRoom, addPlayer, startGame, addStrokeBatch, submitGuess, getLeaderboard } from 'drawtogether-core';
```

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
