# DrawTogether

Real-time multiplayer drawing game — friends guess a prompt from live strokes.

## Layout
- `packages/core` — framework-agnostic game engine (`drawtogether-core`)
- `packages/server` — Express + Socket.IO server (`drawtogether-server`)
- `packages/client` — React + Vite + Tailwind frontend

## Commands
- `npm install` — install all workspaces
- `npm test` — run Vitest across packages
- `npm run typecheck` / `npm run build`
- `npm run dev --workspace packages/server` — start server on :4000
- `npm run dev --workspace packages/client` — start client on :5173

## Status
Step 1 (scaffold) complete: monorepo, core smoke test, server smoke test, client smoke test.
