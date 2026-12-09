import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import { USE_MOCK } from '../api/client.js'
import ArenaAuth from '../components/ArenaAuth.jsx'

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
    <ArenaAuth title="Sign in" description="Your next match is waiting." related={<>New here? <Link to="/signup" state={location.state}>Create an account</Link></>}>
      {apiError && <div className="form-error" role="alert">{apiError}</div>}
      <form className="arena-auth-form" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="login-email">{USE_MOCK ? 'Username or email' : 'Email'}</label>
          <input
            id="login-email"
            type={USE_MOCK ? 'text' : 'email'}
            autoComplete="username"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
            value={form.email}
            onChange={set('email')}
          />
          {fieldErrors.email && <span id="login-email-error" className="error">{fieldErrors.email}</span>}
        </div>
        <div className="field">
          <label htmlFor="login-password">Password</label>
          <div className="password-wrap">
            <input
              id="login-password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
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
          {fieldErrors.password && <span id="login-password-error" className="error">{fieldErrors.password}</span>}
        </div>
        <button className="btn primary block" disabled={pending} type="submit">
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      {USE_MOCK && <p className="arena-auth-related">Local demo account <code>riya</code> / <code>Demo@1234</code></p>}
    </ArenaAuth>
  )
}
