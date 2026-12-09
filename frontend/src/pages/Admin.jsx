import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../api/task3.js'
import { useSession } from '../auth/SessionContext.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx'
import ModerationGame from '../components/task3/ModerationGame.jsx'
import { StudyHeader, StudyIcon } from '../components/task3/StudyIdentity.jsx'
import useTask3Resource from '../hooks/useTask3Resource.js'
import '../styles/task3.css'

const STATS = [
  ['onlineUsers', 'Online now', 'target'], ['liveGames', 'Live games', 'knight'], ['gamesToday', 'Games today', 'analysis'],
  ['users', 'Accounts', 'shield'], ['openReports', 'Open reports', 'alert'],
]
const REPORT_STATUSES = [
  ['OPEN', 'Open'], ['UPHELD', 'Upheld'], ['DISMISSED', 'Dismissed'], ['', 'All reports'],
]
const objectId = /^[a-f0-9]{24}$/i
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function displayDate(value) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? dateFormat.format(date) : null
}

function PlatformStats({ resource }) {
  if (resource.loading) return <LoadingState label="Loading platform statistics…" />
  if (resource.error) return <ErrorState message={resource.error} onRetry={resource.refresh} />
  return (
    <dl className="task3-admin-stats" aria-label="Platform statistics">
      {STATS.map(([key, name, icon]) => (
        <div key={key} data-open={key === 'openReports' && resource.data[key] > 0 || undefined}>
          <dt><StudyIcon name={icon} size={17} /> {name}</dt>
          <dd>{resource.data[key]?.toLocaleString() ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

function Pager({ page, totalPages, setPage, label }) {
  if (totalPages <= 1 && page === 1) return null
  return (
    <nav className="pager" aria-label={label}>
      <button className="btn" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      <span className="info">Page {page} of {Math.max(totalPages, 1)}</span>
      <button className="btn" type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
    </nav>
  )
}

function Confirmation({ action, saving, error, onClose, onConfirm }) {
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
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="task3-actions">
            <button className="btn" type="button" autoFocus disabled={saving} onClick={onClose}>Cancel</button>
            <button className={`btn ${action.destructive ? 'danger' : 'primary'}`} type="button"
              disabled={saving} onClick={onConfirm}>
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
  const [evidence, setEvidence] = useState(null)
  const heading = REPORT_STATUSES.find(([value]) => value === status)?.[1] ?? 'Reports'
  return (
    <div className="task3-admin-results">
      <div className="task3-admin-panel-head">
        <h2>Report queue</h2>
        {!resource.loading && !resource.error && <span className="task3-score">{resource.data.total ?? reports.length} results</span>}
      </div>
      <div className="task3-move-filter">
        <label htmlFor="report-status">Status</label>
        <select id="report-status" value={status} onChange={(event) => {
          setStatus(event.target.value)
          setPage(1)
          setEvidence(null)
        }}>
          {REPORT_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {resource.loading ? <LoadingState label="Loading reports…" /> :
        resource.error ? <ErrorState message={resource.error} onRetry={resource.refresh} /> :
        reports.length === 0 ? (
          <EmptyState title={status ? `No ${heading.toLowerCase()} reports` : 'No reports'} action={
            status && <button type="button" className="btn ghost" onClick={() => { setStatus(''); setPage(1) }}>Show all reports</button>
          } />
        ) : (
          <ul className="task3-reports">
            {reports.map((item) => (
              <li key={item._id}>
                <article>
                  <div className="task3-panel-heading">
                    <h3>Player report</h3>
                    <span className="task3-grade" data-grade={item.status}>
                      {REPORT_STATUSES.find(([value]) => value === item.status)?.[1] ?? item.status}
                    </span>
                  </div>
                  {displayDate(item.createdAt) && <time dateTime={item.createdAt}>{displayDate(item.createdAt)}</time>}
                  <p className="task3-report-reason">{item.reason}</p>
                  <div className="task3-actions">
                    <button type="button" className="btn ghost" aria-expanded={evidence === item._id}
                      aria-controls={`evidence-${item._id}`}
                      onClick={() => setEvidence(evidence === item._id ? null : item._id)}>
                      {evidence === item._id ? 'Hide evidence' : 'Inspect game'}
                    </button>
                    {item.status === 'OPEN' && (
                      <>
                        <button className="btn" type="button" onClick={() => onReview(item, 'UPHELD')}>Uphold</button>
                        <button className="btn ghost" type="button" onClick={() => onReview(item, 'DISMISSED')}>Dismiss</button>
                      </>
                    )}
                  </div>
                  <div id={`evidence-${item._id}`} hidden={evidence !== item._id}>
                    {evidence === item._id && <ModerationGame id={item.gameId} reportedId={item.reportedId} onVoid={onVoid} />}
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      <Pager page={page} totalPages={resource.data?.totalPages ?? 1} setPage={setPage} label="Report pages" />
    </div>
  )
}

function Users({ resource, page, setPage, search, onSearch, onModerate }) {
  const [draft, setDraft] = useState(search)
  const users = resource.data?.items ?? []

  function clearSearch() {
    setDraft('')
    onSearch('')
    setPage(1)
  }

  return (
    <div className="task3-admin-results">
      <div className="task3-admin-panel-head">
        <h2>Accounts</h2>
        {!resource.loading && !resource.error && <span className="task3-score">{resource.data.total ?? users.length} results</span>}
      </div>
      <form className="task3-inline-form" role="search" onSubmit={(event) => {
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
        {(search || draft) && <button className="btn ghost" type="button" onClick={clearSearch}>Clear</button>}
      </form>
      {resource.loading ? <LoadingState label="Loading accounts…" /> :
        resource.error ? <ErrorState message={resource.error} onRetry={resource.refresh} /> :
        users.length === 0 ? <EmptyState title="No matching accounts" hint={search ? `No results for “${search}”.` : undefined}
          action={search && <button className="btn ghost" type="button" onClick={clearSearch}>Clear search</button>} /> : (
          <ul className="task3-account-list">
            {users.map((user) => (
              <li key={user._id}>
                <div className="task3-account-identity">
                  <span className="task3-account-avatar" aria-hidden="true">{user.username.slice(0, 2).toUpperCase()}</span>
                  <div>
                    <strong>{user.username}</strong>
                    <small>{user.role === 'PLAYER' ? 'Player' : 'Administrator'}</small>
                  </div>
                </div>
                <div className="task3-account-badges">
                  {user.isBanned ? <span className="task3-grade" data-grade="Blunder">Banned</span> :
                    <span className="task3-grade" data-grade="Best">Active</span>}
                  {user.flagged && <span className="task3-grade" data-grade="OPEN">Flagged</span>}
                </div>
                {user.role === 'PLAYER' && (
                  <div className="task3-actions">
                    <button className="btn ghost" type="button"
                      onClick={() => onModerate(user, 'flagged')}>{user.flagged ? 'Clear flag' : 'Flag'}</button>
                    <button className={`btn${user.isBanned ? '' : ' danger'}`} type="button"
                      onClick={() => onModerate(user, 'isBanned')}>{user.isBanned ? 'Unban' : 'Ban'}</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      <Pager page={page} totalPages={resource.data?.totalPages ?? 1} setPage={setPage} label="Account pages" />
    </div>
  )
}

function AdminConsole() {
  const [tab, setTab] = useState('reports')
  const [reportPage, setReportPage] = useState(1)
  const [reportStatus, setReportStatus] = useState('OPEN')
  const [userPage, setUserPage] = useState(1)
  const [search, setSearch] = useState('')
  const [gameId, setGameId] = useState('')
  const [lookup, setLookup] = useState(null)
  const [lookupVersion, setLookupVersion] = useState(0)
  const [action, setAction] = useState(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState(null)
  const loadReports = useCallback((opts) => adminApi.reports(reportPage, reportStatus, opts), [reportPage, reportStatus])
  const loadUsers = useCallback((opts) => adminApi.users(userPage, search, opts), [search, userPage])
  const stats = useTask3Resource(adminApi.stats)
  const reports = useTask3Resource(loadReports, tab === 'reports')
  const users = useTask3Resource(loadUsers, tab === 'users')

  useEffect(() => {
    const last = Math.max(1, reports.data?.totalPages ?? reportPage)
    if (reportPage > last) setReportPage(last)
  }, [reportPage, reports.data])

  function ask(next) {
    setActionError('')
    setAction(next)
  }

  function voidGame(id) {
    ask({
      title: 'Void this game?',
      description: `Game ${id} will be voided and its rating and statistics adjustments reverted.`,
      button: 'Void game', success: 'Game voided.', destructive: true, run: () => adminApi.voidGame(id),
    })
  }

  function reviewReport(item, status) {
    const uphold = status === 'UPHELD'
    ask({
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
    ask({
      title: `${verb} ${user.username}?`,
      description: field === 'isBanned' && next
        ? 'Banning this account ends its active sessions.'
        : 'The account status will be updated immediately.',
      button: verb === 'Clear flag for' ? 'Clear flag' : verb,
      success: `Account updated for ${user.username}.`,
      destructive: field === 'isBanned' && next,
      run: () => adminApi.updateUser(user._id, { [field]: next }),
    })
  }

  async function confirm() {
    if (!action || saving) return
    setSaving(true)
    setNotice(null)
    setActionError('')
    try {
      await action.run()
      setNotice(action.success)
      setAction(null)
      stats.refresh()
      reports.refresh()
      users.refresh()
      setLookupVersion((current) => current + 1)
    } catch (error) {
      setActionError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="task3-page task3-moderation">
      <StudyHeader icon="shield" title="Moderation" context="Review reports, verify game evidence and manage accounts.">
        <button type="button" className="btn ghost" onClick={stats.refresh} disabled={stats.loading}>Refresh stats</button>
      </StudyHeader>
      <PlatformStats resource={stats} />
      {notice && <p className="task3-notice" role="status">{notice}</p>}
      <section className="card task3-admin-panel">
        <nav className="task3-section-nav" aria-label="Moderation section">
          <button aria-pressed={tab === 'reports'} type="button" onClick={() => setTab('reports')}>Reports</button>
          <button aria-pressed={tab === 'users'} type="button" onClick={() => setTab('users')}>Accounts</button>
          <button aria-pressed={tab === 'games'} type="button" onClick={() => setTab('games')}>Game lookup</button>
        </nav>
        {tab === 'reports' && <Reports resource={reports} page={reportPage} setPage={setReportPage}
          status={reportStatus} setStatus={setReportStatus} onReview={reviewReport} onVoid={voidGame} />}
        {tab === 'users' && <Users resource={users} page={userPage} setPage={setUserPage}
          search={search} onSearch={setSearch} onModerate={changeUser} />}
        {tab === 'games' && (
          <div className="task3-admin-results">
            <h2>Find a game</h2>
            <form className="task3-inline-form" onSubmit={(event) => {
              event.preventDefault()
              if (!objectId.test(gameId.trim())) return
              setLookup(gameId.trim())
              setLookupVersion((current) => current + 1)
            }}>
              <div className="field">
                <label htmlFor="lookup-game-id">Game ID</label>
                <input id="lookup-game-id" value={gameId} onChange={(event) => setGameId(event.target.value)}
                  placeholder="24-character game ID" autoComplete="off" maxLength={24} required />
              </div>
              <button className="btn primary" disabled={!objectId.test(gameId.trim())} type="submit">Find game</button>
            </form>
            {lookup && <ModerationGame key={`${lookup}:${lookupVersion}`} id={lookup} onVoid={voidGame} />}
          </div>
        )}
      </section>
      <Confirmation action={action} saving={saving} error={actionError} onClose={() => setAction(null)} onConfirm={confirm} />
    </div>
  )
}

export default function Admin() {
  const { user, restoring } = useSession()
  if (restoring) return <LoadingState label="Checking account access…" />
  if (user?.role !== 'ADMIN') {
    return <EmptyState title="Admin access required" hint="Only admin accounts can access moderation."
      action={<Link to="/admin/login" className="btn">Admin sign-in</Link>} />
  }
  return <AdminConsole />
}
