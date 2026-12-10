import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { authApi } from '../api/endpoints.js'
import ArenaAuth from '../components/ArenaAuth.jsx'

export default function RecoverAccount() {
  const [emailAvailable, setEmailAvailable] = useState(false)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [completed, setCompleted] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    authApi.recoveryOptions(controller.signal).then(options => setEmailAvailable(options.email)).catch(() => {})
    return () => controller.abort()
  }, [])

  async function submit(event, action) {
    event.preventDefault()
    setError('')
    setMessage('')
    setPending(true)
    try {
      await action()
    } catch (err) {
      setError(err.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <ArenaAuth title="Recover your account" description="Enter your recovery code to set a new password."
      related={<Link to="/login">Back to sign-in</Link>}>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {!completed && (
        <>
          {emailAvailable && (
            <form className="arena-auth-form" onSubmit={event => void submit(event, async () => {
              await authApi.recoveryEmail(email)
              setMessage('If that email has an eligible account, a recovery code will arrive shortly.')
            })}>
              <label className="field">Email
                <input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required />
              </label>
              <button className="btn ghost block" type="submit" disabled={pending}>Email a recovery code</button>
            </form>
          )}
          <form className="arena-auth-form" onSubmit={event => void submit(event, async () => {
            await authApi.resetPassword(code, password)
            setCode('')
            setPassword('')
            setCompleted(true)
            setMessage('Password updated. Sign in using your new password.')
          })}>
            <label className="field">Recovery code
              <input autoComplete="one-time-code" spellCheck={false}
                value={code} onChange={event => setCode(event.target.value)} required />
            </label>
            <label className="field">New password
              <input type="password" autoComplete="new-password" minLength={8} maxLength={72}
                value={password} onChange={event => setPassword(event.target.value)} required />
            </label>
            <button className="btn primary block" type="submit" disabled={pending}>Reset password</button>
          </form>
        </>
      )}
    </ArenaAuth>
  )
}
