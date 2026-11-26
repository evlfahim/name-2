# name

> DrawTogether is a browser-based real-time multiplayer drawing game where friends guess a prompt from live strokes, with smooth canvas sync, chat, and speed-based round scoring — a polished, self-hostable social creative play tool.

Task: DrawTogether: Real-time multiplayer drawing game in the browser where players collaborate to guess a prompt, with smooth canvas sync, chat, and round scoring, built on WebSockets, filling the niche for social creative play. #web #game _(idea from Jarvis)_

## Why it is better than what exists
- Sulfur.IO: Flutter/MongoDB-heavy stack with no local-first dev loop; DrawTogether runs entirely locally with zero external services
- DoodleVerse: heavy Next.js + React Three Fiber 3D avatars; DrawTogether keeps the canvas the star with a lightweight React/Vite frontend
- Bingo-Game: single-player-ish simple loop; DrawTogether adds turn-based rounds, speed-based scoring, and a final leaderboard
- gridlock/realtime-drawing-game/sketchclash: minimal or single-purpose; DrawTogether combines canvas sync, chat, scoring, and lobby flow in one cohesive app

## Features
- Room lobby: create/join with custom name, lobby size, and round count; shareable room code
- Live shared canvas with stroke batching, color picker, brush width, undo/clear, and replay of strokes for late joiners
- Turn-based rounds with a 60s timer, new random prompt each turn, and auto-rotation of the drawer
- Live chat with auto-detected correct guesses, flagged for the room, and per-player score tracking
- Speed-based scoring (faster guess = more points) plus a live scoreboard and final leaderboard
- Reconnection support: late joiners and reconnecting players resync canvas state and scores
- Responsive UI with hand-drawn aesthetic, custom fonts, and mobile-friendly touch drawing
- Optional SQLite persistence for room history and leaderboards (no paid services)

## Stack
TypeScript/Node.js + Express + Socket.IO backend (in-memory rooms, optional SQLite), React + Vite + Tailwind frontend, Vitest for unit tests, plain WebSockets — runs locally with no paid services

## Becoming a plugin
Keep the game engine (room state machine, stroke sync, scoring, chat) in a framework-agnostic core module (e.g. src/core/) with no DOM/React imports; the React app and any future wrapper consume it via a small API (createGameServer, joinRoom, submitStroke, submitGuess). To ship as a plugin: expose the core as an npm package (drawtogether-core) and a thin React component <DrawTogetherRoom roomId=.../> plus a server-side createGameServer() export, so other apps can embed the game or mount it as a side panel without forking the UI.

## Steps
- [x] 1. Scaffold the monorepo: npm workspaces with packages/core (game engine), packages/server (Express + Socket.IO), packages/client (React + Vite); add Vitest and a smoke test
- [x] 2. Implement the core room state machine (lobby -> playing -> round-end -> game-over) with unit tests for join/leave/start/round rotation
- [x] 3. Implement stroke sync: batched stroke events, canvas replay for late joiners, and a resync-on-reconnect test
- [x] 4. Implement chat and guess detection: normalize guesses, flag correct answers, and test scoring (speed-based points)
- [x] 5. Build the server: Express + Socket.IO wiring, room lifecycle, timer, and leaderboard; add an integration test with two simulated clients
- [x] 6. Build the client: lobby/join flow, shared canvas with color/brush/undo/clear, live chat, scoreboard, and round timer
- [x] 7. Add responsive/mobile touch drawing and the hand-drawn UI theme with custom fonts
- [x] 8. Add optional SQLite persistence for room history and leaderboards, behind a config flag
- [x] 9. Run end-to-end check: start server and client locally, join two browser sessions, verify drawing, guessing, scoring, and leaderboard
- [x] 10. Write the README: how to run locally, how to configure rooms, and how to turn the core into a plugin (npm package + React component + server export)
- [x] 11. Restrict room:start/round:next/game:reset to the host and validate room:join payloads (empty name, invalid code) with explicit error events the client surfaces
- [x] 12. Stop re-sending full strokes/chat on every room:update; send only deltas and have the client merge by id
- [x] 13. Arm the client timer from server-provided round-end timestamp instead of Date.now()
- [x] 14. Add a committed e2e/integration script (and at least one client UI test) covering join, drawing, guessing, scoring, and leaderboard
