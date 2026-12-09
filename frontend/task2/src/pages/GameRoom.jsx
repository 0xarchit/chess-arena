import { useParams } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { useSession } from '../context/SessionContext.jsx';
import { useGameRoom } from '../hooks/useGameRoom.js';
import ChessBoard from '../components/ChessBoard.jsx';
import Clock from '../components/Clock.jsx';
import MoveList from '../components/MoveList.jsx';
import ConnectionBadge from '../components/ConnectionBadge.jsx';
import GameChat from '../components/GameChat.jsx';
import ResultModal from '../components/ResultModal.jsx';

export default function GameRoom() {
  const { id: gameId } = useParams();
  const { token, user } = useSession();
  const [showChat, setShowChat] = useState(true);
  const [drawPending, setDrawPending] = useState(false);

  const { state, connStatus, pendingMove, opponentStatus, gameOver, setGameOver, submitMove, resign, drawOffer, drawAccept, abort, chat } = useGameRoom(gameId, token);

  const playerColor = useMemo(() => {
    if (!user || !state.white || !state.black) return 'w';
    if (state.white.username === user.username) return 'w';
    if (state.black.username === user.username) return 'b';
    return 'w';
  }, [user, state.white, state.black]);

  const orientation = playerColor === 'w' ? 'white' : 'black';
  const topColor    = playerColor === 'w' ? 'b' : 'w';
  const topPlayer   = topColor   === 'w' ? state.white : state.black;
  const botPlayer   = playerColor === 'w' ? state.white : state.black;
  const topMs       = topColor   === 'w' ? state.clocks.wMs : state.clocks.bMs;
  const botMs       = playerColor === 'w' ? state.clocks.wMs : state.clocks.bMs;
  const serverTs    = state.clocks.lastMoveAt ? new Date(state.clocks.lastMoveAt).getTime() : Date.now();

  const lastMove = useMemo(() => { const l = state.moves[state.moves.length-1]; return l?.uci?.length >= 4 ? { from: l.uci.slice(0,2), to: l.uci.slice(2,4) } : null; }, [state.moves]);
  const checkSquare = useMemo(() => {
    try { const c = new Chess(state.fen); if (!c.inCheck()) return null; const turn = c.turn(); for (const row of c.board()) for (const sq of row) if (sq?.type==='k'&&sq.color===turn) return sq.square; }
    catch { return null; }
    return null;
  }, [state.fen]);

  const isActive = state.status === 'ACTIVE' || state.status === 'WAITING';
  const isMyTurn = state.turn === playerColor && state.status === 'ACTIVE';
  const canAbort = state.status === 'WAITING' || (state.status === 'ACTIVE' && state.moves.length < 2);
  const cat      = state.timeControl?.category;

  if (!state.white && !state.black)
    return <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'calc(100vh - 52px)', gap:'16px', flexDirection:'column', color:'#9e9b97' }}><div style={{ width:'40px', height:'40px', border:'4px solid rgba(255,255,255,0.1)', borderTopColor:'#f5a524', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} /><p>Loading game…</p><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>;

  return (
    <div style={{ display:'flex', gap:'16px', padding:'16px', minHeight:'calc(100vh - 52px)', alignItems:'flex-start', flexWrap:'wrap' }}>
      {/* Board */}
      <div style={{ flex:'0 0 auto', display:'flex', flexDirection:'column', gap:'8px', width:'min(600px, calc(100vw - 32px))' }}>
        {!opponentStatus.connected && <div style={{ background:'rgba(229,72,77,0.15)', border:'1px solid #e5484d', borderRadius:'8px', color:'#e5484d', fontSize:'13px', padding:'6px 12px', textAlign:'center' }}>Opponent disconnected</div>}
        <ChessBoard fen={state.fen} orientation={orientation} onMove={(uci,_,promo) => { if(isMyTurn&&!pendingMove) submitMove(uci,promo); }} readOnly={!isMyTurn||!isActive} lastMove={lastMove} checkSquare={checkSquare} pendingMove={pendingMove} />
      </div>

      {/* Side panel */}
      <div style={{ flex:1, minWidth:'220px', maxWidth:'320px', display:'flex', flexDirection:'column', gap:'10px' }}>
        {/* Opponent */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'8px', padding:'6px 0' }}>
          <div>
            <div style={{ fontWeight:600 }}>{topPlayer?.username ?? '?'} {state.rated && cat && <span style={{ color:'#9e9b97', fontSize:'12px' }}>({topPlayer?.ratings?.[cat] ?? '?'})</span>}</div>
            {!opponentStatus.connected && <div style={{ fontSize:'11px', color:'#e5484d' }}>⚠ disconnected</div>}
          </div>
          <Clock msLeft={topMs} serverTs={serverTs} active={state.turn===topColor&&state.status==='ACTIVE'} label={topColor==='w'?'White':'Black'} />
        </div>

        {/* Move list */}
        <div style={{ background:'#262421', border:'1px solid #3d3a37', borderRadius:'8px', height:'220px', overflow:'hidden', display:'flex', flexDirection:'column' }}>
          <MoveList moves={state.moves} currentPly={state.moves.length-1} />
        </div>

        {/* Self */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'8px', padding:'6px 0' }}>
          <div style={{ fontWeight:600 }}>{botPlayer?.username ?? user?.username ?? '?'} {state.rated && cat && <span style={{ color:'#9e9b97', fontSize:'12px' }}>({botPlayer?.ratings?.[cat] ?? '?'})</span>}</div>
          <Clock msLeft={botMs} serverTs={serverTs} active={state.turn===playerColor&&state.status==='ACTIVE'} label={playerColor==='w'?'White':'Black'} />
        </div>

        {/* Controls */}
        {isActive && (
          <div style={{ display:'flex', gap:'8px', flexWrap:'wrap' }}>
            {canAbort && <button onClick={abort} style={{ flex:1, background:'#302e2b', color:'#9e9b97', border:'1px solid #3d3a37', borderRadius:'8px' }}>Abort</button>}
            {state.status==='ACTIVE'&&!canAbort && <button onClick={resign} style={{ flex:1, background:'#e5484d', color:'#fff', fontWeight:600, borderRadius:'8px' }}>Resign</button>}
            {state.status==='ACTIVE'&&!drawPending && <button onClick={() => { setDrawPending(true); drawOffer(); }} style={{ flex:1, background:'#302e2b', color:'#e8e8e8', border:'1px solid #f5a524', borderRadius:'8px' }}>Draw</button>}
            {drawPending && <>
              <span style={{ color:'#f5a524', fontSize:'13px', display:'flex', alignItems:'center' }}>Draw offered</span>
              <button onClick={() => { setDrawPending(false); drawAccept(); }} style={{ flex:1, background:'#302e2b', color:'#e8e8e8', border:'1px solid #f5a524', borderRadius:'8px' }}>Accept</button>
            </>}
          </div>
        )}

        <div style={{ display:'flex', justifyContent:'flex-end' }}><ConnectionBadge status={connStatus} /></div>

        {/* Chat */}
        <button onClick={() => setShowChat(v => !v)} style={{ background:'transparent', color:'#9e9b97', fontSize:'12px', padding:'3px 8px', border:'1px solid #3d3a37', borderRadius:'8px', alignSelf:'flex-start' }}>{showChat ? 'Hide Chat' : 'Show Chat'}</button>
        {showChat && <GameChat messages={state.chatMessages} onSend={chat} disabled={state.status!=='ACTIVE'} currentUserId={user?._id} />}
      </div>

      {gameOver && <ResultModal result={gameOver.result} reason={gameOver.reason} ratingDelta={gameOver.ratingDelta} playerColor={playerColor} gameId={gameId} onClose={() => setGameOver(null)} />}
    </div>
  );
}
