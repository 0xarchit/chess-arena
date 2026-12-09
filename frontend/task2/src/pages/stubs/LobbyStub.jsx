import { useSession } from '../../context/SessionContext.jsx';
import { connectSocket, joinQueue, leaveQueue } from '../../lib/socket.js';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const TCS = ['1+0','3+2','5+0','10+0'];

export default function LobbyStub() {
  const { user, token } = useSession();
  const navigate = useNavigate();
  const [searching, setSearching] = useState(false);
  const [currentTc, setCurrentTc] = useState(null);

  useEffect(() => {
    if (!token) return;
    const socket = connectSocket(token);
    const onMatch = ({ gameId }) => { setSearching(false); navigate(`/game/${gameId}`); };
    socket.on('match:found', onMatch);
    return () => socket.off('match:found', onMatch);
  }, [token, navigate]);

  const handleJoin = tc => { if (!token) { navigate('/login'); return; } setCurrentTc(tc); setSearching(true); joinQueue(tc, true); };
  const handleCancel = () => { leaveQueue(); setSearching(false); setCurrentTc(null); };

  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:'20px', minHeight:'calc(100vh - 52px)', padding:'24px' }}>
      <h1 style={{ fontSize:'36px', color:'#f5a524' }}>Chess Arena</h1>
      <p style={{ color:'#9e9b97' }}>{user ? `Welcome, ${user.username}` : 'Please log in to play.'}</p>
      {searching ? (
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:'12px', color:'#9e9b97' }}>
          <div style={{ width:'36px', height:'36px', border:'4px solid rgba(255,255,255,0.1)', borderTopColor:'#f5a524', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
          <p>Searching ({currentTc})…</p>
          <button onClick={handleCancel}>Cancel</button>
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px', width:'100%', maxWidth:'320px' }}>
          {TCS.map(tc => (
            <button key={tc} onClick={() => handleJoin(tc)}
              style={{ padding:'16px', background:'#262421', border:'1px solid #3d3a37', borderRadius:'12px', color:'#e8e8e8', fontSize:'18px', fontWeight:700 }}>♟ {tc}</button>
          ))}
        </div>
      )}
      {!user && <div style={{ color:'#9e9b97', fontSize:'14px' }}><a href="/login">Login</a> · <a href="/signup">Sign Up</a></div>}
    </div>
  );
}
