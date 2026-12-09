# Frontend 3 — AI play, game review, and admin

Own `/ai`, `/review/:gameId`, and `/admin`. See [PS 02](../../ps.md), sections 7–10 and 12–13. Use the shared board from [Frontend 2](02-live-game.md) and the session and API client from [Frontend 1](01-lobby-and-accounts.md).

## P0 tasks

- [ ] Build AI setup with the agreed level range, colour, and time control. The spec calls for a 1–8 selector and at least six playable strengths. Wire the page to the engine owner's published interface from `frontend/` and keep all implementation out of `localai/`.
- [ ] Create an unrated AI game and wire player and engine moves to the AI-game endpoints. Show thinking, save failures, and completion. Provide a Review link once the game is saved. Guard against stale engine responses when restarting or leaving a game.
- [ ] Build replay for finished games. Load the game and move list, then let players navigate using move selection, playback buttons, and left/right keys.
- [ ] Display an evaluation bar, clickable graph, move classifications, and accuracy per side. Handle mate scores and unavailable analysis. Show progress or a pending state while analysis runs off the UI thread through the agreed integration.

## P1 tasks

- [ ] Reopen saved analysis from the cache and request analysis when it is missing. Confirm whether the analysis API queues backend work or accepts results from the review worker.
- [ ] Add an Explain action for a selected move. Call the coach endpoint with `gameId` and `ply` and show loading, explanation, and retry states for that move.
- [ ] Build the admin-only screen with platform counts, users, and the report queue. Add confirmation and API feedback for account bans and game voids. Verify backend authorization with both test roles.

## Handoff and acceptance

- Confirm AI creation and move saving, analysis, coach, and admin contracts with the backend owner. If the engine interface is pending, use fixtures to build the screens and connect to the real engine when its owner publishes it.
- Verify a finished AI game is saved as unrated and opens in replay. Confirm that selecting a move through the list, graph, or arrow keys keeps the board and evaluation in sync. Check pending and failed analysis states and verify coaching stays tied to the selected move when enabled.
