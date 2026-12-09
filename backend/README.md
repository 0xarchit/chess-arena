# Chess Arena backend

Node.js 22+, Express, Socket.IO, MongoDB, chess.js, and a server-side Stockfish process for review. The requirements are in [PS 02](../ps.md).

## Run locally

1. Use MongoDB Atlas or start a local MongoDB replica set. For a fresh local instance, start `mongod --replSet rs0 --bind_ip 127.0.0.1 --dbpath <existing-data-directory>`. In `mongosh`, run `rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })` and wait for the node to become primary.
2. In `backend/`, run `npm ci`. Copy `.env.example` to `.env` and set `MONGO_URI`, `JWT_SECRET`, and `CLIENT_URL`. Generate a secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
3. On a demo database, run `npm run seed`. It creates six demo players, an admin, and at least 20 completed rated games with PGNs.
4. Run `npm run dev` or `npm start`. Check `GET http://localhost:5000/health`.

Demo sign-ins are `arena_riya@example.test`, `arena_kabir@example.test`, and `arena_admin@example.test`. The default demo password is `ArenaDemo2026`. These are seed accounts for local evaluation. An optional `DEMO_PASSWORD` applies when new demo accounts are created.

Run `npm test` for chess, clock, rating, and Stockfish tests. Set `TEST_MONGO_URI` to a replica set URI with a database name ending in `_test`, then run `npm run test:integration` for live HTTP and Socket.IO tests. The integration suite creates and drops a uniquely named test database.

## REST API

Import [the Postman collection](Chess-Arena.postman_collection.json) for examples. Paths below use `/api/v1`. Send `Authorization: Bearer <accessToken>` where required. Responses use `{ success: true, data }` or `{ success: false, error: { code, message, details? } }`. PGN is returned as a downloadable file. Lists use `page` and `limit`. The leaderboard also supports `category` and `search`. Game history supports `category`, `mode`, `sort`, and `search` by opponent name.

| Access | Method and path | Purpose |
| --- | --- | --- |
| Public | `POST /auth/register`, `POST /auth/login` | Register or sign in. Returns `accessToken`, `expiresIn`, `refreshToken`, `refreshExpiresAt`, and `user`. |
| Refresh token | `POST /auth/refresh` | Send `{ refreshToken }` to rotate both tokens. Run one refresh at a time and reconnect sockets with the new access token. |
| Signed in | `GET /auth/me`, `POST /auth/logout` | Current user, or revoke the session and disconnect its sockets. |
| Public | `GET /platform`, `GET /games/live` | Online user count and paginated live games. Search by player username and sort by `createdAt` or `-createdAt`. Each game includes `fen`, `turn`, `moveNo`, `lastMove` (square pair or null), and the current spectator connection count in `viewers`. |
| Player | `GET /games/active` | Your current games and their IDs, colours, and deadlines. Optional `mode` filters human and AI games. |
| Player | `POST /friends/requests`, `GET /friends` | Send a request with `{ username }` and list relationships by `status=INCOMING`, `OUTGOING`, or `ACCEPTED` (default). |
| Recipient | `PATCH /friends/requests/:id/accept` | Accept a friend request. Use the accepted friend's username in `POST /challenges` to invite them. |
| Public | `GET /games/:id`, `GET /games/:id/pgn` | Public game snapshot and PGN export. Participant chat is delivered via Socket.IO. |
| Public | `GET /users/:username`, `GET /users/:username/games`, `GET /leaderboard` | Ratings, stats, rating history, recent games, and category rankings. |
| Player | `POST /challenges` | Create a link with time control, rated flag, colour, and optional recipient username in `to`. |
| Player | `GET /challenges` | List your pending challenges. Use `direction=INCOMING` (default) or `OUTGOING`. |
| Public / player | `GET /challenges/:token`, `POST /challenges/:token/accept` | Inspect a link or accept it as a player. Acceptance is idempotent for the accepting player. |
| Player | `POST /challenges/:token/cancel`, `POST /challenges/:token/decline` | Withdraw a link you sent or decline a direct invitation addressed to you. |
| Player | `POST /games/ai` | Create an unrated game with `{ level, colour, timeControl }`. Levels accept 1 through 8. |
| Owner | `POST /games/ai/:id/moves`, `POST /games/ai/:id/resign`, `POST /games/ai/:id/abort` | Persist individual legal plies from the player and the AI, or end the game. Retrying the same ply and move returns the current game without recording the move again. |
| Signed in | `GET /games/:id/analysis`, `POST /games/:id/analysis` | Read or enqueue server analysis. |
| Signed in | `POST /coach/explain`, `GET /games/:id/summary` | Explain one ply or obtain three review moments and a practice suggestion. |
| Player | `GET /puzzles`, `POST /puzzles/:id/:ply/attempt` | List the player's blunder positions and check a submitted `{ uci }`. |
| Participant | `POST /reports` | Report the opponent with `{ gameId, reportedId, reason }`. |
| Admin | `GET /admin/stats`, `GET /admin/users`, `GET /admin/reports` | Admin counts and paginated users and reports. |
| Admin | `PATCH /admin/reports/:id`, `PATCH /admin/users/:id` | Review reports or update a player's `isBanned` and `flagged` fields. |
| Admin | `PATCH /admin/games/:id/void` | Void a finished game and revert its rating and stats transactionally. |

