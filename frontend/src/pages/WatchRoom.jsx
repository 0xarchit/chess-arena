/**
 * WatchRoom — /watch/:id
 * Read-only board, both clocks, viewer count, move list.
 */
import { useParams } from 'react-router-dom';
import { useWatchRoom } from '../hooks/useWatchRoom.js';
import ChessBoard from '../components/ChessBoard.jsx';
import Clock from '../components/Clock.jsx';
import MoveList from '../components/MoveList.jsx';
import ConnectionBadge from '../components/ConnectionBadge.jsx';
import styles from './WatchRoom.module.css';
import { useMemo } from 'react';
import { Chess } from 'chess.js';

export default function WatchRoom() {
  const { id: gameId } = useParams();
  const { state, connStatus } = useWatchRoom(gameId);

  const lastMove = useMemo(() => {
    const last = state.moves[state.moves.length - 1];
    if (!last?.uci || last.uci.length < 4) return null;
    return { from: last.uci.slice(0, 2), to: last.uci.slice(2, 4) };
  }, [state.moves]);

  const checkSquare = useMemo(() => {
    try {
      const chess = new Chess(state.fen);
      if (!chess.inCheck()) return null;
      const board = chess.board();
      const turn = chess.turn();
      for (const row of board) {
        for (const sq of row) {
          if (sq && sq.type === 'k' && sq.color === turn) return sq.square;
        }
      }
    } catch { /* ignore */ }
    return null;
  }, [state.fen]);

  const isFinished = state.status === 'FINISHED' || state.status === 'ABORTED';

  return (
    <div className={styles.root}>
      <div className={styles.boardSection}>
        {/* Spectator banner */}
        <div className={styles.watchBanner}>
          👁 Spectating
          <span className={styles.viewers}>{state.viewers} watching</span>
        </div>

        {/* Top player (black) */}
        <div className={styles.playerRow}>
          <span className={styles.playerName}>
            {state.black?.username ?? '?'}
          </span>
          <Clock
            msLeft={state.clocks.bMs}
            serverTs={state.clocks.lastMoveAt ? new Date(state.clocks.lastMoveAt).getTime() : Date.now()}
            active={state.turn === 'b' && state.status === 'ACTIVE'}
            label="Black"
          />
        </div>

        <ChessBoard
          fen={state.fen}
          orientation="white"
          readOnly
          lastMove={lastMove}
          checkSquare={checkSquare}
        />

        {/* Bottom player (white) */}
        <div className={styles.playerRow}>
          <span className={styles.playerName}>
            {state.white?.username ?? '?'}
          </span>
          <Clock
            msLeft={state.clocks.wMs}
            serverTs={state.clocks.lastMoveAt ? new Date(state.clocks.lastMoveAt).getTime() : Date.now()}
            active={state.turn === 'w' && state.status === 'ACTIVE'}
            label="White"
          />
        </div>
      </div>

      <div className={styles.sidePanel}>
        <div className={styles.connRow}>
          <ConnectionBadge status={connStatus} />
        </div>

        {isFinished && state.result && (
          <div className={styles.resultBanner}>
            Game over: {state.result} ({state.endReason})
          </div>
        )}

        <div className={styles.moveListWrapper}>
          <MoveList moves={state.moves} currentPly={state.moves.length - 1} />
        </div>
      </div>
    </div>
  );
}
