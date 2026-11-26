# Changelog

## 0.1.0

First release.

- Room lobby: create/join with custom name, lobby size, and round count; shareable room code
- Live shared canvas: batched strokes, color picker, brush width, undo/clear, replay for late joiners
- Turn-based rounds: 60s timer, new random prompt each turn, auto-rotation of the drawer
- Live chat with auto-detected correct guesses, flagged for the room, per-player score tracking
- Speed-based scoring (faster guess = more points) with live scoreboard and final leaderboard
- Reconnection support: late joiners and reconnecting players resync canvas state and scores
- Responsive UI with hand-drawn aesthetic, custom fonts, and mobile-friendly touch drawing
- Optional SQLite persistence for room history and leaderboards behind a config flag
- Host-only room:start / round:next / game:reset with payload validation and explicit error events
- Delta-only room:update payloads; client merges strokes/chat by id
- Client timer armed from server-provided round-end timestamp
- Committed e2e integration script and client UI tests
