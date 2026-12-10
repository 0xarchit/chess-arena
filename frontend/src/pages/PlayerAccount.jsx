import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { USE_MOCK } from '../api/client.js'
import { authApi } from '../api/endpoints.js'
import { readSession, withSessionLock, writeSession } from '../auth/session.js'
import { useSession } from '../auth/SessionContext.jsx'
import ArenaAuth from '../components/ArenaAuth.jsx'

export default function PlayerAccount() {
  const { user } = useSession()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function run(action) {
    setPending(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(err.message)
    } finally {
      setPending(false)
    }
  }

  async function endSession(action) {
    const sessionId = readSession()?.id
    await action()
    await withSessionLock(() => {
      if (readSession()?.id === sessionId) writeSession(null)
    })
    navigate(user.role === 'ADMIN' ? '/admin/login' : '/login', { replace: true })
  }

  async function download() {
    const data = await authApi.exportAccount()
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'chess-arena-account.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <ArenaAuth title="Account" description={user.username} related={<Link to="/">Back to the lobby</Link>}>
      {error && <p className="form-error" role="alert">{error}</p>}
      {user.isDemo || USE_MOCK ? <p>Account controls are available for personal accounts.</p> : (
        <div className="arena-auth-form">
          <button className="btn ghost block" type="button" disabled={pending}
            onClick={() => void run(() => endSession(authApi.logoutAll))}>Sign out of all sessions</button>
          {user.role === 'PLAYER' && (
            <>
              <button className="btn ghost block" type="button" disabled={pending}
                onClick={() => void run(download)}>Download account data</button>
              <form className="arena-auth-form" onSubmit={(event) => {
                event.preventDefault()
                if (confirmDelete) void run(() => endSession(() => authApi.deleteAccount(password)))
                else void run(async () => {
                  const { code } = await authApi.recoveryCode(password)
                  setRecoveryCode(code)
                  setPassword('')
                })
              }}>
                <label className="field">Current password
                  <input type="password" autoComplete="current-password" value={password}
                    onChange={event => setPassword(event.target.value)} required />
                </label>
                {confirmDelete ? (
                  <>
                    <p>Your profile and messages will be removed. Opponents keep their games and ratings.</p>
                    <button className="btn primary block" type="submit" disabled={pending}>Permanently delete account</button>
                    <button className="btn ghost block" type="button" onClick={() => setConfirmDelete(false)}>Cancel</button>
                  </>
                ) : (
                  <>
                    <button className="btn ghost block" type="submit" disabled={pending}>Generate recovery code</button>
                    {recoveryCode && <p role="status">Save this one-time code <code>{recoveryCode}</code></p>}
                    <button className="btn ghost block" type="button" disabled={pending}
                      onClick={() => { setRecoveryCode(''); setConfirmDelete(true) }}>Delete account</button>
                  </>
                )}
              </form>
            </>
          )}
        </div>
      )}
    </ArenaAuth>
  )
}
