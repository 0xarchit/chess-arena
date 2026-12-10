# Chess Arena

[![CI and container checks](https://github.com/0xarchit/chess-arena/actions/workflows/ci.yml/badge.svg)](https://github.com/0xarchit/chess-arena/actions/workflows/ci.yml)

Play rated chess online, take on Stockfish in your browser, or follow a live game as a spectator. After a game, replay the moves, see where the evaluation changed, and practise positions from your own blunders.

**[Play online](https://go.0xarchit.is-a.dev/chess-arena-live) · [Watch the demo](https://go.0xarchit.is-a.dev/chess-arena-ytvideo)**

[Run locally](#run-locally) · [Demo accounts](#demo-accounts) · [Standalone AI demo](localai/README.md#run-the-browser-demo) · [API documentation](#api-documentation) · [Deployment](#deployment) · [Contributing](#contributing)

## Features

| Feature | What you can do |
| --- | --- |
| **Play online** | Choose `1+0` (bullet), `3+2` or `5+0` (blitz), or `10+0` (rapid). Rated matchmaking starts within 100 Elo and widens by 50 points every 10 seconds. Results update the rating for that time category. |
| **Play with friends** | Add a friend, send a direct challenge, or share an invitation link. Choose the clock, colour, and whether the game is rated. Either player can remove a friendship. |
| **Play or watch a live game** | The server validates moves, applies increments, and calls timeouts. Players can offer a draw, resign, request a rematch, and resume after reconnecting. Casual opponents can agree to a takeback. Guests can watch the board and clocks. Chat stays with the players. |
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

## Architecture

The browser submits each move with its expected ply number. The server checks the turn, position, and clock, saves the move, then broadcasts it to players and spectators. Reconnecting clients receive a fresh snapshot. During AI play a browser worker searches one position for a reply. During review a server subprocess evaluates every position and caches the results.

```mermaid
flowchart LR
    Browser["React app"] <-->|"REST and Socket.IO"| Server["Node.js / Express"]
    Browser <-->|"Find a move"| Worker["Stockfish WASM Web Worker"]
    Server <-->|"Games, ratings and sessions"| Mongo[("MongoDB")]
    Server <-->|"Post-game analysis"| Engine["Stockfish subprocess"]
    Server -->|"Optional move explanations"| Coach["OpenAI-compatible provider"]
```

| Directory | Stack and responsibility |
| --- | --- |
| [frontend/](frontend/README.md) | React, React Router, and Vite for the playing interface. Three.js renders the landing-page chess set. |
| [backend/](backend/README.md) | Express and Socket.IO for HTTP and live events, chess.js for move legality, and Mongoose for persistence. |
| [localai/](localai/README.md) | The browser engine and its standalone demo. To try the engine by itself, run `npm ci` and `npm run dev` in this directory, then open http://127.0.0.1:4175. |

## API documentation

The REST base path is `/api/v1`. Protected requests use `Authorization: Bearer <accessToken>`. Socket.IO connects to the backend origin with the access token in `auth.token`. Guests can connect anonymously to spectate. [Hosted live-games endpoint](https://0x-chess-arena.up.railway.app/api/v1/games/live)

| Task | Entry point |
| --- | --- |
| Check connectivity | `GET /health` |
| Sign in or renew a session | `POST /api/v1/auth/login` or `POST /api/v1/auth/refresh` |
| List live games or download a PGN | `GET /api/v1/games/live` or `GET /api/v1/games/:id/pgn` |
| Join matchmaking | Emit `queue:join` with `{ "timeControl": "5+0", "rated": true }`. Listen for `queue:state` and `match:found`. |
| Request a game review | `POST /api/v1/games/:id/analysis`, then poll `GET` on the same path while the response is `202`. |

In Postman, import the collection, set `origin` to the backend URL, then run **Auth and health → Login**. The collection saves the access token for subsequent requests. [Postman collection](backend/Chess-Arena.postman_collection.json) · [REST reference](backend/README.md#rest-api) · [Socket.IO event reference](backend/README.md#socketio)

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
