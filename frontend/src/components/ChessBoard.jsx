/**
 * ChessBoard — reusable board component.
 *
 * Props:
 *   fen          string   Current position FEN
 *   orientation  'white'|'black'   Which side is at the bottom
 *   onMove       (uci, san, promotion?) => void   Called when a legal move is made
 *   readOnly     bool     Disable all interaction (spectate / replay)
 *   lastMove     { from, to }   Squares to highlight as last move
 *   checkSquare  string   Square in check (e.g. 'e1') — highlighted red
 *   pendingMove  bool     Show spinner overlay while server confirms
 *
 * Uses react-chessboard under the hood but keeps all chess.js logic
 * internal so callers stay decoupled from the library.
 */
import { useState, useCallback, useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import PromotionPicker from './PromotionPicker.jsx';
import styles from './ChessBoard.module.css';

export default function ChessBoard({
  fen,
  orientation = 'white',
  onMove,
  readOnly = false,
  lastMove = null,
  checkSquare = null,
  pendingMove = false,
}) {
  const [pendingPromotion, setPendingPromotion] = useState(null); // { from, to }

  // Derive legal moves from current FEN for hints
  const legalMoves = useMemo(() => {
    try {
      const chess = new Chess(fen);
      const moves = {};
      chess.moves({ verbose: true }).forEach(m => {
        if (!moves[m.from]) moves[m.from] = [];
        moves[m.from].push(m.to);
      });
      return moves;
    } catch {
      return {};
    }
  }, [fen]);

  // Custom square styles: last move highlight + check highlight
  const customSquareStyles = useMemo(() => {
    const styles = {};
    if (lastMove) {
      const overlay = 'rgba(245, 165, 36, 0.35)';
      styles[lastMove.from] = { backgroundColor: overlay };
      styles[lastMove.to]   = { backgroundColor: overlay };
    }
    if (checkSquare) {
      styles[checkSquare] = { backgroundColor: 'rgba(229, 72, 77, 0.55)' };
    }
    return styles;
  }, [lastMove, checkSquare]);

  // Dot styles for legal move destinations
  const [selectedSquare, setSelectedSquare] = useState(null);
  const dotStyles = useMemo(() => {
    if (!selectedSquare || readOnly) return {};
    const dots = {};
    (legalMoves[selectedSquare] || []).forEach(sq => {
      dots[sq] = {
        background: 'radial-gradient(circle, rgba(0,0,0,0.25) 36%, transparent 40%)',
        borderRadius: '50%',
      };
    });
    return dots;
  }, [selectedSquare, legalMoves, readOnly]);

  const isPromotion = useCallback((from, to) => {
    try {
      const chess = new Chess(fen);
      const piece = chess.get(from);
      if (!piece || piece.type !== 'p') return false;
      const targetRank = piece.color === 'w' ? '8' : '1';
      return to[1] === targetRank;
    } catch {
      return false;
    }
  }, [fen]);

  const handlePieceDrop = useCallback((sourceSquare, targetSquare) => {
    if (readOnly || pendingMove) return false;

    const legal = legalMoves[sourceSquare]?.includes(targetSquare);
    if (!legal) return false;

    if (isPromotion(sourceSquare, targetSquare)) {
      setPendingPromotion({ from: sourceSquare, to: targetSquare });
      return false; // board stays; promotion picker shows
    }

    const uci = `${sourceSquare}${targetSquare}`;
    onMove?.(uci, null, null);
    setSelectedSquare(null);
    return true;
  }, [readOnly, pendingMove, legalMoves, isPromotion, onMove]);

  const handleSquareClick = useCallback((square) => {
    if (readOnly || pendingMove) return;

    if (selectedSquare && legalMoves[selectedSquare]?.includes(square)) {
      if (isPromotion(selectedSquare, square)) {
        setPendingPromotion({ from: selectedSquare, to: square });
        setSelectedSquare(null);
        return;
      }
      const uci = `${selectedSquare}${square}`;
      onMove?.(uci, null, null);
      setSelectedSquare(null);
    } else {
      setSelectedSquare(legalMoves[square] ? square : null);
    }
  }, [readOnly, pendingMove, selectedSquare, legalMoves, isPromotion, onMove]);

  const handlePromotion = useCallback((piece) => {
    if (!pendingPromotion) return;
    const { from, to } = pendingPromotion;
    const uci = `${from}${to}${piece}`;
    onMove?.(uci, null, piece);
    setPendingPromotion(null);
  }, [pendingPromotion, onMove]);

  const mergedSquareStyles = { ...customSquareStyles, ...dotStyles };

  return (
    <div className={styles.boardWrapper}>
      <Chessboard
        position={fen}
        boardOrientation={orientation}
        onPieceDrop={handlePieceDrop}
        onSquareClick={handleSquareClick}
        customSquareStyles={mergedSquareStyles}
        customBoardStyle={{
          borderRadius: '4px',
          boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
        }}
        customDarkSquareStyle={{ backgroundColor: '#769656' }}
        customLightSquareStyle={{ backgroundColor: '#eeeed2' }}
        arePiecesDraggable={!readOnly && !pendingMove}
        animationDuration={150}
      />

      {pendingMove && (
        <div className={styles.pendingOverlay} aria-label="Waiting for server confirmation">
          <span className={styles.spinner} />
        </div>
      )}

      {pendingPromotion && (
        <PromotionPicker
          color={orientation === 'white' ? 'w' : 'b'}
          onSelect={handlePromotion}
          onCancel={() => setPendingPromotion(null)}
        />
      )}
    </div>
  );
}
