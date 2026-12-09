/**
 * LoginStub — placeholder for Task 1 (Auth pages).
 * Task 1 will replace this with full signup/login form.
 */
import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSession } from '../../context/SessionContext.jsx';
import api from '../../lib/api.js';
import styles from './Stubs.module.css';

export default function LoginStub() {
  const { saveSession } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const isSignup = location.pathname === '/signup';

  const [form, setForm]   = useState({ username: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = isSignup ? '/auth/register' : '/auth/login';
      const body = isSignup
        ? { username: form.username, email: form.email, password: form.password }
        : { email: form.email, password: form.password };

      const res = await api.post(endpoint, body);
      saveSession(res.data.token, res.data.user);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <h2>{isSignup ? 'Create Account' : 'Login'}</h2>

        {isSignup && (
          <input
            placeholder="Username"
            value={form.username}
            onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
            required
          />
        )}
        <input
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
          required
        />
        <input
          type="password"
          placeholder="Password"
          value={form.password}
          onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
          required
          minLength={6}
        />

        {error && <p className={styles.error}>{error}</p>}

        <button type="submit" disabled={loading} className={styles.submitBtn}>
          {loading ? 'Please wait…' : isSignup ? 'Sign Up' : 'Login'}
        </button>

        <p className={styles.switchLink}>
          {isSignup
            ? <a href="/login">Already have an account? Login</a>
            : <a href="/signup">No account? Sign Up</a>
          }
        </p>
      </form>
    </div>
  );
}
