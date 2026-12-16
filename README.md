# Chess Arena

[![CI and container checks](https://github.com/0xarchit/chess-arena/actions/workflows/ci.yml/badge.svg)](https://github.com/0xarchit/chess-arena/actions/workflows/ci.yml)

Play rated chess online, take on Stockfish in your browser, or follow a live game as a spectator. After a game, replay the moves, see where the evaluation changed, and practise positions from your own blunders.

**[Play online](https://go.0xarchit.is-a.dev/chess-arena-live) · [Watch the demo](https://go.0xarchit.is-a.dev/chess-arena-ytvideo)**

[Tech stack](#tech-stack) · [Run locally](#run-locally) · [Demo accounts](#demo-accounts) · [Standalone AI demo](localai/README.md#run-the-browser-demo) · [API documentation](#api-documentation) · [Deployment](#deployment) · [Contributing](#contributing)

## Features

| Feature | What you can do |
| --- | --- |
| **Play online** | Choose `1+0` (bullet), `3+2` or `5+0` (blitz), or `10+0` (rapid). Rated matchmaking starts within 100 Elo and widens by 50 points every 10 seconds. Results update the rating for that time category. |
| **Play with friends** | Add a friend, send a direct challenge, or share an invitation link. Choose the clock, colour, and whether the game is rated. Either player can remove a friendship. |
| **Play or watch a live game** | The server validates moves, applies increments, and calls timeouts. Players can offer a draw, resign, request a rematch, and resume after reconnecting. Casual opponents can agree to a takeback. Matches start private. Both players can enable spectators in the match room or review, and either can make the game private again. Chat stays with the players. |
| **Play Stockfish** | Choose a colour and one of eight levels. Stockfish 19 Lite searches in a Web Worker on your device. The arena saves the unrated game for review. |
| **Study a game** | Replay moves on the board, follow the evaluation graph, compare the played move with the engine line, and see accuracy for each side. The puzzle trainer draws positions from your analysed blunders. |
| **Track your results** | Profiles show ratings, game history, and PGN downloads. Separate leaderboards track bullet, blitz, and rapid ratings. |
| **Moderate games** | Admins can review player reports, flag or ban accounts, and void a finished game to reverse its rating changes. |

## Run locally

Install Git and Node.js 24 with npm to match CI and Docker. If you use Node.js 22, the backend startup scripts require 22.9 or later. Use a MongoDB replica set or sharded cluster so the backend can save a rated game’s result and both players’ rating updates in one transaction.

### 1. Install the app

```sh
git clone https://github.com/0xarchit/chess-arena.git
cd chess-arena
npm --prefix backend ci
npm --prefix frontend ci
cp backend/.env.example backend/.env
```

### 2. Connect MongoDB and set a signing secret

In `backend/.env`, set `MONGO_URI` to your database connection string. For **MongoDB Atlas**, create a database user, allow your machine’s IP address, and include a database name such as `chess_arena` in the URI. [Atlas connection guide](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/)

<details>
<summary>Use a local MongoDB replica set instead</summary>

Install MongoDB Community Server and MongoDB Shell. In a separate terminal, create a data directory outside the checkout and start a single-node replica set.

```sh
cd ~
mkdir chess-arena-data
mongod --dbpath chess-arena-data --bind_ip 127.0.0.1 --port 27017 --replSet rs0
```

Leave `mongod` running. Open the MongoDB shell in another terminal.

```sh
mongosh "mongodb://127.0.0.1:27017/?directConnection=true"
```

Run the first line once. Repeat the second until it returns `true`. The example `MONGO_URI` already points to this replica set.

```javascript
rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })
db.hello().isWritablePrimary
```

</details>

Generate a signing secret and paste the output into `JWT_SECRET` in `backend/.env`. Keep the default `CLIENT_URL=http://localhost:5173` for local development.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### 3. Start the API and frontend

From the repository root, start the API. To create six demo players, a read-only demo admin, and 20 finished rated games in a fresh development database, set `DEMO_PASSWORD` in `backend/.env` and run the optional seed.

```sh
npm --prefix backend run seed
npm --prefix backend run dev
```

In the **second terminal**, also from the repository root, start Vite. It prepares the Stockfish worker and WASM assets and proxies `/api` and `/socket.io` to the backend on port `5000`.

```sh
npm --prefix frontend run dev
```

Open the app. To check the API separately, look for `"database":"connected"` in its health response. [Local app](http://localhost:5173) · [Local API health](http://localhost:5000/health)

### Demo accounts

The account buttons sign in directly using the demo accounts created by `npm run seed`. Keep `DEMO_PASSWORD` in the backend environment. After changing the password, rerun the seed and restart the API with the same value.

| Account | Email | Sign-in page |
| --- | --- | --- |
| Riya · player | `arena_riya@example.test` | `/login` |
| Kabir · player | `arena_kabir@example.test` | `/login` |
| Read-only demo admin | `arena_admin@example.test` | `/admin/login` |

Create a separate administrator for report decisions, bans, and rating reversals. [Admin provisioning](backend/README.md#provision-a-moderator)

### Play your first match

1. Sign in as **Riya** in one browser window and **Kabir** in a private window or a second browser profile. Each player needs a separate session.
2. In both lobbies, select **Find a match** and choose the same clock. In `3+2`, each player starts with three minutes and gains two seconds per move. If nobody else is searching that format, the first player stays queued until an opponent joins or they cancel.
3. Make a move as White. Refresh either window to see the board, move list, and clocks restored. A third, signed-out window can follow the game at `/watch/<game-id>`.
4. Finish the game and open its review from game history. For a solo session, choose **Play vs AI** in the lobby.

## Tech stack

| Area | Technology | How Chess Arena uses it |
| --- | --- | --- |
| Frontend | React 18, React Router 6, Vite 5, Three.js | Game, lobby, review, and moderation screens. Three.js renders the landing-page chess set. |
| API and realtime | Node.js 24, Express 5, Socket.IO 4, Zod | REST endpoints, authenticated game rooms, matchmaking, and payload validation. |
| Chess rules | chess.js 1.4 | Server-side move validation, position replay, draw detection, and PGN export. |
| Chess engine | Stockfish 19 Lite, WebAssembly, Web Workers, UCI | Browser search for AI moves and hints. A server subprocess evaluates completed games for review. |
| Identity | JWT, bcryptjs, `logins` collection | Signed access tokens, hashed passwords, and rotating refresh tokens. |
| Persistence | MongoDB Atlas, Mongoose 9 | Game snapshots, clock deadlines, Elo history, moderation audits, and review jobs. |
| API quotas and public cache | Redis, @redis/client | Shared REST token buckets and short-lived caching for lobby and leaderboard queries. The service connects through `VALKEY_URL`. |
| Recovery and coaching | Maileroo, optional OpenAI-compatible API | Sends password-reset emails and can explain moves using Stockfish analysis. |
| Observability | OpenTelemetry, Railway Tracing, Grafana Cloud | Traces app requests and dependencies in Railway and exports app metrics and errors to Grafana. |
| Hosting and releases | Docker, GitHub Actions, GitHub Container Registry, Railway | Builds and verifies tagged images. Railway serves the built frontend and API from the same container. |
| Backups | GitHub Actions, age, Backblaze B2, Healthchecks.io | Encrypts database snapshots, runs an isolated restore drill, and reports each job's outcome. |

### Technical details

- **Server authority.** Moves carry a UCI move, the expected ply, and a position revision that changes after a takeback. The server checks whose turn it is and computes time from its own clock. Reconnecting clients receive the current FEN, moves, and clocks. PGNs are generated from recorded game data.
- **Session and role checks.** The API checks the current session and role behind each access token. Moderation decisions and their audit entries are committed together. The demo admin has read-only access to sample data.
- **API rate limits.** Redis stores token buckets for the shared client IP, guests, and verified accounts. Sign-in, recovery, review submission, and coaching have tighter quotas. Socket.IO applies its own event limits. [Rate-limit policies](backend/README.md#api-rate-limits)
- **Local search and durable reviews.** The browser sends the current FEN and search level to Stockfish. Hints highlight the suggested squares. Review jobs persist in MongoDB and can be reclaimed when their lease expires.
- **Single-instance operation.** Matchmaking and socket presence live in the server process. Game state and deadlines survive restarts in MongoDB. If Redis is unavailable, public reads fall back to MongoDB.

[Frontend](frontend/README.md) · [Backend](backend/README.md) · [Standalone browser engine](localai/README.md)

<details>
<summary>Architecture and diagrams</summary>

### Data-flow diagrams (DFDs)

#### Level 0 · System context

```mermaid
flowchart LR
    accTitle: Chess Arena system context
    accDescr: Players, spectators, and moderators exchange data with Chess Arena. Maileroo delivers recovery emails to a player's inbox.
    Player["Player"]
    Spectator["Spectator"]
    Moderator["Moderator"]
    Arena(("0. Chess Arena"))
    Mail["Maileroo"]

    Player -->|"Sign-in, moves, requests and reports"| Arena
    Arena -->|"Tokens, game state and reviews"| Player
    Spectator -->|"Watch request"| Arena
    Arena -->|"Public board, clocks and result"| Spectator
    Moderator -->|"Sign-in and moderation decisions"| Arena
    Arena -->|"Reports, evidence and outcomes"| Moderator
    Arena -->|"Reset email recipient and code"| Mail
    Mail -->|"Recovery email"| Player
```

#### Level 1 · Application data flows

The data stores below group MongoDB collections by responsibility. [Database models](backend/src/db.js)

```mermaid
flowchart TB
    accTitle: Chess Arena level one data flow
    accDescr: The account, game, review, and moderation processes use MongoDB. REST traffic also checks API quotas in Redis.
    Player["Player"]
    Spectator["Spectator"]
    Moderator["Moderator"]
    Mail["Maileroo"]
    Identity("1. Accounts and sessions")
    Play("2. Live play and spectating")
    Review("3. Game review")
    Moderation("4. Moderation")
    Accounts[("D1 Users and sessions")]
    Games[("D2 Games, chat and rating history")]
    Reviews[("D3 Review jobs and analysis")]
    Reports[("D4 Reports and moderation audits")]
    Quotas[("D5 REST quotas in Redis")]

    Player <-->|"Sign-in, reset, tokens"| Identity
    Moderator <-->|"Sign-in and tokens"| Identity
    Identity <-->|"Accounts and sessions"| Accounts
    Identity <-->|"Sign-in and recovery budgets"| Quotas
    Identity -->|"Recipient and code"| Mail
    Mail -->|"Recovery email"| Player
    Player <-->|"Queue, moves, snapshots"| Play
    Spectator <-->|"Watch and live state"| Play
    Play <-->|"Moves, clocks, ratings"| Games
    Play <-->|"Player ratings and stats"| Accounts
    Player <-->|"Request, progress, review"| Review
    Games -->|"Recorded positions"| Review
    Review <-->|"Jobs and results"| Reviews
    Review <-->|"Review and coaching budgets"| Quotas
    Player -->|"Player report"| Moderation
    Moderator <-->|"Reports and decisions"| Moderation
    Moderation <-->|"Reports and audits"| Reports
    Moderation <-->|"Flags, bans, sessions"| Accounts
    Moderation <-->|"Evidence and voids"| Games
```

### High-level design (HLD)

#### Application components

```mermaid
flowchart TB
    accTitle: Chess Arena application components
    accDescr: The React app runs a Stockfish worker in the browser. One Railway container hosts the API, Socket.IO, game logic, and review runner. The API uses Redis for quotas and public reads.
    subgraph Browser["Browser"]
        UI["React app"]
        LocalEngine["Stockfish WASM Web Worker"]
        UI <-->|"FEN and best move"| LocalEngine
    end

    subgraph Railway["Railway · one Docker container"]
        HTTP["Express API and static assets"]
        Limits["REST quotas"]
        Realtime["Socket.IO, matchmaking and presence"]
        Game["Game service and clock deadlines"]
        Review["Review runner"]
        Engine["Stockfish subprocess"]
        HTTP --> Game
        Realtime --> Game
        HTTP --> Review
        HTTP --> Limits
        Review <-->|"UCI commands and evaluations"| Engine
    end

    Atlas[("MongoDB Atlas")]
    Redis[("Redis")]
    UI <-->|"HTTPS"| HTTP
    UI <-->|"Socket.IO events"| Realtime
    HTTP <-->|"Accounts, sessions and moderation"| Atlas
    Game <-->|"Moves, clocks and ratings"| Atlas
    Review <-->|"Review jobs and results"| Atlas
    HTTP <-->|"Cached public reads"| Redis
    Limits <-->|"Atomic quota checks"| Redis
```

#### Releases, backups, and monitoring

```mermaid
flowchart TB
    accTitle: Chess Arena deployment and recovery
    accDescr: GitHub Actions publishes tagged images, stores encrypted backups in B2, and runs a restore drill with disposable MongoDB.
    Git["GitHub repository"]
    CI["GitHub Actions CI"]
    GHCR["GitHub Container Registry"]
    Railway["Railway service"]
    Atlas[("MongoDB Atlas")]
    Grafana["Grafana Cloud"]
    Traces["Railway Tracing"]
    Backup["Nightly backup job"]
    B2[("Private Backblaze B2 bucket")]
    Drill["Monthly restore drill"]
    Disposable[("Disposable MongoDB replica set")]
    Checks["Healthchecks.io"]

    Git -->|"Version tag"| CI
    CI -->|"Verified container image"| GHCR
    GHCR -->|"Selected release image"| Railway
    Railway <-->|"Application data"| Atlas
    Railway -->|"OTLP metrics and errors"| Grafana
    Railway -->|"OTLP application traces"| Traces
    Atlas -->|"Read-only snapshot"| Backup
    Backup -->|"age-encrypted archive"| B2
    B2 -->|"Latest verified archive"| Drill
    Drill -->|"Restore and verify game and ratings"| Disposable
    Backup -->|"Job outcome"| Checks
    Drill -->|"Job outcome"| Checks
```

### Low-level design (LLD)

#### REST quota check

```mermaid
sequenceDiagram
    accTitle: REST rate limiting
    accDescr: The API checks IP and account budgets in Redis. Local limits cover ordinary traffic during a Redis outage.
    participant Client
    participant API as Express API
    participant Redis

    Client->>API: REST request
    API->>Redis: Check client IP and guest budgets
    opt Protected route passes the IP check
        API->>API: Verify session and account
        API->>Redis: Check account and route budgets
    end
    opt Redis is unavailable
        API->>API: Apply local quotas and provider fallback
    end
    alt A quota is exhausted
        API-->>Client: 429 with Retry-After
    else Recovery email quota is unavailable
        API-->>Client: 503 with Retry-After
    else Quotas allow the request
        API-->>Client: Endpoint response
    end
```

#### Rated multiplayer move

```mermaid
sequenceDiagram
    accTitle: Rated multiplayer move
    accDescr: A move is validated and committed before Socket.IO broadcasts it. Completing a rated game saves its Elo changes in the same transaction.
    participant Player as Player
    participant Socket as Socket.IO
    participant Game as Game service
    participant DB as MongoDB
    participant Room as Other clients

    Player->>Socket: game:move<br/>gameId, uci, moveNo, positionRevision
    Socket->>Game: Move and authenticated player
    Game->>DB: Read game in a transaction
    Game->>Game: Check clock, turn, ply,<br/>revision and move legality
    alt Clock deadline already passed
        Game->>DB: Commit timeout and ratings
        Game->>Socket: Publish the result
        Socket-->>Room: game:over
        Socket-->>Player: GAME_OVER
    else Illegal move or stale position
        Game-->>Socket: Return validation error
        Socket-->>Player: Reject move
    else Valid move before the deadline
        Game->>DB: Save move, FEN,<br/>clocks and deadline
        opt Rated game finishes
            Game->>DB: Save result, ratings<br/>and Elo history
        end
        DB-->>Game: Commit transaction
        Game->>Socket: Publish committed update
        Socket-->>Room: game:moved
        opt Game finishes
            Socket-->>Room: game:over
        end
        Socket-->>Player: Accepted ply
    end
```

#### Browser Stockfish search

```mermaid
sequenceDiagram
    accTitle: Browser Stockfish search
    accDescr: The browser searches for AI replies and hints. The game API validates and saves opponent moves.
    participant UI as AI game page
    participant Engine as Stockfish worker
    participant API as Game API

    UI->>Engine: Search with FEN and level
    Engine-->>UI: bestmove
    alt AI opponent turn
        UI->>API: POST /api/v1/games/ai/:id/moves<br/>with uci and moveNo
        API->>API: Validate and save move
        API-->>UI: Updated game snapshot
    else Player requests a hint
        UI->>UI: Highlight the suggested squares
    end
```

#### Post-game analysis

```mermaid
sequenceDiagram
    accTitle: Post-game analysis
    accDescr: The review API looks up saved analyses or queues work. The runner leases the job, evaluates recorded positions, and persists the result.
    participant Client as Browser
    participant API as Review API
    participant DB as MongoDB
    participant Runner as Review runner
    participant Engine as Stockfish

    Client->>API: POST /api/v1/games/:id/analysis
    API->>DB: Check game and saved analysis
    alt Analysis exists
        API-->>Client: 200 with analysis
    else Review needs work
        API->>DB: Find or enqueue a review job
        API-->>Client: 202 with job status
        Runner->>DB: Claim job with a lease
        loop Each recorded position
            Runner->>Engine: Search at review depth
            Engine-->>Runner: Evaluation and best line
            opt Progress update due
                Runner->>DB: Save progress and renew lease
            end
        end
        Runner->>DB: Save analysis and remove job<br/>in one transaction
        Client->>API: GET /api/v1/games/:id/analysis
        API-->>Client: 200 with evaluations,<br/>classifications and accuracy
    end
```

#### Core MongoDB documents

Each game embeds its moves and both clock values. A seat holds a player ID or the literal `AI` in an unrated AI game. The diagram shows the relationships used for play and review. [Full schemas](backend/src/db.js)

```mermaid
erDiagram
    accTitle: Core Chess Arena MongoDB documents
    accDescr: Users have sessions and rating history. Games embed their moves and clocks, and can have a saved analysis and review jobs.
    USER ||..o{ LOGIN : has
    USER }|..o{ GAME : plays
    USER ||..o{ RATING_HISTORY : earns
    GAME ||..o{ RATING_HISTORY : records
    GAME ||..o| ANALYSIS : has
    GAME ||..o{ REVIEW_JOB : queues

    USER {
        ObjectId _id PK
        string usernameKey UK
        string role
        object ratings
    }
    LOGIN {
        string _id PK
        string userId FK
        date expiresAt
    }
    GAME {
        ObjectId _id PK
        string white
        string black
        string status
        boolean rated
        string fen
        object[] moves
        object clocks
        date deadlineAt
    }
    RATING_HISTORY {
        ObjectId _id PK
        string gameId FK
        string userId FK
        string category
        int rating
        int delta
    }
    ANALYSIS {
        ObjectId _id PK
        string gameId FK, UK
        object[] evals
        object[] classifications
        object accuracy
    }
    REVIEW_JOB {
        string _id PK
        string gameId FK
        string status
        string lease
        date dueAt
    }
```

</details>

## API documentation

The REST base path is `/api/v1`. Protected requests use `Authorization: Bearer <accessToken>`. Socket.IO connects to the backend origin with the access token in `auth.token`. Guests can connect anonymously to watch public games. Private game snapshots, PGNs, and reviews require participant or full admin access. AI games are available to their owner. [Hosted live-games endpoint](https://0x-chess-arena.up.railway.app/api/v1/games/live)

| Task | Entry point |
| --- | --- |
| Check connectivity | `GET /health` |
| Sign in or renew a session | `POST /api/v1/auth/login` or `POST /api/v1/auth/refresh` |
| List live games or download a PGN | `GET /api/v1/games/live` or `GET /api/v1/games/:id/pgn` |
| Update your spectator consent | `PATCH /api/v1/games/:id/visibility` with `{ "allowed": true }` or `{ "allowed": false }` |
| Join matchmaking | Emit `queue:join` with `{ "timeControl": "5+0", "rated": true }`. Listen for `queue:state` and `match:found`. |
| Request a game review | `POST /api/v1/games/:id/analysis`, then poll `GET` on the same path while the response is `202`. |

In Postman, import the collection, set `origin` to the backend URL, then run **Auth and health → Login**. The collection saves the access token for subsequent requests. [Postman collection](backend/Chess-Arena.postman_collection.json) · [REST reference](backend/README.md#rest-api) · [Socket.IO event reference](backend/README.md#socketio)

REST clients should wait for the number of seconds in `Retry-After` after receiving `429 RATE_LIMITED`. [API rate-limit policies](backend/README.md#api-rate-limits)

## Tests

Run each command in the directory shown. The frontend smoke script exercises local fixtures. The backend integration suite starts an HTTP server and real Socket.IO clients against MongoDB.

| Directory | Command | Coverage |
| --- | --- | --- |
| `backend/` | `npm test` | Chess rules, clocks, Elo, matchmaking, and the Stockfish review engine |
| `backend/` | `npm run test:integration` | HTTP, Socket.IO, persisted game state, and rating transactions |
| `frontend/` | `node --test scripts/*.test.mjs` | Board movement and match playback |
| `frontend/` | `node scripts/smoke.mjs` | Fixture-backed account and lobby flows |
| `frontend/` | `npm run build` | Production bundle, including the Stockfish assets |

For integration tests, set `TEST_MONGO_URI` in `backend/.env` to a disposable replica-set database whose name ends in `_test`. The suite creates and drops its own uniquely named database. Without this setting the suite is skipped.

```dotenv
TEST_MONGO_URI=mongodb://127.0.0.1:27017/chess_arena_test?replicaSet=rs0
```

## 10-minute stress test

On 12 December 2026 (IST), the Hugging Face bot dashboard ran a 10-minute test against v1.3.3 on a single Railway instance. The run included ramp-up with 50 bot players in unrated 3+2 games, 150 spectator clients, and 3 public reads/s split between the live games list and blitz leaderboard. [v1.3.3 release](https://github.com/0xarchit/chess-arena/releases/tag/v1.3.3)

The run peaked at **25 concurrent games** and **150 spectators**. At the start of shutdown, the dashboard showed **20 completed games**, **1,791 successful public reads** at an average of **3.0 reads/s**, and **36,489 spectator move updates**. The bot panel recorded zero errors or rate-limit rejections for the operations below and zero spectator errors.

| Operation | Successful | Client p50 | Client p95 |
| --- | ---: | ---: | ---: |
| Live games list | 896 | 467 ms | 605 ms |
| Blitz leaderboard | 895 | 335 ms | 461 ms |
| Move acknowledgements | 5,993 | 596 ms | 832 ms |

The client move latency percentiles use the last 2,048 successful acknowledgements.

- **Valkey public cache.** The bot dashboard recorded 565 hits, 555 misses, and 671 unavailable responses. Cache unavailability caused 37.5% of successful public reads to fall back to MongoDB.
- **Grafana.** The 15-minute dashboard capture covering the run showed a server-side move acknowledgement p95 of 587 ms, an event loop delay p95 of 49.3 ms, and a 49.8% cache hit ratio among hits and misses.
- **Railway.** The dashboard showed approximately 3,610 requests, 14,700 application spans, and zero server errors. CPU peaked near 0.35 cores and memory near 210 MiB. Network ingress peaked near 200 KiB/s and egress near 50 KiB/s. The aggregate response-time distribution showed a p50 of 119 ms, a p90 of 394 ms, and a p99 of 588 seconds. The request types behind the p99 remain unverified.

## 5-minute Redis follow-up on v1.3.4

The Railway deployment switched `VALKEY_URL` from Valkey to Redis while running v1.3.4. The follow-up used 20 bot players in unrated 3+2 games, peaked at 10 concurrent games and 25 spectators, and completed 13 games. The bot dashboard recorded 3,021 spectator move updates, zero spectator errors, and 895 successful public reads at an average of 3.0 reads/s. [v1.3.4 release](https://github.com/0xarchit/chess-arena/releases/tag/v1.3.4)

| Operation | Successful | Client p50 | Client p95 |
| --- | ---: | ---: | ---: |
| Live games list | 448 | 242 ms | 426 ms |
| Blitz leaderboard | 447 | 241 ms | 328 ms |
| Move acknowledgements | 1,200 | 602 ms | 731 ms |

The bot dashboard reported zero errors and zero HTTP 429s for these operations. It counted **820 hits, 75 misses, and zero unavailable responses**, a **91.6% hit rate across 895 public reads**. Grafana's rolling five-minute window showed **91.9%** (825 hits and 73 misses), server-side move acknowledgement p95 of **499 ms**, and event-loop delay p95 of **48.8 ms**.

Railway's five-minute window showed **888 requests, zero server errors, and approximately 3,590 application spans**. Its aggregate response-time p99 was about **301 seconds**. The request types behind that figure remain unverified.

Both public-read endpoints had lower client p95 latency than in the earlier Valkey-backed run. This comparison also includes the cache changes in v1.3.4 and a shorter run with fewer concurrent games and spectators.

## Deployment

The Docker image serves the frontend, REST API, Socket.IO, and engine assets on one origin. To try the image locally, point `MONGO_URI` in your env file at a database reachable **from the container**, such as Atlas. A loopback address inside the container refers to the container itself. From the repository root, run the following commands, then open http://localhost:10000.

```sh
docker build -t chess-arena:local .
docker run --rm -p 127.0.0.1:10000:10000 --env-file backend/.env -e PORT=10000 -e CLIENT_URL=http://localhost:10000 chess-arena:local
```

For hosting, use one instance, enable WebSocket connections, set `CLIENT_URL` to the public origin, and use `/readyz` for deployment health checks. On Railway, set `RAILWAY_DEPLOYMENT_DRAINING_SECONDS=10` and deploy between game sessions. Check `/livez` for process liveness and `/health` for database connectivity. Set `TRUST_PROXY` to the number of trusted reverse-proxy hops. The image listens on `PORT`, which defaults to `10000` in Docker.

The container shares one Stockfish Lite single-threaded JavaScript and WASM pair between browser play and server reviews. The browser loads the engine on its first search. Both engine URLs include the version, and the frontend's JavaScript and CSS use build hashes for caching.

For a source deployment, run `npm --prefix frontend run build` followed by `npm --prefix backend start`. Express serves `frontend/dist` from the API port.

GitHub Actions runs the test suites and smoke-tests the container on pull requests to `main`. Pushing a version tag such as `v1.0.3` runs the same checks and publishes the verified image as `ghcr.io/0xarchit/chess-arena:<tag>`. [Build workflow](.github/workflows/ci.yml)

Nightly Atlas backups and a monthly restore drill can run on standard GitHub runners. [Backup setup](backend/README.md#backups-and-restore)

### Configuration

| Setting | When to change it |
| --- | --- |
| `MONGO_URI`, `JWT_SECRET` | Required for the backend. Use a transaction-capable database and a random signing secret of at least 32 characters. |
| `CLIENT_URL`, `PORT` | Frontend origin and backend listening port. List allowed origins separated by commas, with the public frontend first for password recovery links. |
| `VITE_DEV_BACKEND_URL` | Change the Vite proxy target if the local API uses a different port or host. For separate frontend hosting, set `VITE_API_URL` and optionally `VITE_SOCKET_URL` at build time. |
| `ANALYSIS_DEPTH` | Server-side Stockfish review depth. The default is `12`. |
| `MAILEROO_API_KEY`, `MAILEROO_SENDER` | Optional recovery email via Maileroo. Saved recovery codes also work without a mail provider. |
| `AI_API_KEY`, `AI_API_URL`, `AI_MODEL` | Optional external coach. Without a provider, the coach explains the move using Stockfish’s evaluation and suggested line. |
| `VALKEY_URL`, `RATE_LIMIT_NAMESPACE` | Set `VALKEY_URL` to the Redis or Valkey connection URI for shared rate limits and the public response cache. Set a distinct namespace when environments share the same store. |

[Backend settings and defaults](backend/.env.example) · [Frontend settings and defaults](frontend/.env.example)

## Known limitations

- Matchmaking queues and socket presence live in the backend process. A restart clears the waiting queue. Pending reviews resume from MongoDB. Running multiple instances requires shared matchmaking and presence coordination.
- The opponent searches on the player’s device in AI games. Playing and saving a game in the full arena still requires an API connection. The standalone engine demo runs independently.
- Puzzle practice needs a completed, analysed game containing a blunder by the signed-in player. A new account starts with an empty puzzle list.

## Team

Chess Arena was built for W3Grads’ Online Chess Arena problem statement (PS 02). [Project brief](ps.md)

| Contributor | Area |
| --- | --- |
| [0xarchit](https://github.com/0xarchit) | Browser Stockfish, backend, final integration, CI, containerisation, and deployment |
| [sanatanisher01](https://github.com/sanatanisher01) | Backend, live previews, and frontend redesign |
| [AnshiniChaturvedi](https://github.com/AnshiniChaturvedi) | Lobby and account screens |
| [arushsaxena2415800017](https://github.com/arushsaxena2415800017) | Live game room and spectating |
| [AnujSharma147](https://github.com/AnujSharma147) | AI play, review, puzzles, and moderation |

## Contributing

Start a branch from `main`, run the checks for the part you changed, and open a pull request describing the change and how you verified it. Use the issue tracker for bugs and feature requests. [Contribution guide](.github/CONTRIBUTING.md) · [Open an issue](https://github.com/0xarchit/chess-arena/issues/new/choose)

Please report security issues privately using the contact in the security policy. [Security policy](.github/SECURITY.md) · [Code of conduct](.github/CODE_OF_CONDUCT.md) · [Privacy notice](.github/PRIVACY.md)

## License

The original Chess Arena source is licensed under **AGPL-3.0-only**. Stockfish is distributed under the GPLv3. Other dependencies and the W3Grads project brief retain their respective terms. [Project license](LICENSE) · [Stockfish source and license](https://github.com/nmrugg/stockfish.js/tree/v19.0.1)
