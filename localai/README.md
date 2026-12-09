# Local Stockfish WASM

The browser loads the single-threaded Stockfish 19 Lite build in a Web Worker. Eight levels vary Stockfish's skill, search depth, and time limit.

## Run the browser demo

With Node.js 22 or newer, run these commands from `localai/`.

```sh
npm ci
npm run dev
```

Open the demo, choose an AI level and a side, and select **New game**. Click a piece and then its destination. With a keyboard, tab to the board, use the arrow keys to move between squares, and press Enter to select. **Load a position** accepts a FEN for testing specific positions. [Browser demo](http://127.0.0.1:4175)

## Integrate Player vs AI

Run `npm run assets` here and serve the generated `public/stockfish/` directory at `/stockfish/` on the frontend origin. Keep `stockfish.js` and `stockfish.wasm` side by side. Serve them as `text/javascript` and `application/wasm`. Pass `workerUrl` to `createLocalEngine()` if the frontend serves the engine at a different path.

```js
import { createLocalEngine } from "online-chess-arena-localai";

const engine = createLocalEngine();
const controller = new AbortController();

const result = await engine.findMove(chess.fen(), {
  level: 4,
  signal: controller.signal,
});

if (result.bestmove) chess.move(result.bestmove);
```

Import the module as a local package or directly from `src/engine.js`. Use one engine instance for a game and show **Thinking…** while `findMove` is pending. Call `controller.abort()` when the game resets and `engine.dispose()` when leaving the game screen. Each instance handles one search at a time.

`findMove` resolves to `{ bestmove, depth, score, pv }`. The move and principal variation use UCI notation, including a suffix for promotion. The score is `{ cp }` in centipawns or `{ mate }` in moves, from the perspective of the side to move. At lower levels the selected move can differ from the first move of the principal variation.

`bestmove` is `null` when the FEN represents a position that has ended. Check history-dependent endings, such as threefold repetition, using the game's move history before calling the engine.

The Stockfish assets include the GPLv3 license and a link to the matching upstream source and build instructions. [Stockfish.js source](https://github.com/nmrugg/stockfish.js/tree/v19.0.1)
