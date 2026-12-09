import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { USE_MOCK } from '../api/client.js'

export default function Login() {
  const { login } = useSession()
  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState({ email: '', password: '' })
  const [show, setShow] = useState(false)
  const [pending, setPending] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [apiError, setApiError] = useState('')

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  function validate() {
    const errs = {}
    if (!form.email.trim() || (!USE_MOCK && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))) {
      errs.email = USE_MOCK ? 'Enter your username or email.' : 'Enter a valid email address.'
    }
    if (!form.password) errs.password = 'Enter your password.'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function onSubmit(e) {
    e.preventDefault()
    setApiError('')
    if (!validate()) return
    setPending(true)
    try {
      await login(form.email.trim(), form.password)
      navigate(location.state?.from || '/', { replace: true })
    } catch (err) {
      setApiError(err.message || 'Sign-in failed. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-logo">
        <span className="mark" aria-hidden="true" />
        <strong style={{ fontSize: '1.1rem' }}>Chess Arena</strong>
      </div>
      <h1 className="page-title" style={{ textAlign: 'center' }}>Sign in</h1>
      {apiError && <div className="form-error" role="alert">{apiError}</div>}
      <form className="card" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="login-email">{USE_MOCK ? 'Username or email' : 'Email'}</label>
          <input
            id="login-email"
            type={USE_MOCK ? 'text' : 'email'}
            autoComplete="username"
            value={form.email}
            onChange={set('email')}
          />
          <span className="error">{fieldErrors.email || ''}</span>
        </div>
        <div className="field">
          <label htmlFor="login-password">Password</label>
          <div className="password-wrap">
            <input
              id="login-password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={form.password}
              onChange={set('password')}
            />
            <button
              type="button"
              className="toggle"
              onClick={() => setShow((s) => !s)}
              aria-pressed={show}
            >
              {show ? 'Hide' : 'Show'}
            </button>
          </div>
          <span className="error">{fieldErrors.password || ''}</span>
        </div>
        <button className="btn primary block" disabled={pending} type="submit">
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p style={{ textAlign: 'center', marginTop: '1rem' }}>
        New here? <Link to="/signup">Create an account</Link>
      </p>
      {USE_MOCK && <p style={{ textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.85rem' }}>
        Demo account: <code>riya</code> / <code>Demo@1234</code> (any of the 8 seeded
        names works)
      </p>}
    </div>
  )
}
