# Chess Arena backend

Node.js 22+, Express, Socket.IO, MongoDB, chess.js, and a server-side Stockfish process for review. The requirements are in [PS 02](../ps.md).

## Run locally

1. Use MongoDB Atlas or start a local MongoDB replica set. For a fresh local instance, start `mongod --replSet rs0 --bind_ip 127.0.0.1 --dbpath <existing-data-directory>`. In `mongosh`, run `rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })` and wait for the node to become primary.
2. In `backend/`, run `npm ci`. Copy `.env.example` to `.env` and set `MONGO_URI`, `JWT_SECRET`, and `CLIENT_URL`. Generate a secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
3. On a demo database, set `DEMO_PASSWORD` and run `npm run seed`. It creates six demo players, a read-only demo admin, and at least 20 completed rated games with PGNs.
4. Run `npm run dev` or `npm start`. Check `GET http://localhost:5000/health`.

Choose a demo account on the sign-in screen. The API uses its server-side `DEMO_PASSWORD` to verify the seeded account. Rerun the seed when setting up an existing demo database or rotating the password, then restart the backend with the same value. Seeding keeps each demo player's games and ratings and revokes their stored sessions when their password changes.

Run `npm test` for chess, clocks, ratings, Stockfish, and local rate-limit tests. Set `TEST_MONGO_URI` to a replica set URI with a database name ending in `_test`, then run `npm run test:integration` for live HTTP and Socket.IO tests. The suite creates and drops a uniquely named test database. Set `TEST_VALKEY_URL` to a disposable local Valkey instance to verify shared quotas, timeouts, and recovery.

### Provision a moderator

