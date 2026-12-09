import { useParams } from 'react-router-dom';
import { useMemo } from 'react';
import { Chess } from 'chess.js';
import { useWatchRoom } from '../hooks/useWatchRoom.js';
import ChessBoard from '../components/ChessBoard.jsx';
import Clock from '../components/Clock.jsx';
import MoveList from '../components/MoveList.jsx';
import ConnectionBadge from '../components/ConnectionBadge.jsx';

export default function WatchRoom() {
  const { id: gameId } = useParams();
  const { state, connStatus } = useWatchRoom(gameId);

  const lastMove = useMemo(() => { const l = state.moves[state.moves.length-1]; return l?.uci?.length>=4 ? { from:l.uci.slice(0,2), to:l.uci.slice(2,4) } : null; }, [state.moves]);
  const checkSquare = useMemo(() => {
    try { const c = new Chess(state.fen); if (!c.inCheck()) return null; const t = c.turn(); for (const r of c.board()) for (const s of r) if (s?.type==='k'&&s.color===t) return s.square; }
    catch { return null; }
    return null;
  }, [state.fen]);

  const serverTs = state.clocks.lastMoveAt ? new Date(state.clocks.lastMoveAt).getTime() : Date.now();

  return (
    <div style={{ display:'flex', gap:'16px', padding:'16px', minHeight:'calc(100vh - 52px)', alignItems:'flex-start', flexWrap:'wrap' }}>
      <div style={{ flex:'0 0 auto', display:'flex', flexDirection:'column', gap:'10px', width:'min(600px, calc(100vw - 32px))' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', background:'rgba(245,165,36,0.1)', border:'1px solid #f5a524', borderRadius:'8px', padding:'6px 12px', fontSize:'13px', color:'#f5a524', fontWeight:600 }}>
          👁 Spectating <span style={{ fontSize:'12px', color:'#9e9b97', fontWeight:400 }}>{state.viewers} watching</span>
        </div>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'8px' }}>
          <span style={{ fontWeight:600 }}>{state.black?.username ?? '?'}</span>
          <Clock msLeft={state.clocks.bMs} serverTs={serverTs} active={state.turn==='b'&&state.status==='ACTIVE'} label="Black" />
        </div>
        <ChessBoard fen={state.fen} orientation="white" readOnly lastMove={lastMove} checkSquare={checkSquare} />
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'8px' }}>
          <span style={{ fontWeight:600 }}>{state.white?.username ?? '?'}</span>
          <Clock msLeft={state.clocks.wMs} serverTs={serverTs} active={state.turn==='w'&&state.status==='ACTIVE'} label="White" />
        </div>
      </div>

      <div style={{ flex:1, minWidth:'200px', maxWidth:'300px', display:'flex', flexDirection:'column', gap:'10px' }}>
        <div style={{ display:'flex', justifyContent:'flex-end' }}><ConnectionBadge status={connStatus} /></div>
        {(state.status==='FINISHED'||state.status==='ABORTED') && state.result && (
          <div style={{ background:'#302e2b', border:'1px solid #3d3a37', borderRadius:'8px', padding:'10px 14px', fontSize:'14px', color:'#f5a524', textAlign:'center', fontWeight:600 }}>
            Game over: {state.result} ({state.endReason})
          </div>
        )}
        <div style={{ background:'#262421', border:'1px solid #3d3a37', borderRadius:'8px', flex:1, minHeight:'300px', overflow:'hidden', display:'flex', flexDirection:'column' }}>
          <MoveList moves={state.moves} currentPly={state.moves.length-1} />
        </div>
      </div>
    </div>
  );
}
