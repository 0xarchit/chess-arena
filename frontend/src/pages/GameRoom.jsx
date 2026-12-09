/**
 * GameRoom — /game/:id
 *
 * Layout (desktop):
 *   [Board]  |  [Opponent info + clock]
 *            |  [Move list]
 *            |  [Player info + clock]
 *            |  [Controls]
 *            |  [Chat]
 *
 * On mobile the panel stacks below the board.
 */
import { useParams } from 'react-router-dom';
import { useSession } from '../auth/SessionContext.jsx';
import { useGameRoom } from '../hooks/useGameRoom.js';
import ChessBoard from '../components/ChessBoard.jsx';
import Clock from '../components/Clock.jsx';
import MoveList from '../components/MoveList.jsx';
import ConnectionBadge from '../components/ConnectionBadge.jsx';
import GameChat from '../components/GameChat.jsx';
import ResultModal from '../components/ResultModal.jsx';
import styles from './GameRoom.module.css';
import { Chess } from 'chess.js';
import { useMemo, useState } from 'react';

export default function GameRoom() {
  const { id: gameId } = useParams();
  const { user, getSocketCredentials } = useSession();
  const { token } = getSocketCredentials();
  const [showChat, setShowChat] = useState(true);
  const [drawOfferPending, setDrawOfferPending] = useState(false);

  const {
    state,
    connStatus,
    pendingMove,
    opponentStatus,
    gameOver,
    setGameOver,
    submitMove,
    resign,
    drawOffer,
    drawAccept,
    abort,
    chat,
  } = useGameRoom(gameId, token);

  // Determine player colour
  const playerColor = useMemo(() => {
    if (!user || !state.white || !state.black) return 'w';
    if (state.white._id === user._id || state.white.username === user.username) return 'w';
    if (state.black._id === user._id || state.black.username === user.username) return 'b';
    return 'w';
  }, [user, state.white, state.black]);

  const orientation = playerColor === 'w' ? 'white' : 'black';

  // Extract last-move highlight
  const lastMove = useMemo(() => {
    const last = state.moves[state.moves.length - 1];
    if (!last?.uci || last.uci.length < 4) return null;
    return { from: last.uci.slice(0, 2), to: last.uci.slice(2, 4) };
  }, [state.moves]);

  // Find check square
  const checkSquare = useMemo(() => {
    try {
      const chess = new Chess(state.fen);
      if (!chess.inCheck()) return null;
      // Find the king of the side to move
      const board = chess.board();
      const turn = chess.turn();
      for (const row of board) {
        for (const sq of row) {
          if (sq && sq.type === 'k' && sq.color === turn) {
            return sq.square;
          }
        }
      }
    } catch { /* ignore */ }
    return null;
  }, [state.fen]);

  const isMyTurn = state.turn === playerColor && state.status === 'ACTIVE';
  const isActive = state.status === 'ACTIVE' || state.status === 'WAITING';

  // Decide who shows at top vs bottom based on orientation
  const topColor   = playerColor === 'w' ? 'b' : 'w';
  const bottomColor = playerColor;

  const topPlayer    = topColor   === 'w' ? state.white : state.black;
  const bottomPlayer = bottomColor === 'w' ? state.white : state.black;

  const topClockMs    = topColor   === 'w' ? state.clocks.wMs : state.clocks.bMs;
  const bottomClockMs = bottomColor === 'w' ? state.clocks.wMs : state.clocks.bMs;
  const topActive     = state.turn === topColor    && state.status === 'ACTIVE';
  const bottomActive  = state.turn === bottomColor && state.status === 'ACTIVE';

  function handleMove(uci, _san, promotion) {
    if (!isMyTurn || pendingMove) return;
    submitMove(uci, promotion);
  }

  function handleDrawOffer() {
    setDrawOfferPending(true);
    drawOffer();
  }

  function handleDrawAccept() {
    setDrawOfferPending(false);
    drawAccept();
  }

  // Abort is only valid before move 2
  const canAbort = state.status === 'WAITING' || (state.status === 'ACTIVE' && state.moves.length < 2);

  if (!state.white && !state.black) {
    return (
      <div className={styles.loading}>
        <span className={styles.spinner} />
        <p>Loading game…</p>
      </div>
    );
  }

  return (
    <div className={styles.root}>
      <div className={styles.boardSection}>
        {/* Opponent disconnect warning */}
        {!opponentStatus.connected && (
          <div className={styles.opponentBanner}>
            Opponent disconnected
          </div>
        )}

        <ChessBoard
          fen={state.fen}
          orientation={orientation}
          onMove={handleMove}
          readOnly={!isMyTurn || !isActive}
          lastMove={lastMove}
          checkSquare={checkSquare}
          pendingMove={pendingMove}
        />
      </div>

      <div className={styles.sidePanel}>
        {/* Top player (opponent) */}
        <div className={styles.playerRow}>
          <div className={styles.playerInfo}>
            <span className={styles.playerName}>{topPlayer?.username ?? '?'}</span>
            {state.rated && (
              <span className={styles.playerRating}>
                ({topPlayer?.ratings?.[state.timeControl?.category] ?? '?'})
              </span>
            )}
            {!opponentStatus.connected && (
              <span className={styles.disconnectedTag}>⚠ disconnected</span>
            )}
          </div>
          <Clock
            msLeft={topClockMs}
            serverTs={state.clocks.lastMoveAt ? new Date(state.clocks.lastMoveAt).getTime() : Date.now()}
            active={topActive}
            label={topColor === 'w' ? 'White' : 'Black'}
          />
        </div>

        {/* Move list */}
        <div className={styles.moveListWrapper}>
          <MoveList moves={state.moves} currentPly={state.moves.length - 1} />
        </div>

        {/* Bottom player (self) */}
        <div className={styles.playerRow}>
          <div className={styles.playerInfo}>
            <span className={styles.playerName}>{bottomPlayer?.username ?? user?.username ?? '?'}</span>
            {state.rated && (
              <span className={styles.playerRating}>
                ({bottomPlayer?.ratings?.[state.timeControl?.category] ?? '?'})
              </span>
            )}
          </div>
          <Clock
            msLeft={bottomClockMs}
            serverTs={state.clocks.lastMoveAt ? new Date(state.clocks.lastMoveAt).getTime() : Date.now()}
            active={bottomActive}
            label={bottomColor === 'w' ? 'White' : 'Black'}
          />
        </div>

        {/* Controls */}
        {isActive && (
          <div className={styles.controls}>
            {canAbort && (
              <button className={styles.abortBtn} onClick={abort}>Abort</button>
            )}
            {state.status === 'ACTIVE' && !canAbort && (
              <button className={styles.resignBtn} onClick={resign}>Resign</button>
            )}
            {state.status === 'ACTIVE' && !drawOfferPending && (
              <button className={styles.drawBtn} onClick={handleDrawOffer}>Draw</button>
            )}
            {drawOfferPending && (
              <>
                <span className={styles.drawLabel}>Draw offered</span>
                <button className={styles.drawBtn} onClick={handleDrawAccept}>Accept</button>
              </>
            )}
          </div>
        )}

        {/* Connection badge */}
        <div className={styles.connRow}>
          <ConnectionBadge status={connStatus} />
        </div>

        {/* Chat toggle + panel */}
        <div className={styles.chatSection}>
          <button className={styles.chatToggle} onClick={() => setShowChat(v => !v)}>
            {showChat ? 'Hide Chat' : 'Show Chat'}
          </button>
          {showChat && (
            <GameChat
              messages={state.chatMessages}
              onSend={chat}
              disabled={state.status !== 'ACTIVE'}
              currentUserId={user?._id}
            />
          )}
        </div>
      </div>

      {/* Result modal */}
      {gameOver && (
        <ResultModal
          result={gameOver.result}
          reason={gameOver.reason}
          ratingDelta={gameOver.ratingDelta}
          playerColor={playerColor}
          gameId={gameId}
          onClose={() => setGameOver(null)}
        />
      )}
    </div>
  );
}
