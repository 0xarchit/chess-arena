/**
 * ResultModal — shown when a game ends.
 * Props:
 *   result        '1-0' | '0-1' | '½-½'
 *   reason        'CHECKMATE' | 'TIMEOUT' | 'RESIGN' | 'AGREEMENT' | 'STALEMATE' | ...
 *   ratingDelta   { w: number, b: number } | null  (null for unrated)
 *   playerColor   'w' | 'b'
 *   gameId        string
 *   onRematch     () => void
 *   onClose       () => void
 */
import { Link } from 'react-router-dom';
import styles from './ResultModal.module.css';

const REASON_LABELS = {
  CHECKMATE:    'by checkmate',
  TIMEOUT:      'on time',
  RESIGN:       'by resignation',
  AGREEMENT:    'by agreement',
  STALEMATE:    'stalemate',
  REPETITION:   'threefold repetition',
  FIFTY_MOVE:   '50-move rule',
  INSUFFICIENT: 'insufficient material',
  ABORT:        'game aborted',
};

export default function ResultModal({ result, reason, ratingDelta, playerColor, gameId, onRematch, onClose }) {
  const isWin  = (result === '1-0' && playerColor === 'w') || (result === '0-1' && playerColor === 'b');
  const isDraw = result === '½-½';
  const isLoss = !isWin && !isDraw;

  const headline = isDraw ? 'Draw!' : isWin ? 'You Win!' : 'You Lose';
  const delta = ratingDelta ? (playerColor === 'w' ? ratingDelta.w : ratingDelta.b) : null;

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Game over">
      <div className={styles.modal}>
        <h2 className={`${styles.headline} ${isWin ? styles.win : isDraw ? styles.draw : styles.loss}`}>
          {headline}
        </h2>
        <p className={styles.reason}>{REASON_LABELS[reason] ?? reason}</p>
        <p className={styles.resultStr}>{result}</p>

        {delta !== null && (
          <p className={`${styles.delta} ${delta >= 0 ? styles.positive : styles.negative}`}>
            Rating: {delta >= 0 ? '+' : ''}{delta}
          </p>
        )}

        <div className={styles.actions}>
          {onRematch && (
            <button className={styles.rematchBtn} onClick={onRematch}>Rematch</button>
          )}
          <Link to={`/review/${gameId}`} className={styles.reviewBtn}>Review Game</Link>
          <button className={styles.closeBtn} onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
