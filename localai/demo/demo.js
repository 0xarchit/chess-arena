import { Chess, DEFAULT_POSITION } from "chess.js";
import { AI_LEVELS, createLocalEngine, loadPosition } from "../src/engine.js";

const byId = (id) => document.getElementById(id);
const board = byId("board");
const status = byId("status");
const retry = byId("retry");
const settings = byId("settings");
const { level, side } = settings.elements;
const positionForm = byId("position-form");
const fen = positionForm.elements.fen;
const fenError = byId("fen-error");
const promotion = byId("promotion");
const player = byId("player");
const opponent = byId("opponent");
const bestmove = byId("bestmove");
const depth = byId("depth");
const score = byId("score");
const engine = createLocalEngine();

const pieces = {
  k: ["♚", "king"],
  q: ["♛", "queen"],
  r: ["♜", "rook"],
  b: ["♝", "bishop"],
  n: ["♞", "knight"],
  p: ["♟︎", "pawn"],
};
const colorNames = { w: "White", b: "Black" };
const arrowSteps = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

let chess;
let playerColor;
let aiLevel;
let selectedSquare;
let legalMoves = [];
let promotionMoves = [];
let lastMove;
let engineResult;
let activeSearch;
let searchError = "";

const squares = Array.from({ length: 64 }, (_, index) => {
  const button = document.createElement("button");
  button.type = "button";
  const light = (Math.floor(index / 8) + index % 8) % 2 === 0;
  button.className = light ? "square light" : "square dark";
  button.tabIndex = index === 0 ? 0 : -1;
  const piece = document.createElement("span");
  piece.className = "piece";
  piece.setAttribute("aria-hidden", "true");
  button.append(piece);
  board.append(button);
  return button;
});

for (let value = 1; value <= AI_LEVELS.length; value++) {
  level.add(new Option(String(value), String(value)));
}
level.value = "4";
fen.value = DEFAULT_POSITION;

function renderBoard() {
  const files = playerColor === "w" ? "abcdefgh" : "hgfedcba";
  const ranks = playerColor === "w" ? "87654321" : "12345678";
  const checkedKing = chess.isCheck() ? chess.findPiece({ color: chess.turn(), type: "k" })[0] : null;
  const targets = new Set(legalMoves.map((move) => move.to));

  squares.forEach((button, index) => {
    const row = Math.floor(index / 8);
    const column = index % 8;
    const square = files[column] + ranks[row];
    const piece = chess.get(square);
    const label = piece ? `${square}, ${colorNames[piece.color]} ${pieces[piece.type][1]}` : square;
    const isSelected = square === selectedSquare;
    const isTarget = targets.has(square);

    button.dataset.square = square;
    button.dataset.side = piece?.color ?? "";
    button.dataset.rank = column === 0 ? ranks[row] : "";
    button.dataset.file = row === 7 ? files[column] : "";
    button.firstElementChild.textContent = piece ? pieces[piece.type][0] : "";
    button.setAttribute("aria-label", isTarget ? `${label}, legal move` : label);
    button.setAttribute("aria-pressed", String(isSelected));
    button.classList.toggle("selected", isSelected);
    button.classList.toggle("target", isTarget);
    button.classList.toggle("last-move", square === lastMove?.from || square === lastMove?.to);
    button.classList.toggle("check", square === checkedKing);
  });
}

function gameStatus() {
  if (chess.isCheckmate()) return chess.turn() === playerColor ? "Checkmate. Stockfish wins." : "Checkmate. You win.";
  if (chess.isStalemate()) return "Draw by stalemate.";
  if (chess.isThreefoldRepetition()) return "Draw by threefold repetition.";
  if (chess.isDrawByFiftyMoves()) return "Draw by the 50-move rule.";
  if (chess.isInsufficientMaterial()) return "Draw by insufficient material.";
  if (searchError) return searchError;
  if (activeSearch) return "Stockfish is thinking…";
  return chess.isCheck() ? "Your turn. You’re in check." : "Your turn.";
}

