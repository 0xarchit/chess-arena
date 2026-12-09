# Frontend 2 — Live game and spectating

Own `/game/:id`, `/watch/:id`, the shared chessboard, and the authenticated game and queue Socket.IO client. See [PS 02](../../ps.md), sections 7–10 and 12–13.

## P0 tasks

- [ ] Build a reusable board with drag and tap-to-move, legal target dots, last-move and check highlights, colour orientation, and a promotion picker. Support a read-only mode for replay and spectating.
- [ ] Connect Socket.IO to the session provider from [Frontend 1](01-lobby-and-accounts.md). Expose queue join, leave, and match state for the lobby. Scope room subscriptions to the current game and clean them up on navigation.
- [ ] Join the game and render the server snapshot. Submit UCI moves with promotion and the current move number. Apply confirmed positions and SAN moves, show move errors, and prevent duplicate input while a move is pending. Use local legal moves for hints.
- [ ] Render both clocks from server snapshots and timestamps. Highlight low time and the side to move. Display the opening abort window and use the server result to end the game.
- [ ] Show the game controls allowed by the server, including resign, abort, and draw agreement. Display the result, reason, and exact rating deltas from the server. Add rematch and Review links, and confirm the rematch contract with the backend owner.
- [ ] Show player connection status. After refresh or reconnect, request a full snapshot and restore position, move list, clocks, and chat when enabled. Resume move input after resync.

## P1 tasks

- [ ] Build the read-only watch page with both clocks and viewer count. Add in-game chat with disabled, reconnecting, and error states, plus a report action for participants.

## Handoff and acceptance

- Give [Frontend 3](03-ai-review-and-admin.md) the board interface for FEN, orientation, interaction mode, and move callbacks. Keep multiplayer networking in the game room so the board can serve AI and replay too.
- Use the PS 02 queue and game events. Confirm any rematch, spectator, or resync payloads that are missing from the spec with the backend owner.
- Use two browsers to verify a `3+2` game, clock increments, a special move, a rejected move, a refresh during play, and a server timeout or resignation. Both players should see the same result and rating changes. Check tap-to-move at 360 px and read-only spectating when enabled.
