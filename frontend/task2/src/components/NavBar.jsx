import { Link, useNavigate } from 'react-router-dom';
import { useSession } from '../context/SessionContext.jsx';

export default function NavBar() {
  const { user, clearSession } = useSession();
  const navigate = useNavigate();
  return (
    <nav style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 20px', height:'52px', background:'#262421', borderBottom:'1px solid #3d3a37', position:'sticky', top:0, zIndex:100 }}>
      <Link to="/" style={{ fontSize:'18px', fontWeight:700, color:'#f5a524', textDecoration:'none' }}>♟ Chess Arena</Link>
      <div style={{ display:'flex', gap:'16px', alignItems:'center' }}>
        {user ? (
          <>
            <Link to={`/u/${user.username}`} style={{ color:'#9e9b97', fontSize:'14px' }}>{user.username}</Link>
            <button onClick={() => { clearSession(); navigate('/login'); }} style={{ background:'transparent', color:'#9e9b97', fontSize:'14px', padding:'4px 8px' }}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login"  style={{ color:'#9e9b97', fontSize:'14px' }}>Login</Link>
            <Link to="/signup" style={{ color:'#9e9b97', fontSize:'14px' }}>Sign Up</Link>
          </>
        )}
      </div>
    </nav>
  );
}