function formatScore(value) {
  if (!value) return "—";
  if ("mate" in value) return `Mate ${value.mate}`;
  return `${value.cp > 0 ? "+" : ""}${(value.cp / 100).toFixed(2)}`;
}

function render() {
  renderBoard();
  const message = gameStatus();
  if (status.textContent !== message) status.textContent = message;
  retry.hidden = !searchError;
  status.classList.toggle("error", Boolean(searchError));
  player.textContent = `You · ${colorNames[playerColor]}`;
  opponent.textContent = `Stockfish · Level ${aiLevel}`;
  bestmove.textContent = engineResult?.san ?? "—";
  depth.textContent = engineResult?.depth ?? "—";
  score.textContent = formatScore(engineResult?.score);
}

async function playStockfish() {
  if (chess.isGameOver() || chess.turn() === playerColor || activeSearch) {
    render();
    return;
  }

  const controller = new AbortController();
  activeSearch = controller;
  searchError = "";
  render();

  try {
    const result = await engine.findMove(chess.fen(), { level: aiLevel, signal: controller.signal });
    if (activeSearch !== controller) return;
    if (!result.bestmove) throw new Error("Stockfish did not return a move.");
    lastMove = chess.move(result.bestmove);
    engineResult = { san: lastMove.san, depth: result.depth, score: result.score };
  } catch (error) {
    if (activeSearch === controller) searchError = error.message;
  } finally {
    if (activeSearch === controller) {
      activeSearch = undefined;
      render();
    }
  }
}

function startGame(position = new Chess()) {
  activeSearch?.abort();
  activeSearch = undefined;
  chess = position;
  playerColor = side.value;
  aiLevel = Number(level.value);
  selectedSquare = undefined;
  legalMoves = [];
  promotionMoves = [];
  lastMove = undefined;
  engineResult = undefined;
  searchError = "";
  void playStockfish();
}

function playMove(move) {
  lastMove = chess.move(move);
  selectedSquare = undefined;
  legalMoves = [];
  void playStockfish();
}

function selectSquare(square) {
  if (chess.turn() !== playerColor || chess.isGameOver()) return;

  const moves = legalMoves.filter((move) => move.to === square);
  if (moves.length > 1) {
    promotionMoves = moves;
    promotion.returnValue = "";
    promotion.showModal();
    return;
  }
  if (moves.length === 1) {
    playMove(moves[0]);
    return;
  }

  selectedSquare = square !== selectedSquare && chess.get(square)?.color === playerColor ? square : undefined;
  legalMoves = selectedSquare ? chess.moves({ square: selectedSquare, verbose: true }) : [];
  renderBoard();
}

board.addEventListener("click", ({ target }) => {
  const button = target.closest(".square");
  if (button) selectSquare(button.dataset.square);
});

board.addEventListener("focusin", ({ target }) => {
  board.querySelector('[tabindex="0"]').tabIndex = -1;
  target.tabIndex = 0;
});

board.addEventListener("keydown", (event) => {
  if (!Object.hasOwn(arrowSteps, event.key)) return;
  event.preventDefault();
  const [rowStep, columnStep] = arrowSteps[event.key];
  const index = squares.indexOf(event.target);
  const row = Math.floor(index / 8) + rowStep;
  const column = (index % 8) + columnStep;
  if (row >= 0 && row < 8 && column >= 0 && column < 8) squares[row * 8 + column].focus();
});

promotion.addEventListener("close", () => {
  const move = promotionMoves.find(({ promotion: piece }) => piece === promotion.returnValue);
  promotionMoves = [];
  if (move) playMove(move);
});

function clearFenError() {
  fenError.textContent = "";
  fen.removeAttribute("aria-invalid");
}

settings.addEventListener("submit", (event) => {
  event.preventDefault();
  clearFenError();
  startGame();
});

positionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const position = loadPosition(fen.value);
    clearFenError();
    startGame(position);
  } catch (error) {
    fenError.textContent = error.message;
    fen.setAttribute("aria-invalid", "true");
  }
});

fen.addEventListener("input", clearFenError);
retry.addEventListener("click", () => void playStockfish());
startGame();