Set `ADMIN_USERNAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in a private shell, then run `npm run admin:provision` against the intended database. Use a new identity and a private password. Sign in at `/admin/login`. The seeded demo account shows sample records and has read-only access.

### Public list cache

Set `VALKEY_URL` to the TLS URI supplied by Aiven for Valkey. The default lobby page is cached for up to five seconds, and the first unfiltered leaderboard page for up to 30 seconds per category. Committed game changes, new registrations, and moderation invalidate the affected lists. Current viewer counts still come from Socket.IO. Concurrent misses for the same list share one MongoDB read. If Valkey is waking up or a command exceeds its 75 ms budget, the API uses MongoDB. `arena.cache_hits`, `arena.cache_misses`, and `arena.cache_unavailable` track cache use.

### API rate limits

Valkey refills and deducts tokens atomically using its own clock. The shared IP check runs before body parsing and session lookups. Protected routes charge a verified account after authentication. Public lobby and leaderboard reads charge the guest bucket.

| Policy | Identity | Allowance |
| --- | --- | --- |
| All REST requests under `/api/v1` | Client IP or IPv6 /56 | 400/min, burst of 150 |
| Guest REST requests | Client IP or IPv6 /56 | 400/min, burst of 60 |
| Authenticated REST requests | Account | 400/min, burst of 60 |
| Unauthenticated account operations | Client IP or IPv6 /56 | 100 per 15-minute window |
| Password sign-in | Client IP and normalized email | 1/min, burst of 5 |
| Recovery email and password reset | Client IP or IPv6 /56 | 8 per 15-minute window |
| Review submission | Account | 6/min, burst of 2 |
| Coach explanation | Account | 10/min, burst of 3 |

Exhausted quotas return `429 RATE_LIMITED` with `Retry-After` in seconds. Repeated recovery email requests within 60 seconds receive the same `202` as the initial request. The coach makes up to two external calls at once per process and uses its Stockfish explanation when both slots are busy. Review status reads use the normal REST limits.

Use `TRUST_PROXY` only for the known proxy path. If environments share Valkey, give each a distinct `RATE_LIMIT_NAMESPACE`. The first `CLIENT_URL` origin is the default. A stable namespace and signing secret preserve quotas across app restarts. Set the Valkey eviction policy to `noeviction` so memory pressure surfaces as a write failure. [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/) · [Aiven memory settings](https://aiven.io/docs/products/valkey/concepts/memory-usage)

If configured Valkey is unavailable, bounded local quotas keep REST working with smaller bursts. Recovery email temporarily returns `503` with `Retry-After`, and coaching uses the Stockfish explanation. Saved recovery codes still work. Without `VALKEY_URL`, the app uses local quotas for development. Health probes, static assets, and Socket.IO event handling are outside the REST quotas.

Grafana receives `arena.rate_limit_denied_<policy>`, `arena.rate_limit_fallback`, `arena.rate_limit_valkey_errors`, `arena.rate_limit_valkey_timeouts`, and `arena.rate_limit_valkey_latency`. Railway request traces include the Valkey script calls.

### Production browser assets

The backend serves JavaScript, stylesheets, fonts, images, and the versioned Stockfish files to same-origin browsers and the frontend origins in `CLIENT_URL`. Browser requests from other origins get `403` before the file is read. This limits browser hotlinking. The headers describe the request origin and can be emulated by a direct HTTP client. Stockfish license and source notices remain publicly readable.

### Grafana Cloud telemetry

Set `ARENA_TELEMETRY_OTLP_ENDPOINT` to the HTTPS base URL ending in `/otlp`, set `ARENA_TELEMETRY_OTLP_PROTOCOL=http/protobuf`, and copy the Grafana Cloud headers to `ARENA_TELEMETRY_OTLP_HEADERS`. The backend decodes header values such as `Authorization=Basic%20…`. Use an access policy with metrics and logs write permissions. The built-in exporter also accepts `http/json`. The previous shared `OTEL_EXPORTER_OTLP_*` settings remain supported for metrics and logs while app tracing is disabled.

### Railway request tracing

Enable tracing for the service in the target Railway environment. If the service has an existing external collector, move its endpoint, protocol, and headers to `ARENA_TELEMETRY_OTLP_*` before removing the shared OTLP overrides. Railway supplies the trace endpoint, protocol, headers, and service identity on deploy.

Set `ARENA_TRACING_ENABLED=true`, `OTEL_METRICS_EXPORTER=none`, and `OTEL_LOGS_EXPORTER=none` for the tracing SDK. The separate Grafana exporter continues to use its own configuration. After deploying the new image, request `/api/v1/leaderboard?category=blitz&limit=10` and look up the response's `x-railway-trace-id` in Railway. Use a cold cache to check MongoDB and a warm cache to check Valkey. [Railway Node.js tracing guide](https://docs.railway.com/observability/tracing/nodejs)

### Backups and restore

The export reads game, account, and rating documents at one MongoDB snapshot timestamp, so play can continue during the export. Sessions are excluded. The archive contains account data, so keep it encrypted with age, use a private B2 bucket dedicated to this project, and store the age identity separately. Keep B2 overages disabled. [Backup workflow](../.github/workflows/backups.yml)

1. Generate an age identity with `age-keygen -o arena-backup.key`. Keep the identity in secure storage and put its public recipient in the repository variable `BACKUP_RECIPIENT`.
2. Create a dedicated Atlas database user with `read` on the arena database. Set its named-database URI as the `BACKUP_MONGO_URI` secret in the GitHub `backups` environment. When the runner can already reach Atlas, this URI is the only Atlas setting the workflow needs.
3. Set repository variable `B2_BUCKET_NAME` for the private bucket. Set `B2_KEY_ID` and `B2_APPLICATION_KEY` in the `backups` environment for a key scoped to that bucket and the `chess-arena/` prefix, with bucket listing and file listing, write, and delete capabilities. The upload verifies the encrypted file's checksum, counts old versions, and keeps up to seven copies under 8 GB.
4. Create a second B2 key scoped to the same bucket and prefix with bucket listing and file listing and reading. Set it as `B2_RESTORE_KEY_ID` and `B2_RESTORE_APPLICATION_KEY` in the `restore-drill` environment. Save the age identity as `BACKUP_RESTORE_IDENTITY` there and restrict the environment to `main`.
5. Create Healthchecks.io checks for the backup at `37 2 * * *` and restore drill at `19 4 1 * *`, both in UTC. Set `BACKUP_CHECK_URL` and `RESTORE_CHECK_URL` in their corresponding environments. Set repository variables `BACKUPS_ENABLED=true` and `RESTORE_DRILLS_ENABLED=true` once the two jobs are configured. Run both manually from Actions to verify the credentials and alerts.

For a restricted Atlas IP access list, opt in with the repository variable `ATLAS_TEMPORARY_IP_ACCESS=true`. Set `ATLAS_PROJECT_ID` as a repository variable and store `ATLAS_CLIENT_ID` and `ATLAS_CLIENT_SECRET` in the `backups` environment for a service account with **Project Network Access Manager**. The runner requests an entry for its IPv4 address that expires after 40 minutes.

The monthly job restores only into a disposable local replica set. It recreates application indexes, replays a finished rated game's PGN, and checks both players' rating entries. To rehearse locally, export with `BACKUP_MONGO_URI` using `node backend/scripts/mongo-snapshot.js export snapshot.gz`. Decrypt a stored archive with `age`, then run `node backend/scripts/mongo-snapshot.js restore snapshot.gz` with `RESTORE_MONGO_URI` pointing at an empty loopback database ending in `_test`. Use a snapshot from a dataset with at least one completed rated game. Treat the backups as credential-bearing data and let old copies expire under the retention policy.

## REST API

Analysis requests are stored in MongoDB. One worker claims jobs with an expiring lease, renews it as Stockfish progresses, and retries an interrupted review up to three attempts. A graceful shutdown releases the current job for the next process. Completed results remain available through the same review endpoints. The review page pauses polling while hidden. The dashboard can use `arena.review_queue_size` and `arena.review_wait` to measure the backlog.

Import [the Postman collection](Chess-Arena.postman_collection.json) for examples. Paths below use `/api/v1`. Send `Authorization: Bearer <accessToken>` where required. Responses use `{ success: true, data }` or `{ success: false, error: { code, message, details? } }`. PGN is returned as a downloadable file. Lists use `page` and `limit`. The leaderboard also supports `category` and `search`. Game history supports `category`, `mode`, `sort`, and `search` by opponent name.

| Access | Method and path | Purpose |
| --- | --- | --- |
| Public | `POST /auth/register`, `POST /auth/login` | Register or sign in. Returns `accessToken`, `expiresIn`, `refreshToken`, `refreshExpiresAt`, and `user`. |
| Public demo | `POST /auth/demo` | Send `{ account: "arena_riya" }` to sign in to a seeded demo identity when demo sign-in has been configured. |
| Refresh token | `POST /auth/refresh` | Send `{ refreshToken }` to rotate both tokens. Run one refresh at a time and reconnect sockets with the new access token. |
| Signed in | `GET /auth/me`, `POST /auth/logout` | Current user, or revoke the session and disconnect its sockets. |
| Signed in | `POST /auth/logout-all` | Revoke every session and disconnect its sockets. Use individual sign-out for shared demo accounts. |
| Player | `POST /auth/recovery/code` | Verify `{ password }` and generate one single-use recovery code. Save it privately. Generating a new code replaces the previous one. |
| Public | `GET /auth/recovery/options`, `POST /auth/recovery/email`, `POST /auth/recovery/reset` | Check email availability, request a code with `{ email }`, or reset with `{ code, password }`. Password reset revokes existing sessions. Email uses a Maileroo sending key in `MAILEROO_API_KEY` and a verified address in `MAILEROO_SENDER`. |
| Player | `GET /auth/account/export`, `DELETE /auth/account` | Download your account data or confirm deletion with `{ password }`. Opponents retain their PGNs and rating history with the deleted player anonymised. |
| Public | `GET /platform`, `GET /games/live` | Online user count and paginated public live games. Search by player username and sort by `createdAt` or `-createdAt`. Each game includes `fen`, `turn`, `moveNo`, `lastMove` (square pair or null), and the current spectator connection count in `viewers`. |
| Player | `GET /games/active` | Your current games and their IDs, colours, and deadlines. Optional `mode` filters human and AI games. |
| Player | `POST /friends/requests`, `GET /friends` | Send a request with `{ username }` and list relationships by `status=INCOMING`, `OUTGOING`, or `ACCEPTED` (default). |
| Recipient | `PATCH /friends/requests/:id/accept` | Accept a friend request. Use the accepted friend's username in `POST /challenges` to invite them. |
| Either friend | `DELETE /friends/:id` | Remove an accepted friendship by its ID from the friends list. |
| Public or authorized | `GET /games/:id`, `GET /games/:id/pgn` | Snapshot and PGN for a public game, a participant's own game, or a human game viewed by a full admin. Participant chat is delivered via Socket.IO. |
| Participant | `PATCH /games/:id/visibility` | Send `{ allowed: true }` or `{ allowed: false }`. Both players must allow spectators. Returns `{ public, optedIn, opponentOptedIn, revision }` from the caller's perspective. |
| Public | `GET /users/:username`, `GET /users/:username/games`, `GET /leaderboard` | Ratings, stats, and public games. Sign in to see your full game history and the game IDs for your private rating history entries. |
| Player | `POST /challenges` | Create a link with time control, rated flag, colour, and optional recipient username in `to`. |
| Player | `GET /challenges` | List your pending challenges. Use `direction=INCOMING` (default) or `OUTGOING`. |
| Public / player | `GET /challenges/:token`, `POST /challenges/:token/accept` | Inspect a link or accept it as a player. Acceptance is idempotent for the recipient. Once accepted, only participants can inspect the game ID on the invitation. |
| Player | `POST /challenges/:token/cancel`, `POST /challenges/:token/decline` | Withdraw a link you sent or decline a direct invitation addressed to you. |
| Player | `POST /games/ai` | Create an unrated game with `{ level, colour, timeControl }`. Levels accept 1 through 8. |
| Owner | `POST /games/ai/:id/moves`, `POST /games/ai/:id/resign`, `POST /games/ai/:id/abort` | Persist individual legal plies from the player and the AI, or end the game. Retrying the same ply and move returns the current game without recording the move again. |
| Signed in with game access | `GET /games/:id/analysis`, `POST /games/:id/analysis` | Read or enqueue server analysis. |
| Signed in with game access | `POST /coach/explain`, `GET /games/:id/summary` | Explain one ply or obtain three review moments and a practice suggestion. |
| Player | `GET /puzzles`, `POST /puzzles/:id/:ply/attempt` | List the player's blunder positions and check a submitted `{ uci }`. |
| Participant | `POST /reports` | Report the opponent with `{ gameId, reportedId, reason }`. |
| Admin | `GET /admin/stats`, `GET /admin/users`, `GET /admin/reports` | Admin counts and paginated users and reports. Users accept `state=flagged` or `state=banned`. |
| Admin | `PATCH /admin/reports/:id`, `PATCH /admin/users/:id` | Review an open report or update a player's `isBanned` and `flagged` fields. Send a moderation `reason`. A competing report decision returns `409 REPORT_RESOLVED`. |
| Admin | `PATCH /admin/games/:id/void` | Send a `reason` to void a finished game and revert its rating and stats transactionally. |

Time controls are `1+0`, `3+2`, `5+0`, and `10+0`. Colours are `w`, `b`, and `random`. Move requests take `{ uci, moveNo, promotion?, positionRevision? }`. `moveNo` is the one-based number of the proposed ply. The snapshot's `moveNo` is the count already applied. Send the snapshot's `positionRevision` after any takeback. Promotion can be the UCI suffix or the separate field.

For review, call `POST /games/:id/analysis` once, then poll `GET` while the HTTP status is 202. `READY` includes evaluations, classifications, and accuracy. A failed job returns `FAILED` and can be retried via POST. Evaluations use White's perspective. Mate is signed and separate from centipawns. The coach accepts `{ gameId, ply }` and returns the lines after the played move and the preferred move. The engine-generated explanation identifies a capture or mate when the opponent's best reply demonstrates one. An optional OpenAI-compatible provider can explain those same facts in plain language.

## Socket.IO

Connect to the API origin with `auth: { token: accessToken }`. Anonymous connections are available for read-only watching. Client events accept an optional Socket.IO acknowledgement with `{ success, data?, error? }`.

| Direction | Event | Payload or behavior |
| --- | --- | --- |
| Client → server | `queue:join` | `{ timeControl, rated }`. |
| Client → server | `queue:leave` | `{}`. The acknowledgement includes `{ queued: false, left }`. When the match was already made, `left` is false and the client opens the game. |
| Server → client | `queue:state` | `{ queued, since?, timeControl?, rated?, otherPlayers? }`. While queued, `otherPlayers` counts other accounts searching the same format and rated setting. Zero means the server keeps the request open for a future opponent. |
| Server → client | `queue:suggestion` | `{ kind: "PLAY_AI" }` after 60 seconds. |
| Server → client | `match:found` | `{ gameId, colour, opponent?, rematchOf? }`. |
| Client → server | `game:join`, `game:leave` | `{ gameId }`. Join again on reconnect. AI game owners can subscribe for state, moves and timeouts. AI game moves still use REST. |
| Client → server | `watch:join`, `watch:leave` | `{ gameId }`. Watching requires both players' consent. |
| Server → client | `game:visibility` | `{ gameId, public, optedIn, opponentOptedIn, revision }` for each participant. |
| Server → client | `watch:revoked` | `{ gameId }` after a player makes the game private. The server removes spectators and the watch view clears the board. |
| Server → client | `game:state` | Full snapshot with FEN, players, moves, clocks, status, and `positionRevision`. Participants also receive chat, `chatMuted`, `takebackOffer`, and opponent presence on join. |
| Client → server | `game:move` | `{ gameId, uci, moveNo, promotion? }`. |
| Server → client | `game:moved` | `{ gameId, san, uci, fen, by, at, timeLeftMs, clocks, turn, moveNo, serverTs, clockRunning, deadlineAt, drawOffer, positionRevision, takebackOffer }`. |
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
| Server → client | `friends:changed` | Both players receive `{ id, status }` when a friendship is requested, accepted or removed. Status is `PENDING`, `ACCEPTED` or `REMOVED`. |

Clock values are milliseconds at the given server timestamp. Animate only the side to move, and only when `clockRunning` is true. A human game's first move starts the clocks. MongoDB stores deadlines and the ticker applies timeouts without client messages. Ratings use a flat K of 32 by default. Rated game completion and voiding use MongoDB transactions. Matchmaking queues, presence notifications, and analysis scheduling assume one long-running backend instance. For deployment, point MongoDB at a replica set and authorize the frontend origin in `CLIENT_URL`.

## Frontend

The React app uses these contracts for session refresh, resumed games, friends, challenges and live rooms. Live moves include the current `positionRevision`, so an older move cannot overwrite a position restored by a takeback. [Frontend setup](../frontend/README.md)
