import { Link } from 'react-router-dom';

const REASONS = { CHECKMATE:'by checkmate', TIMEOUT:'on time', RESIGN:'by resignation', AGREEMENT:'by agreement', STALEMATE:'stalemate', REPETITION:'threefold repetition', FIFTY_MOVE:'50-move rule', INSUFFICIENT:'insufficient material', ABORT:'game aborted' };

export default function ResultModal({ result, reason, ratingDelta, playerColor, gameId, onRematch, onClose }) {
  const isWin  = (result==='1-0'&&playerColor==='w')||(result==='0-1'&&playerColor==='b');
  const isDraw = result==='½-½';
  const delta  = ratingDelta ? (playerColor==='w' ? ratingDelta.w : ratingDelta.b) : null;
  const color  = isWin ? '#4caf50' : isDraw ? '#f5a524' : '#e5484d';

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.65)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200 }}>
      <div style={{ background:'#262421', border:'1px solid #3d3a37', borderRadius:'12px', padding:'32px 40px', minWidth:'280px', display:'flex', flexDirection:'column', alignItems:'center', gap:'12px', boxShadow:'0 8px 40px rgba(0,0,0,0.6)' }}>
        <h2 style={{ fontSize:'28px', fontWeight:800, color }}>{isWin?'You Win!':isDraw?'Draw!':'You Lose'}</h2>
        <p style={{ color:'#9e9b97', fontSize:'14px' }}>{REASONS[reason] ?? reason}</p>
        <p style={{ fontSize:'20px', fontWeight:700 }}>{result}</p>
        {delta !== null && <p style={{ fontSize:'16px', fontWeight:600, color: delta>=0 ? '#4caf50' : '#e5484d' }}>{delta>=0?'+':''}{delta} rating</p>}
        <div style={{ display:'flex', gap:'10px', flexWrap:'wrap', justifyContent:'center', marginTop:'8px' }}>
          {onRematch && <button onClick={onRematch} style={{ background:'#f5a524', color:'#000', fontWeight:700, padding:'9px 20px', borderRadius:'8px' }}>Rematch</button>}
          <Link to={`/review/${gameId}`} style={{ background:'#302e2b', color:'#e8e8e8', border:'1px solid #3d3a37', borderRadius:'8px', padding:'9px 20px', fontSize:'14px', textDecoration:'none' }}>Review Game</Link>
          <button onClick={onClose} style={{ background:'transparent', color:'#9e9b97', padding:'9px 16px', border:'1px solid #3d3a37', borderRadius:'8px' }}>Close</button>
        </div>
      </div>
    </div>
  );
}
