import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useSession } from '../auth/SessionContext.jsx'
import ArenaAuth from '../components/ArenaAuth.jsx'

export default function Signup() {
  const { signup } = useSession()
  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' })
  const [show, setShow] = useState(false)
  const [pending, setPending] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [apiError, setApiError] = useState('')

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  function validate() {
    const errs = {}
    const u = form.username.trim()
    if (!u) errs.username = 'Choose a username.'
    else if (!/^[a-zA-Z0-9_-]{3,20}$/.test(u))
      errs.username = '3–20 characters: letters, numbers, - or _.'

    if (!form.email.trim()) errs.email = 'Enter your email.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      errs.email = 'That email address looks invalid.'

    if (!form.password) errs.password = 'Choose a password.'
    else if (form.password.length < 8)
      errs.password = 'Use at least 8 characters.'
    else if (!/[A-Z]/.test(form.password) || !/[0-9]/.test(form.password))
      errs.password = 'Include at least one uppercase letter and one number.'

    if (form.confirm !== form.password)
      errs.confirm = 'Passwords do not match.'

    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function onSubmit(e) {
    e.preventDefault()
    setApiError('')
    if (!validate()) return
    setPending(true)
    try {
      await signup(form.username.trim(), form.email.trim(), form.password)
      navigate(location.state?.from || '/', { replace: true })
    } catch (err) {
      setApiError(err.message || 'Registration failed. Please try again.')
    } finally {
      setPending(false)
    }
  }

  const field = (key, label, props) => (
    <div className="field">
      <label htmlFor={`su-${key}`}>{label}</label>
      <input id={`su-${key}`} value={form[key]} onChange={set(key)}
        aria-invalid={Boolean(fieldErrors[key])} aria-describedby={fieldErrors[key] ? `su-${key}-error` : undefined} {...props} />
      {fieldErrors[key] && <span id={`su-${key}-error`} className="error">{fieldErrors[key]}</span>}
    </div>
  )

  return (
    <ArenaAuth title="Create your account" description="Play rated matches and track your progress." related={<>Already registered? <Link to="/login" state={location.state}>Sign in</Link></>}>
      {apiError && <div className="form-error" role="alert">{apiError}</div>}
      <form className="arena-auth-form" onSubmit={onSubmit} noValidate>
        {field('username', 'Username', { autoComplete: 'username' })}
        {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
        <div className="field">
          <label htmlFor="su-password">Password</label>
          <div className="password-wrap">
            <input
              id="su-password"
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'su-password-error' : undefined}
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
          {fieldErrors.password && <span id="su-password-error" className="error">{fieldErrors.password}</span>}
        </div>
        {field('confirm', 'Confirm password', { type: show ? 'text' : 'password', autoComplete: 'new-password' })}
        <button className="btn primary block" disabled={pending} type="submit">
          {pending ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </ArenaAuth>
  )
}