Time controls are `1+0`, `3+2`, `5+0`, and `10+0`. Colours are `w`, `b`, and `random`. Move requests take `{ uci, moveNo, promotion?, positionRevision? }`. `moveNo` is the one-based number of the proposed ply. The snapshot's `moveNo` is the count already applied. Send the snapshot's `positionRevision` after any takeback. Promotion can be the UCI suffix or the separate field.

For review, call `POST /games/:id/analysis` once, then poll `GET` while the HTTP status is 202. `READY` includes evaluations, classifications, and accuracy. A failed job returns `FAILED` and can be retried via POST. Evaluations use White's perspective. Mate is signed and separate from centipawns. The coach accepts `{ gameId, ply }` and returns the lines after the played move and the preferred move. The engine-generated explanation identifies a capture or mate when the opponent's best reply demonstrates one. An optional OpenAI-compatible provider can explain those same facts in plain language.

## Socket.IO

Connect to the API origin with `auth: { token: accessToken }`. Anonymous connections are available for read-only watching. Client events accept an optional Socket.IO acknowledgement with `{ success, data?, error? }`.

| Direction | Event | Payload or behavior |
| --- | --- | --- |
| Client → server | `queue:join` | `{ timeControl, rated }`. |
| Client → server | `queue:leave` | `{}`. |
| Server → client | `queue:state` | `{ queued, since?, timeControl?, rated? }`. |
| Server → client | `queue:suggestion` | `{ kind: "PLAY_AI" }` after 60 seconds. |
| Server → client | `match:found` | `{ gameId, colour, opponent?, rematchOf? }`. |
| Client → server | `game:join`, `game:leave` | `{ gameId }`. Join again on reconnect. AI game owners can subscribe for state, moves and timeouts. AI game moves still use REST. |
| Client → server | `watch:join`, `watch:leave` | `{ gameId }`. |
| Server → client | `game:state` | Full snapshot with FEN, players, moves, clocks, and status. Participants receive chat and opponent presence on join. |
| Client → server | `game:move` | `{ gameId, uci, moveNo, promotion? }`. |
| Server → client | `game:moved` | `{ gameId, san, uci, fen, by, at, timeLeftMs, clocks, turn, moveNo, serverTs, clockRunning, deadlineAt, drawOffer }`. |
| Server → client | `game:error` | `{ event, gameId?, code, message, details? }`. |
| Client → server | `game:resign`, `game:abort`, `game:draw-offer`, `game:draw-accept`, `game:draw-decline`, `game:claim-win`, `game:rematch` | `{ gameId }`. |
| Server → client | `game:draw-offer`, `game:draw-decline` | `{ gameId, colour? }`. |
| Client → server | `game:takeback-request`, `game:takeback-accept`, `game:takeback-decline` | Request with `{ gameId }` in a casual human game. The opponent can respond with `{ gameId, offerId }`. A move clears the pending offer. |
| Server → client | `game:takeback-request`, `game:takeback-accept`, `game:takeback-decline` | `{ gameId, offer: { id, colour } }`. Accept also broadcasts a fresh `game:state` with the restored board and clocks. |
| Server → client | `game:over` | `{ gameId, status, result, reason, clocks, ratingDelta, serverTs }`. Draws use `½-½` in JSON and `1/2-1/2` in PGN. |
| Server → client | `game:rematch` | `{ gameId, requestedBy }`. When both accept, `match:found` carries the new game ID. |
| Server → client | `opponent:status` | `{ gameId, connected, since, claimAt }`. A claim requires a continuous 60-second disconnect while the game is active. |
| Server → client | `watch:viewers` | `{ gameId, viewers }`. |
| Both | `chat:message` | Client sends `{ gameId, text }`. Participants receive the filtered and HTML-escaped text, author, ID, and timestamp. Decode entities into a plain string for text rendering. |
| Both | `chat:toggle` | `{ gameId, disabled }`. |
| Both | `chat:mute` | `{ gameId, muted }`. Mute chat on your own tabs. Your snapshots contain `chatMuted` and omit chat messages while muted. Unmuting restores the chat history. |
| Server → client | `challenge:received`, `challenge:accepted` | Invitation or `{ gameId, colour }`. |
| Server → client | `challenge:closed` | `{ token, status }` with `CANCELLED` or `DECLINED`. |

Clock values are milliseconds at the given server timestamp. Animate only the side to move, and only when `clockRunning` is true. A human game's first move starts the clocks. MongoDB stores deadlines and the ticker applies timeouts without client messages. Ratings use a flat K of 32 by default. Rated game completion and voiding use MongoDB transactions. Matchmaking queues, presence notifications, and analysis scheduling assume one long-running backend instance. For deployment, point MongoDB at a replica set and authorize the frontend origin in `CLIENT_URL`.

## Frontend integration pending

- Wire forms, protected pages, lobby, invitation links, match navigation, and account logout to the documented contracts.
- Connect the browser-owned Stockfish worker to the AI play screens. Map level to engine difficulty and submit both sides' legal plies in order. Verify the thinking state and browser responsiveness.
- Integrate board interactions, visible clock syncing, chat, spectators, reconnect, rematch, and the disconnect-claim countdown. Run the two-browser demo and capture the timeout and rejected move.
- Connect profile, leaderboards, review and coach screens, puzzles, and moderation to the backend. Verify charts, errors, and permission states in the UI.
- Wire casual takeback controls and send the current position revision with each move. Premoves need board interaction. Multi-instance Socket.IO is an optional deployment extension.
- Record the demo and verify the deployed frontend against the deployed API once the team has hosting and a deployment database.
