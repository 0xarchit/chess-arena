import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../api/task3.js'
import { useSession } from '../auth/SessionContext.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx'
import '../styles/task3.css'

const STATS = [
  ['onlineUsers', 'Online now'], ['liveGames', 'Live games'], ['gamesToday', 'Games today'],
  ['users', 'Accounts'], ['openReports', 'Open reports'],
]
const REPORT_STATUSES = [
  ['OPEN', 'Open'], ['UPHELD', 'Upheld'], ['DISMISSED', 'Dismissed'], ['', 'All reports'],
]
const objectId = /^[a-f0-9]{24}$/i

function useResource(load) {
  const [response, setResponse] = useState({ data: null, error: '', loading: true })
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((count) => count + 1), [])

  useEffect(() => {
    let disposed = false
    setResponse({ data: null, error: '', loading: true })
    load().then(
      (data) => { if (!disposed) setResponse({ data, error: '', loading: false }) },
      (error) => { if (!disposed) setResponse({ data: null, error: error.message, loading: false }) },
    )
    return () => { disposed = true }
  }, [load, revision])

  return { ...response, refresh }
}

function PlatformStats({ resource }) {
  if (resource.loading) return <LoadingState label="Loading platform statistics…" />
  if (resource.error) return <ErrorState message={resource.error} onRetry={resource.refresh} />
  return (
    <dl className="task3-admin-stats" aria-label="Platform statistics">
      {STATS.map(([key, name]) => (
        <div className="card" key={key}><dt>{name}</dt><dd>{resource.data[key] ?? '—'}</dd></div>
      ))}
    </dl>
  )
}

function Pager({ page, totalPages, setPage }) {
  if (totalPages <= 1 && page === 1) return null
  return (
    <nav className="pager" aria-label="Results pages">
      <button className="btn" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      <span className="info">Page {page} of {Math.max(totalPages, 1)}</span>
      <button className="btn" type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
    </nav>
  )
}

function Confirmation({ action, saving, onClose, onConfirm }) {
  const dialog = useRef(null)
  useEffect(() => {
    if (action && !dialog.current.open) dialog.current.showModal()
    if (!action && dialog.current.open) dialog.current.close()
  }, [action])
  return (
    <dialog className="task3-confirm" ref={dialog} aria-labelledby="admin-confirm-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!saving) onClose()
      }}>
      {action && (
        <>
          <h2 id="admin-confirm-title">{action.title}</h2>
          <p>{action.description}</p>
          <div className="task3-actions">
            <button className="btn" type="button" autoFocus disabled={saving} onClick={onClose}>Cancel</button>
            <button className="btn danger" type="button" disabled={saving} onClick={onConfirm}>
              {saving ? 'Saving…' : action.button}
            </button>
          </div>
        </>
      )}
    </dialog>
  )
}

