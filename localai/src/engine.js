import { Chess } from "chess.js";

export const AI_LEVELS = Object.freeze([
  { skill: 0, depth: 5, movetimeMs: 100 },
  { skill: 2, depth: 6, movetimeMs: 160 },
  { skill: 5, depth: 8, movetimeMs: 250 },
  { skill: 8, depth: 10, movetimeMs: 400 },
  { skill: 11, depth: 12, movetimeMs: 600 },
  { skill: 14, depth: 14, movetimeMs: 850 },
  { skill: 17, depth: 16, movetimeMs: 1200 },
  { skill: 20, depth: 18, movetimeMs: 1600 },
].map(Object.freeze));

const UCI_MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const STARTUP_TIMEOUT_MS = 20000;
const SEARCH_GRACE_MS = 5000;

export function loadPosition(fen) {
  if (typeof fen !== "string") throw new TypeError("Provide a FEN string.");

  const fields = fen.trim().split(/\s+/);
  if (fields.length !== 6 || !/^\d+$/.test(fields[4]) || !/^[1-9]\d*$/.test(fields[5])) {
    throw new Error("Invalid FEN. Provide all six fields with valid move counters.");
  }

  const position = new Chess(fields.join(" "));
  const turn = position.turn();
  const [waitingKing] = position.findPiece({ color: turn === "w" ? "b" : "w", type: "k" });
  if (position.isAttacked(waitingKing, turn)) {
    throw new Error("Invalid FEN. The king of the side waiting to move is in check.");
  }
  return position;
}

function readAnalysis(line) {
  if (!line.startsWith("info depth ")) return null;

  const fields = line.split(/\s+/);
  const scoreIndex = fields.indexOf("score");
  const pvIndex = fields.indexOf("pv");
  const multiPvIndex = fields.indexOf("multipv");
  if (scoreIndex < 0 || pvIndex < 0) return null;
  if (multiPvIndex >= 0 && fields[multiPvIndex + 1] !== "1") return null;

  const [unit, value, bound] = fields.slice(scoreIndex + 1, scoreIndex + 4);
  if (bound === "lowerbound" || bound === "upperbound") return null;
  if ((unit !== "cp" && unit !== "mate") || !/^-?\d+$/.test(value)) return null;

  return {
    depth: Number(fields[2]),
    score: { [unit]: Number(value) },
    pv: fields.slice(pvIndex + 1),
  };
}

export function createLocalEngine({ workerUrl = "/stockfish/stockfish.js" } = {}) {
  let worker;
  let search;
  let disposed = false;

  function resetWorker(error) {
    // Termination discards any late result before a new search can start.
    worker?.terminate();
    worker = undefined;
    search?.finish(error);
  }

  function openWorker() {
    const current = new Worker(workerUrl, { name: "stockfish" });
    current.onmessage = ({ data }) => {
      if (worker !== current || typeof data !== "string") return;
      try {
        for (const line of data.split(/\r?\n/)) search?.receive(line.trim());
      } catch (error) {
        resetWorker(error);
      }
    };
    current.onerror = (event) => {
      if (worker === current) {
        resetWorker(new Error(event.message || "Could not load the Stockfish worker."));
      }
    };
    return current;
  }

  async function findMove(fen, { level = 4, signal } = {}) {
    if (disposed) throw new Error("The chess engine has been disposed.");
    if (search) throw new Error("The chess engine is already searching.");
    signal?.throwIfAborted();
    if (!Number.isInteger(level) || level < 1 || level > AI_LEVELS.length) {
      throw new RangeError(`Choose an AI level from 1 to ${AI_LEVELS.length}.`);
    }

    const position = loadPosition(fen);
    let analysis = { depth: null, score: null, pv: [] };
    if (position.isGameOver()) return { bestmove: null, ...analysis };

    const { skill, depth, movetimeMs } = AI_LEVELS[level - 1];
    return new Promise((resolve, reject) => {
      const abort = () => resetWorker(signal.reason ?? new DOMException("Search canceled.", "AbortError"));
      const maxWait = (worker ? 0 : STARTUP_TIMEOUT_MS) + movetimeMs + SEARCH_GRACE_MS;
      const timeout = setTimeout(() => resetWorker(new Error("Stockfish did not respond in time.")), maxWait);

      function start() {
        worker.postMessage(`setoption name Skill Level value ${skill}`);
        worker.postMessage(`position fen ${position.fen()}`);
        worker.postMessage(`go depth ${depth} movetime ${movetimeMs}`);
      }

      function finish(error, result) {
        clearTimeout(timeout);
        signal?.removeEventListener("abort", abort);
        search = undefined;
        if (result) resolve(result);
        else reject(error);
      }

      search = {
        finish,
        receive(line) {
          if (line === "uciok") {
            worker.postMessage("isready");
          } else if (line === "readyok") {
            start();
          } else if (line.startsWith("bestmove ")) {
            const bestmove = line.split(/\s+/, 2)[1];
            if (!UCI_MOVE.test(bestmove)) throw new Error("Stockfish did not return a move.");

            position.move({
              from: bestmove.slice(0, 2),
              to: bestmove.slice(2, 4),
              promotion: bestmove[4],
            });
            finish(null, { bestmove, ...analysis });
          } else {
            analysis = readAnalysis(line) ?? analysis;
          }
        },
      };

      try {
        signal?.addEventListener("abort", abort, { once: true });
        if (worker) {
          start();
        } else {
          worker = openWorker();
          worker.postMessage("uci");
        }
      } catch (error) {
        resetWorker(error);
      }
    });
  }

  return {
    findMove,
    dispose() {
      disposed = true;
      resetWorker(new DOMException("The chess engine was disposed.", "AbortError"));
    },
  };
}
