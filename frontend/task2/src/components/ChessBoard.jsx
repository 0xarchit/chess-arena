import { useState, useCallback, useMemo } from 'react';
import { Chessboard } from 'react-chessboard';
import { Chess } from 'chess.js';
import PromotionPicker from './PromotionPicker.jsx';

export default function ChessBoard({ fen, orientation = 'white', onMove, readOnly = false, lastMove = null, checkSquare = null, pendingMove = false }) {
  const [pendingPromo, setPendingPromo] = useState(null);
  const [selected, setSelected]         = useState(null);

  const legalMoves = useMemo(() => {
    try {
      const c = new Chess(fen); const m = {};
      c.moves({ verbose: true }).forEach(mv => { if (!m[mv.from]) m[mv.from] = []; m[mv.from].push(mv.to); });
      return m;
    } catch { return {}; }
  }, [fen]);

  const squareStyles = useMemo(() => {
    const s = {};
    if (lastMove) { s[lastMove.from] = { backgroundColor:'rgba(245,165,36,0.35)' }; s[lastMove.to] = { backgroundColor:'rgba(245,165,36,0.35)' }; }
    if (checkSquare) s[checkSquare] = { backgroundColor:'rgba(229,72,77,0.55)' };
    if (selected && !readOnly) (legalMoves[selected] || []).forEach(sq => { s[sq] = { background:'radial-gradient(circle, rgba(0,0,0,0.25) 36%, transparent 40%)', borderRadius:'50%' }; });
    return s;
  }, [lastMove, checkSquare, selected, legalMoves, readOnly]);

  const isPromo = useCallback((from, to) => {
    try { const c = new Chess(fen); const p = c.get(from); return p?.type === 'p' && to[1] === (p.color === 'w' ? '8' : '1'); }
    catch { return false; }
  }, [fen]);

  const handleDrop = useCallback((from, to) => {
    if (readOnly || pendingMove || !legalMoves[from]?.includes(to)) return false;
    if (isPromo(from, to)) { setPendingPromo({ from, to }); return false; }
    onMove?.(`${from}${to}`, null, null); setSelected(null); return true;
  }, [readOnly, pendingMove, legalMoves, isPromo, onMove]);

  const handleClick = useCallback((sq) => {
    if (readOnly || pendingMove) return;
    if (selected && legalMoves[selected]?.includes(sq)) {
      if (isPromo(selected, sq)) { setPendingPromo({ from: selected, to: sq }); setSelected(null); return; }
      onMove?.(`${selected}${sq}`, null, null); setSelected(null);
    } else { setSelected(legalMoves[sq] ? sq : null); }
  }, [readOnly, pendingMove, selected, legalMoves, isPromo, onMove]);

  return (
    <div style={{ position:'relative', width:'100%', maxWidth:'600px', aspectRatio:'1' }}>
      <Chessboard
        position={fen} boardOrientation={orientation}
        onPieceDrop={handleDrop} onSquareClick={handleClick}
        customSquareStyles={squareStyles}
        customBoardStyle={{ borderRadius:'4px', boxShadow:'0 4px 24px rgba(0,0,0,0.5)' }}
        customDarkSquareStyle={{ backgroundColor:'#769656' }}
        customLightSquareStyle={{ backgroundColor:'#eeeed2' }}
        arePiecesDraggable={!readOnly && !pendingMove}
        animationDuration={150}
      />
      {pendingMove && (
        <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.18)', display:'flex', alignItems:'center', justifyContent:'center', borderRadius:'4px' }}>
          <div style={{ width:'36px', height:'36px', border:'4px solid rgba(255,255,255,0.2)', borderTopColor:'#f5a524', borderRadius:'50%', animation:'spin 0.7s linear infinite' }} />
        </div>
      )}
      {pendingPromo && (
        <PromotionPicker
          color={orientation === 'white' ? 'w' : 'b'}
          onSelect={p => { onMove?.(`${pendingPromo.from}${pendingPromo.to}${p}`, null, p); setPendingPromo(null); }}
          onCancel={() => setPendingPromo(null)}
        />
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