function Reports({ resource, page, setPage, status, setStatus, onReview, onVoid }) {
  const reports = resource.data?.items ?? []
  return (
    <>
      <div className="field task3-admin-filter">
        <label htmlFor="report-status">Report status</label>
        <select id="report-status" value={status} onChange={(event) => {
          setStatus(event.target.value)
          setPage(1)
        }}>
          {REPORT_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {resource.loading ? <LoadingState label="Loading reports…" /> :
        resource.error ? <ErrorState message={resource.error} onRetry={resource.refresh} /> :
        reports.length === 0 ? <EmptyState title="No reports here" hint="Reports appear when players flag an opponent." /> : (
          <ul className="task3-reports">
            {reports.map((item) => (
              <li key={item._id}>
                <div>
                  <div className="task3-panel-heading">
                    <h3>{item.reason}</h3>
                    <span className="task3-grade" data-grade={item.status}>{item.status.toLowerCase()}</span>
                  </div>
                  <p className="task3-muted">Game <Link className="mono" to={`/review/${item.gameId}`}>{item.gameId}</Link></p>
                </div>
                <div className="task3-actions">
                  {item.status === 'OPEN' && (
                    <>
                      <button className="btn" type="button" onClick={() => onReview(item, 'UPHELD')}>Uphold</button>
                      <button className="btn" type="button" onClick={() => onReview(item, 'DISMISSED')}>Dismiss</button>
                    </>
                  )}
                  <button className="btn danger" type="button" onClick={() => onVoid(item.gameId)}>Void game</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      <Pager page={page} totalPages={resource.data?.totalPages ?? 1} setPage={setPage} />
    </>
  )
}

function Users({ resource, page, setPage, onSearch, onModerate }) {
  const [draft, setDraft] = useState('')
  const users = resource.data?.items ?? []
  return (
    <>
      <form className="task3-inline-form" onSubmit={(event) => {
        event.preventDefault()
        onSearch(draft.trim())
        setPage(1)
      }}>
        <div className="field">
          <label htmlFor="admin-user-search">Search by username</label>
          <input id="admin-user-search" type="search" placeholder="Search players" value={draft}
            onChange={(event) => setDraft(event.target.value)} maxLength={80} />
        </div>
        <button className="btn" type="submit">Search</button>
      </form>
      {resource.loading ? <LoadingState label="Loading accounts…" /> :
        resource.error ? <ErrorState message={resource.error} onRetry={resource.refresh} /> :
        users.length === 0 ? <EmptyState title="No matching accounts" /> : (
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th scope="col">Username</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user._id}>
                    <td>{user.username}</td>
                    <td>{user.role}</td>
                    <td>{user.isBanned ? 'Banned' : user.flagged ? 'Flagged' : 'Active'}</td>
                    <td>
                      {user.role === 'PLAYER' && (
                        <div className="task3-actions">
                          <button className="btn" type="button"
                            onClick={() => onModerate(user, 'flagged')}>{user.flagged ? 'Clear flag' : 'Flag'}</button>
                          <button className={`btn${user.isBanned ? '' : ' danger'}`} type="button"
                            onClick={() => onModerate(user, 'isBanned')}>{user.isBanned ? 'Unban' : 'Ban'}</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      <Pager page={page} totalPages={resource.data?.totalPages ?? 1} setPage={setPage} />
    </>
  )
}

function AdminConsole() {
  const [tab, setTab] = useState('reports')
  const [reportPage, setReportPage] = useState(1)
  const [reportStatus, setReportStatus] = useState('OPEN')
  const [userPage, setUserPage] = useState(1)
  const [search, setSearch] = useState('')
  const [gameId, setGameId] = useState('')
  const [action, setAction] = useState(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState(null)
  const stats = useResource(adminApi.stats)
  const reports = useResource(useCallback(() => adminApi.reports(reportPage, reportStatus), [reportPage, reportStatus]))
  const users = useResource(useCallback(() => adminApi.users(userPage, search), [search, userPage]))

  function voidGame(id) {
    setAction({
      title: 'Void this game?',
      description: `Game ${id} will be voided and its rating and statistics adjustments reverted.`,
      button: 'Void game', success: 'Game voided.', run: () => adminApi.voidGame(id),
    })
  }

  function reviewReport(item, status) {
    const uphold = status === 'UPHELD'
    setAction({
      title: uphold ? 'Uphold this report?' : 'Dismiss this report?',
      description: `The report for game ${item.gameId} will leave the open queue.`,
      button: uphold ? 'Uphold report' : 'Dismiss report',
      success: uphold ? 'Report upheld.' : 'Report dismissed.',
      run: () => adminApi.reviewReport(item._id, status),
    })
  }

  function changeUser(user, field) {
    const next = !user[field]
    const verb = field === 'isBanned' ? (next ? 'Ban' : 'Unban') : (next ? 'Flag' : 'Clear flag for')
    setAction({
      title: `${verb} ${user.username}?`,
      description: field === 'isBanned' && next
        ? 'Banning this account ends its active sessions.'
        : 'The account status will be updated immediately.',
      button: verb === 'Clear flag for' ? 'Clear flag' : verb,
      success: `Account updated for ${user.username}.`,
      run: () => adminApi.updateUser(user._id, { [field]: next }),
    })
  }

  async function confirm() {
    if (!action || saving) return
    setSaving(true)
    setNotice(null)
    try {
      await action.run()
      setNotice({ text: action.success })
      stats.refresh()
      reports.refresh()
      users.refresh()
    } catch (error) {
      setNotice({ text: error.message, error: true })
    } finally {
      setSaving(false)
      setAction(null)
    }
  }

  return (
    <div className="task3-page">
      <header className="task3-heading">
        <h1>Moderation</h1>
        <p>Review player reports and manage accounts and game outcomes.</p>
      </header>
      <PlatformStats resource={stats} />
      {notice && <p className={notice.error ? 'form-error' : 'task3-notice'} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
      <section className="card task3-admin-panel">
        <div className="tabs" aria-label="Moderation section">
          <button className={`tab${tab === 'reports' ? ' active' : ''}`} aria-pressed={tab === 'reports'}
            type="button" onClick={() => setTab('reports')}>Reports</button>
          <button className={`tab${tab === 'users' ? ' active' : ''}`} aria-pressed={tab === 'users'}
            type="button" onClick={() => setTab('users')}>Accounts</button>
        </div>
        {tab === 'reports' ? <Reports resource={reports} page={reportPage} setPage={setReportPage}
          status={reportStatus} setStatus={setReportStatus} onReview={reviewReport} onVoid={voidGame} /> :
          <Users resource={users} page={userPage} setPage={setUserPage} onSearch={setSearch} onModerate={changeUser} />}
      </section>
      <section className="card task3-admin-panel">
        <h2>Void a game by ID</h2>
        <form className="task3-inline-form" onSubmit={(event) => {
          event.preventDefault()
          if (objectId.test(gameId.trim())) voidGame(gameId.trim())
        }}>
          <div className="field">
            <label htmlFor="void-game-id">Game ID</label>
            <input id="void-game-id" value={gameId} onChange={(event) => setGameId(event.target.value)}
              placeholder="24-character game ID" autoComplete="off" maxLength={24} required />
          </div>
          <button className="btn danger" disabled={!objectId.test(gameId.trim())} type="submit">Void game</button>
        </form>
      </section>
      <Confirmation action={action} saving={saving} onClose={() => setAction(null)} onConfirm={confirm} />
    </div>
  )
}

export default function Admin() {
  const { user, restoring } = useSession()
  if (restoring) return <LoadingState label="Checking account access…" />
  if (user?.role !== 'ADMIN') {
    return <EmptyState title="Admin access required" hint="Only admin accounts can access moderation."
      action={<Link to="/" className="btn">Back to lobby</Link>} />
  }
  return <AdminConsole />
}
