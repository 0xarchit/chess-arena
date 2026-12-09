# Chess Arena frontend

Run `npm ci` and `npm run dev` from `frontend/` with Node.js 22 or newer. The development app proxies REST and Socket.IO to the backend at `http://127.0.0.1:5000` by default. Follow the [backend setup](../backend/README.md) to start the API, MongoDB replica set, and demo seed. Copy `.env.example` to `.env` when using a different API or socket origin.

`npm run build` builds the production app and copies Stockfish's JavaScript worker and WASM files into the build. The browser uses the existing `localai` engine interface. Keep the Stockfish files together when serving the app. License and source information are included with the assets.

## Gameplay and rendering

- Socket.IO snapshots and move events provide the live position and clocks. The browser validates selections for interaction feedback and submits the UCI move and expected ply to the server.
- Board squares retain their keyboard targets. An independent piece layer retains keys across adjacent positions and moves those pieces with CSS transforms over 150 ms. The transition uses the legal move between the previous and next position, including the extra rook track during castling and the separate capture square during en passant.
- Live and AI moves can display a pending position while the request resolves. The server position settles or rolls back that view. Reconnects, board flips, and non-adjacent review jumps reset the displayed position directly. Reduced-motion preferences suppress the movement.
- Clock components render the elapsed time from server timestamps independently of the board. Sounds are synthesized in the browser after user interaction and can be turned off in Settings.

The lobby uses the live game feed for position previews and spectator counts. Without the additive preview fields from the backend PR, players can still open the live game directly.

## Assets and checks

The lobby image in `public/arena/arena-knight.jpg` is original generated artwork. The piece illustrations are local SVG artwork rendered by the board. The application bundles Lucide icons and the Inter and Space Grotesk variable fonts.

Run `node scripts/smoke.mjs` for the existing fixture checks, `node --test scripts/*.test.mjs` for focused frontend regression tests, and `npm run build` to verify the production bundle.
