import { useRef, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { ArrowRight, Check, Eye, EyeOff, ShieldCheck, UserRound } from 'lucide-react'
import { useSession } from '../auth/SessionContext.jsx'
import { USE_MOCK } from '../api/client.js'
import ArenaAuth from '../components/ArenaAuth.jsx'

const demoPlayers = [
  { name: 'Riya', username: 'riya', email: 'arena_riya@example.test' },
  { name: 'Kabir', username: 'kabir', email: 'arena_kabir@example.test' },
]
const demoAdmin = { name: 'Admin', email: 'arena_admin@example.test' }

export default function Login({ admin = false }) {
  const { login } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const passwordField = useRef(null)
  const submitButton = useRef(null)
  const mockPlayer = USE_MOCK && !admin
  const demoPassword = mockPlayer ? 'Demo@1234' : ''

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
      await login(form.email.trim(), form.password, admin ? 'ADMIN' : 'PLAYER')
      navigate(admin ? '/admin' : location.state?.from || '/', { replace: true })
    } catch (err) {
      setApiError(err.message || 'Sign-in failed. Please try again.')
    } finally {
      setPending(false)
    }
  }

  function fillDemo(account) {
    setForm({ email: mockPlayer ? account.username : account.email, password: demoPassword })
    setShow(false)
    setFieldErrors({})
    setApiError('')
    const nextField = mockPlayer ? submitButton : passwordField
    nextField.current?.focus()
  }

  const related = admin
    ? <Link to="/login">Player sign-in</Link>
    : <>New here? <Link to="/signup" state={location.state}>Create an account</Link><span aria-hidden="true"> · </span><Link to="/admin/login">Admin sign-in</Link></>

  return (
    <ArenaAuth title={admin ? 'Admin sign-in' : 'Player sign-in'} admin={admin}
      description={admin ? 'Manage reports, games and player accounts.' : 'Sign in for your next match.'}
      related={related}>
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
              ref={passwordField}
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
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>
          {fieldErrors.password && <span id="login-password-error" className="error">{fieldErrors.password}</span>}
        </div>
        <button className="btn primary block" ref={submitButton} disabled={pending} type="submit">
          {pending ? 'Signing in…' : 'Sign in'} <ArrowRight aria-hidden="true" />
        </button>
      </form>
      {(!admin || !USE_MOCK) && <fieldset className="arena-auth-demo" disabled={pending}>
        <legend>{admin ? 'Demo admin' : 'Demo players'}</legend>
        <div className="arena-auth-demo-options">
          {(admin ? [demoAdmin] : demoPlayers).map(account => {
            const selected = form.email === (mockPlayer ? account.username : account.email) && (!mockPlayer || form.password === demoPassword)
            return (
              <button className="btn ghost" key={account.email} type="button" onClick={() => fillDemo(account)}
                data-selected={selected} aria-label={`Fill ${account.name} ${mockPlayer ? 'credentials' : 'email'}`}>
                {selected ? <Check aria-hidden="true" /> : admin ? <ShieldCheck aria-hidden="true" /> : <UserRound aria-hidden="true" />}
                {account.name}
              </button>
            )
          })}
        </div>
        {!mockPlayer && <p>Enter the password provided by the site owner.</p>}
      </fieldset>}
    </ArenaAuth>
  )
}
