# Online Chess Arena · PS 02

Chess Arena supports rated multiplayer, casual challenges, unrated matches against Stockfish, and post-game analysis. The problem statement describes the exam requirements. [PS 02](ps.md)

## Demo

- [Play Chess Arena live](https://go.0xarchit.is-a.dev/chess-arena-live)
- [Watch the Chess Arena demo on YouTube](https://go.0xarchit.is-a.dev/chess-arena-ytvideo)

## Team

| GitHub | Area |
| --- | --- |
| [0xarchit](https://github.com/0xarchit) | Browser Stockfish, backend, final integration, CI, containerisation, and deployment |
| [sanatanisher01](https://github.com/sanatanisher01) | Backend, live previews and frontend redesign |
| [AnshiniChaturvedi](https://github.com/AnshiniChaturvedi) | Lobby and account screens |
| [arushsaxena2415800017](https://github.com/arushsaxena2415800017) | Live game room and spectating |
| [AnujSharma147](https://github.com/AnujSharma147) | AI play, review, puzzles and moderation |

## Features

- Rated pairing at 1+0, 3+2, 5+0 and 10+0, with server-validated moves, server clocks and Elo by time category.
- Match resumption, spectator rooms, draw offers, rematches, chat controls and casual takebacks.
- Friends, direct challenges, and shareable invitations with a choice of colour and time control.
- Eight Stockfish difficulty levels in a browser worker, with unrated games saved for review.
- Cached Stockfish evaluations, move classifications, accuracy, coach explanations and puzzles from past games.
- Player profiles, leaderboards, PGN downloads, and an admin console for reports, bans and rating reversals.

## Architecture

The React and Vite frontend uses Express for REST and Socket.IO for live events. The backend validates moves with chess.js, owns game deadlines, and writes games and ratings to a MongoDB replica set through Mongoose. Stockfish runs in a browser Web Worker for AI opponents and a backend subprocess for per-position review.

```mermaid
flowchart LR
    Browser["React browser app"] -->|"REST and Socket.IO"| Server["Express multiplayer server"]
    Browser --> Worker["Stockfish WASM worker"]
    Server --> Mongo["MongoDB replica set"]
    Server --> Engine["Stockfish review process"]
    Server --> Coach["Optional LLM provider"]
```

## Run locally

Install Git and Node.js 22 or newer. Use MongoDB Atlas or start a local replica set named `rs0`. The backend guide includes the replica set initialization command. [MongoDB setup](backend/README.md#run-locally)

1. Clone the repository and open it.

   ```sh
   git clone https://github.com/0xarchit/chess-arena.git
   cd chess-arena
   ```

2. In `backend/`, run `npm ci` and copy `.env.example` to `.env`. Set `MONGO_URI` to your replica set database and `JWT_SECRET` to a newly generated secret. Keep `CLIENT_URL=http://localhost:5173` for the default frontend.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   npm run seed
   npm run dev
   ```

3. In a second terminal, open `frontend/` and run the app.

   ```sh
   npm ci
   npm run dev
   ```

4. Open the app and sign in. To play multiplayer on the same machine, sign into two different player accounts using separate browser profiles or a private window. [App](http://localhost:5173) · [API health](http://localhost:5000/health)

The default Vite proxy sends `/api` and `/socket.io` to the backend. The frontend build prepares the browser engine automatically.

### Demo accounts

The seed command creates the following local evaluation accounts and completed games. All demo accounts use `ArenaDemo2026` unless you set `DEMO_PASSWORD` before seeding.

| Role | Email |
| --- | --- |
| Player | `arena_riya@example.test` |
| Player | `arena_kabir@example.test` |
| Admin | `arena_admin@example.test` |
| Spectator | Open a live game's watch link in a signed-out window |

## API and checks

- REST endpoints and Socket.IO event payloads. [Backend guide](backend/README.md#rest-api)
- Example requests with demo sign-in. [Postman collection](backend/Chess-Arena.postman_collection.json)
- Run `npm test` in `backend/` for unit and engine checks. For database integration, set `TEST_MONGO_URI` to a disposable replica-set database ending in `_test` and run `npm run test:integration`.
- Run `npm run build` and `node --test scripts/*.test.mjs` in `frontend/`.

## Deployment

The Docker image serves the frontend, Stockfish WASM assets, REST API, and Socket.IO from one Node server. It listens on `PORT` (default `10000` in the image). Use one app instance with an external MongoDB replica set. Set `MONGO_URI` and a strong `JWT_SECRET` at runtime, and set `CLIENT_URL` to the public app origin. Behind a trusted single-hop reverse proxy, set `TRUST_PROXY=1`.

GitHub Actions tests pull requests against a disposable MongoDB replica set and smoke-tests the built image. To release, tag a verified commit on `main` with a version such as `v1.0.0` and push the tag. The workflow reruns the checks and publishes `ghcr.io/0xarchit/chess-arena:v1.0.0` if they pass.

On Render, create a Web Service from that image, supply the runtime variables, and set the health check path to `/health`. If the GHCR package is private, add registry credentials to the host. To run the same image locally, supply an env file with the runtime variables and set `CLIENT_URL=http://localhost:10000`.

```sh
docker run --rm -p 10000:10000 --env-file ./arena.env ghcr.io/0xarchit/chess-arena:<version-tag>
```

With an OpenAI-compatible provider configured through `AI_API_KEY`, `AI_API_URL` and `AI_MODEL`, the coach can explain the move using supplied engine lines. Stockfish explanations remain available when the provider is unavailable. [Backend configuration](backend/.env.example)

## License

The original Chess Arena source code is licensed under the [GNU Affero General Public License v3.0 only](LICENSE). Stockfish, other third-party dependencies, and the W3Grads exam brief retain their own terms.
