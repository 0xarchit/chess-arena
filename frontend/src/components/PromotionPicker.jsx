/**
 * Promotion picker modal — shown when a pawn reaches the last rank.
 * Renders four piece options (Q, R, B, N) for the promoting side.
 */
import styles from './PromotionPicker.module.css';

const PIECES = [
  { type: 'q', label: '♛', name: 'Queen' },
  { type: 'r', label: '♜', name: 'Rook' },
  { type: 'b', label: '♝', name: 'Bishop' },
  { type: 'n', label: '♞', name: 'Knight' },
];

// White versions
const WHITE_PIECES = [
  { type: 'q', label: '♕', name: 'Queen' },
  { type: 'r', label: '♖', name: 'Rook' },
  { type: 'b', label: '♗', name: 'Bishop' },
  { type: 'n', label: '♘', name: 'Knight' },
];

export default function PromotionPicker({ color = 'w', onSelect, onCancel }) {
  const pieces = color === 'w' ? WHITE_PIECES : PIECES;

  return (
    <div className={styles.overlay} onClick={onCancel}>
      <div className={styles.picker} onClick={e => e.stopPropagation()} role="dialog" aria-label="Choose promotion piece">
        <p className={styles.label}>Promote pawn to:</p>
        <div className={styles.options}>
          {pieces.map(p => (
            <button
              key={p.type}
              className={styles.pieceBtn}
              onClick={() => onSelect(p.type)}
              aria-label={p.name}
              title={p.name}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button className={styles.cancelBtn} onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
