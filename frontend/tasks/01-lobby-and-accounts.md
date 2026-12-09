# Frontend 1 — Lobby and accounts

Own the app shell, `/`, `/login`, `/signup`, `/u/:username`, and `/leaderboard`. See [PS 02](../../ps.md), sections 7–10 and 13–14.

## P0 tasks

- [ ] Scaffold the React app under `frontend/`. Add routing, shared navigation, theme, and reusable loading, empty, and error states. Confirm the page layout at 360 px and on desktop.
- [ ] Create the shared REST client and session provider. Use the configured API base URL and agree on token handling with the backend owner. Give the live-game owner a way to obtain the current credentials for Socket.IO.
- [ ] Build signup and login forms with field validation, password visibility, pending state, and inline API errors. Restore the signed-in user on reload, protect player routes, and clear the session on logout or expiration.
- [ ] Build the lobby with quick-pair buttons for `1+0`, `3+2`, `5+0`, and `10+0`, current ratings, and a Play AI link. Show searching and cancel states. Navigate to `/game/:id` only after the server confirms the match.
- [ ] Build the player profile with category ratings, rating history, W/L/D, separate AI results, recent games, and PGN download. Link finished games to `/review/:gameId`.
- [ ] Build a paginated leaderboard with bullet, blitz, and rapid tabs and links to player profiles.

## P1 tasks

- [ ] Add a live-games list with watch links and an online count when the server exposes it.
- [ ] Add rated and casual challenge creation with time control and colour. Copy the invitation link, handle expired links, and open the accepted game. Confirm the acceptance contract with the backend owner.

## Handoff and acceptance

- Publish route registration and session/API usage to the other frontend owners. Wire the lobby to the queue functions from [Frontend 2](02-live-game.md) and its Play AI link to [Frontend 3](03-ai-review-and-admin.md).
- Connect to the auth, profile, game history, PGN, and leaderboard endpoints in PS 02. Temporary fixtures can unblock layout work while live endpoints are in development.
- Verify signup, login, reload, logout, expired session, queue cancellation, and routing on a match. With seeded data, confirm profile filtering, PGN download, and leaderboard pagination.
