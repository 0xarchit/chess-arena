import { Chess } from 'chess.js';

export const controls = {
  '1+0': { baseMs: 60000, incMs: 0, category: 'bullet' },
  '3+2': { baseMs: 180000, incMs: 2000, category: 'blitz' },
  '5+0': { baseMs: 300000, incMs: 0, category: 'blitz' },
  '10+0': { baseMs: 600000, incMs: 0, category: 'rapid' },
};
export const DRAW = '½-½';
export const opposite = colour => colour === 'w' ? 'b' : 'w';
export const win = colour => colour === 'w' ? '1-0' : '0-1';
export const sideOf = (game, userId) => game.white === userId ? 'w' : game.black === userId ? 'b' : null;
export const playerAt = (game, colour) => colour === 'w' ? game.white : game.black;

export function replay(game) {
  const board = new Chess(game.initialFen);
  for (const { san } of game.moves) board.move(san, { strict: true });
  return board;
}
export function terminal(board) {
  if (board.isCheckmate()) return { result: win(opposite(board.turn())), reason: 'CHECKMATE' };
  if (board.isStalemate()) return { result: DRAW, reason: 'STALEMATE' };
  if (board.isThreefoldRepetition()) return { result: DRAW, reason: 'REPETITION' };
  if (board.isDrawByFiftyMoves()) return { result: DRAW, reason: 'FIFTY_MOVE' };
  if (board.isInsufficientMaterial()) return { result: DRAW, reason: 'INSUFFICIENT' };
  return null;
}

function hasMatingMaterial(chess, colour) {
  const pieces = chess.board().flat().filter(piece => piece && piece.type !== 'k');
  const own = pieces.filter(piece => piece.color === colour);
  const other = pieces.filter(piece => piece.color !== colour);
  if (!own.length || chess.isInsufficientMaterial()) return false;
  if (own.some(({ type }) => ['p', 'r', 'q'].includes(type))) return true;
  const squareColour = ({ square }) => (square.charCodeAt(0) + Number(square[1])) % 2;
  if (own.every(({ type }) => type === 'b')) {
    const bishopsShareColour = pieces.filter(({ type }) => type === 'b').every(piece => squareColour(piece) === squareColour(own[0]));
    if (!bishopsShareColour) return true;
    return other.some(({ type }) => type === 'p' || type === 'n');
  }
  if (own.length > 1) return true;
  return other.some(({ type }) => type !== 'q');
}

function canMate(chess, colour) {
  // A forced reply can remove the last mating piece before it can be used.
  while (true) {
    const ending = terminal(chess);
    if (ending) return ending.result === win(colour);
    if (!hasMatingMaterial(chess, colour)) return false;

    const moves = chess.moves();
    if (moves.length > 1) return true;
    chess.move(moves[0]);
  }
}

export function timeExpired(game, now) {
  if (!game.deadlineAt || +game.deadlineAt > now) return null;
  if (!game.clocks.lastMoveAt && game.mode !== 'AI') return { reason: 'ABORT', result: '*' };
  const winner = opposite(game.turn);
  return { reason: 'TIMEOUT', result: canMate(new Chess(game.fen), winner) ? win(winner) : DRAW };
}

export function displayClocks(game, now) {
  const active = game.status === 'ACTIVE' && game.clocks.lastMoveAt;
  return {
    w: Math.max(0, game.clocks.wMs - (active && game.turn === 'w' ? now - +game.clocks.lastMoveAt : 0)),
    b: Math.max(0, game.clocks.bMs - (active && game.turn === 'b' ? now - +game.clocks.lastMoveAt : 0)),
  };
}

export function eloDelta(white, black, result, k) {
  const expectedWhite = 1 / (1 + 10 ** ((black - white) / 400));
  const score = result === DRAW ? 0.5 : result === '1-0' ? 1 : 0;
  return Math.round(k * (score - expectedWhite));
}

export function pgnOf(game, whiteName, blackName) {
  const chess = replay(game);
  chess.setHeader('Event', 'Online Chess Arena');
  chess.setHeader('White', whiteName);
  chess.setHeader('Black', blackName);
  chess.setHeader('Date', new Date(game.createdAt).toISOString().slice(0, 10).replaceAll('-', '.'));
  chess.setHeader('TimeControl', `${game.timeControl.baseMs / 1000}+${game.timeControl.incMs / 1000}`);
  chess.setHeader('Result', game.result === DRAW ? '1/2-1/2' : game.result ?? '*');
  return chess.pgn();
}
