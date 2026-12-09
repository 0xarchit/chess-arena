/**
 * MoveList — scrollable SAN move list with active move highlight.
 * Accessible: each move has a readable label.
 */
import { useEffect, useRef } from 'react';
import styles from './MoveList.module.css';

export default function MoveList({ moves = [], currentPly = null }) {
  const activeRef = useRef(null);

  // Auto-scroll to active move
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [currentPly, moves.length]);

  // Group moves into pairs [white, black]
  const pairs = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({ white: moves[i], black: moves[i + 1], moveNum: Math.floor(i / 2) + 1 });
  }

  return (
    <div className={styles.container} role="list" aria-label="Move list">
      {pairs.map(({ white, black, moveNum }) => (
        <div key={moveNum} className={styles.pair} role="listitem">
          <span className={styles.moveNum}>{moveNum}.</span>
          <span
            className={`${styles.move} ${currentPly === (moveNum - 1) * 2 ? styles.active : ''}`}
            ref={currentPly === (moveNum - 1) * 2 ? activeRef : null}
            aria-label={`Move ${moveNum} white: ${white?.san}`}
          >
            {white?.san ?? '…'}
          </span>
          {black && (
            <span
              className={`${styles.move} ${currentPly === (moveNum - 1) * 2 + 1 ? styles.active : ''}`}
              ref={currentPly === (moveNum - 1) * 2 + 1 ? activeRef : null}
              aria-label={`Move ${moveNum} black: ${black.san}`}
            >
              {black.san}
            </span>
          )}
        </div>
      ))}
      {moves.length === 0 && (
        <p className={styles.empty}>No moves yet</p>
      )}
    </div>
  );
}
