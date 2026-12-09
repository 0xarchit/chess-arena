import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSession } from '../../context/SessionContext.jsx';
import api from '../../lib/api.js';

export default function LoginStub() {
  const { saveSession } = useSession();
  const navigate = useNavigate();
  const isSignup = useLocation().pathname === '/signup';
  const [form, setForm] = useState({ username:'', email:'', password:'' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault(); setError(null); setLoading(true);
    try {
      const res = await api.post(isSignup ? '/auth/register' : '/auth/login',
        isSignup ? form : { email: form.email, password: form.password });
      saveSession(res.data.token, res.data.user);
      navigate('/');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'calc(100vh - 52px)', padding:'24px' }}>
      <form onSubmit={handleSubmit} style={{ display:'flex', flexDirection:'column', gap:'12px', width:'100%', maxWidth:'360px', background:'#262421', border:'1px solid #3d3a37', borderRadius:'12px', padding:'32px' }}>
        <h2 style={{ fontSize:'22px' }}>{isSignup ? 'Create Account' : 'Login'}</h2>
        {isSignup && <input placeholder="Username" value={form.username} onChange={e=>setForm(f=>({...f,username:e.target.value}))} required />}
        <input type="email" placeholder="Email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} required />
        <input type="password" placeholder="Password" value={form.password} onChange={e=>setForm(f=>({...f,password:e.target.value}))} required minLength={6} />
        {error && <p style={{ color:'#e5484d', fontSize:'13px' }}>{error}</p>}
        <button type="submit" disabled={loading} style={{ background:'#f5a524', color:'#000', fontWeight:700, padding:'10px', fontSize:'15px', borderRadius:'8px' }}>{loading ? 'Please wait…' : isSignup ? 'Sign Up' : 'Login'}</button>
        <p style={{ fontSize:'13px', color:'#9e9b97', textAlign:'center' }}>
          {isSignup ? <a href="/login">Already have an account? Login</a> : <a href="/signup">No account? Sign Up</a>}
        </p>
      </form>
    </div>
  );
}
