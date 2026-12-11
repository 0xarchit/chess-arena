import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigationType, useSearchParams } from 'react-router-dom'
import { adminApi } from '../api/task3.js'
import { useSession } from '../auth/SessionContext.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx'
import ModerationGame from '../components/task3/ModerationGame.jsx'
import { demoEvidence, demoModeration } from '../components/task3/demoModeration.js'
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
  const [reason, setReason] = useState('')
  useEffect(() => {
    setReason('')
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
          <div className="field">
            <label htmlFor="admin-action-reason">Moderation reason</label>
            <textarea id="admin-action-reason" rows={3} maxLength={1000} value={reason}
              disabled={saving} onChange={event => setReason(event.target.value)} />
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="task3-actions">
            <button className="btn" type="button" autoFocus disabled={saving} onClick={onClose}>Cancel</button>
            <button className={`btn ${action.destructive ? 'danger' : 'primary'}`} type="button"
              disabled={saving || reason.trim().length < 3} onClick={() => onConfirm(reason.trim())}>
              {action.button} {saving && <LoadingState label="Saving moderation action…" inline />}
            </button>
          </div>
        </>
      )}
    </dialog>
  )
}

function Reports({ resource, page, setPage, status, setStatus, onReview, onVoid, evidence,
  setEvidence, evidenceRevision, demo }) {
  const reports = resource.data?.items ?? []
  const navigation = useNavigationType()
  const inspect = useRef(null)
  useEffect(() => {
    if (navigation === 'POP' && !resource.loading) inspect.current?.focus()
  }, [navigation, resource.loading])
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
        }}>
          {REPORT_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {resource.refreshing && <LoadingState label="Refreshing reports…" inline />}
      {resource.loading ? <LoadingState label="Loading reports…" /> :
        resource.error ? <ErrorState message={resource.error} onRetry={resource.refresh} /> :
        reports.length === 0 ? (
          <EmptyState title={status ? `No ${heading.toLowerCase()} reports` : 'No reports'} action={
            status && <button type="button" className="btn ghost" onClick={() => setStatus('')}>Show all reports</button>
          } />
        ) : (
          <ul className="task3-reports">
            {reports.map((item) => (
              <li key={item._id}>
                <article>
                  <div className="task3-panel-heading">
                    <h3>{item.reportedName ?? 'Deleted account'}</h3>
                    <span className="task3-grade" data-grade={item.status}>
                      {REPORT_STATUSES.find(([value]) => value === item.status)?.[1] ?? item.status}
                    </span>
                  </div>
                  <p className="task3-muted">Filed by {item.reporterName ?? 'Deleted account'}{displayDate(item.createdAt) && (
                    <> · <time dateTime={item.createdAt}>{displayDate(item.createdAt)}</time></>
                  )}</p>
                  <p className="task3-report-reason">{item.reason}</p>
                  {item.status !== 'OPEN' && (item.reviewedBy || item.decisionReason) && (
                    <p className="task3-muted">
                      Reviewed by {item.reviewerName ?? 'Moderator'}
                      {displayDate(item.reviewedAt) && <> · {displayDate(item.reviewedAt)}</>}
                      {item.decisionReason && <> · {item.decisionReason}</>}
                    </p>
                  )}
                  <div className="task3-actions">
                    <button type="button" className="btn ghost" aria-expanded={evidence === item._id}
                      ref={evidence === item._id ? inspect : undefined}
                      aria-controls={`evidence-${item._id}`}
                      onClick={() => setEvidence(evidence === item._id ? null : item._id)}>
                      {evidence === item._id ? 'Hide evidence' : 'Inspect game'}
                    </button>
                    {item.status === 'OPEN' && onReview && (
                      <>
                        <button className="btn" type="button" onClick={() => onReview(item, 'UPHELD')}>Uphold</button>
                        <button className="btn ghost" type="button" onClick={() => onReview(item, 'DISMISSED')}>Dismiss</button>
                      </>
                    )}
                  </div>
                  <div id={`evidence-${item._id}`} hidden={evidence !== item._id}>
                    {evidence === item._id && <ModerationGame key={evidenceRevision} id={item.gameId}
                      reportedId={item.reportedId} onVoid={onVoid} sample={demo ? demoEvidence : undefined} />}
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

function Users({ resource, page, setPage, search, onSearch, onModerate, state, setState }) {
  const [draft, setDraft] = useState(search)
  const users = resource.data?.items ?? []

  function clearSearch() {
    setDraft('')
    onSearch('')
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
      }}>
        <div className="field">
          <label htmlFor="admin-user-search">Search by username</label>
          <input id="admin-user-search" type="search" placeholder="Search players" value={draft}
            onChange={(event) => setDraft(event.target.value)} maxLength={80} />
        </div>
        <div className="field">
          <label htmlFor="admin-user-state">Account status</label>
          <select id="admin-user-state" value={state} onChange={event => setState(event.target.value)}>
            <option value="">All accounts</option>
            <option value="flagged">Flagged</option>
            <option value="banned">Banned</option>
          </select>
        </div>
        <button className="btn" type="submit">Search</button>
        {(search || draft) && <button className="btn ghost" type="button" onClick={clearSearch}>Clear</button>}
      </form>
      {resource.refreshing && <LoadingState label="Refreshing accounts…" inline />}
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
                {user.role === 'PLAYER' && onModerate && (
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

function queryPage(value) {
  const page = Number(value)
  return Number.isInteger(page) ? Math.min(10000, Math.max(1, page)) : 1
}

function AdminConsole({ demo }) {
  const [params, setParams] = useSearchParams()
  const tab = ['users', 'games'].includes(params.get('tab')) ? params.get('tab') : 'reports'
  const reportPage = queryPage(params.get('reportPage'))
  const status = params.get('status')
  const reportStatus = REPORT_STATUSES.some(([value]) => value === status) ? status : 'OPEN'
  const userPage = queryPage(params.get('userPage'))
  const search = (params.get('search') ?? '').slice(0, 80)
  const state = ['flagged', 'banned'].includes(params.get('state')) ? params.get('state') : ''
  const evidence = params.get('evidence')
  const updateView = useCallback((changes, replace = false) => {
    setParams(current => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(changes)) {
        if (value == null) next.delete(key)
        else next.set(key, value)
      }
      return next
    }, { replace })
  }, [setParams])
  const [gameId, setGameId] = useState('')
  const [lookup, setLookup] = useState(null)
  const [lookupVersion, setLookupVersion] = useState(0)
  const [action, setAction] = useState(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState(null)
  const api = demo ? demoModeration : adminApi
  const loadReports = useCallback(opts => api.reports(reportPage, reportStatus, opts), [api, reportPage, reportStatus])
  const loadUsers = useCallback(opts => api.users(userPage, search, state, opts), [api, search, state, userPage])
  const stats = useTask3Resource(api.stats)
  const reports = useTask3Resource(loadReports, tab === 'reports')
  const users = useTask3Resource(loadUsers, tab === 'users')

  useEffect(() => {
    const resource = tab === 'reports' ? reports : users
    const page = tab === 'reports' ? reportPage : userPage
    const last = Math.max(1, resource.data?.totalPages ?? page)
    if (tab !== 'games' && page > last) {
      updateView({ [tab === 'reports' ? 'reportPage' : 'userPage']: last, evidence: null }, true)
    }
  }, [reportPage, reports.data, tab, updateView, userPage, users.data])

  function ask(next) {
    setActionError('')
    setAction(next)
  }

  function voidGame(id) {
    ask({
      title: 'Void this game?',
      description: `Game ${id} will be voided and its rating and statistics adjustments reverted.`,
      button: 'Void game', success: 'Game voided.', destructive: true, run: reason => adminApi.voidGame(id, reason),
    })
  }

  function reviewReport(item, status) {
    const uphold = status === 'UPHELD'
    ask({
      title: uphold ? 'Uphold this report?' : 'Dismiss this report?',
      description: `The report for game ${item.gameId} will leave the open queue.`,
      button: uphold ? 'Uphold report' : 'Dismiss report',
      success: uphold ? 'Report upheld.' : 'Report dismissed.',
      run: reason => adminApi.reviewReport(item._id, status, reason),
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
      run: reason => adminApi.updateUser(user._id, { [field]: next, reason }),
    })
  }

  async function confirm(reason) {
    if (!action || saving) return
    setSaving(true)
    setNotice(null)
    setActionError('')
    try {
      await action.run(reason)
      setNotice(action.success)
      setAction(null)
      stats.refresh()
      reports.refresh()
      users.refresh()
      setLookupVersion((current) => current + 1)
    } catch (error) {
      if (error.code === 'REPORT_RESOLVED') {
        setAction(null)
        setNotice(error.message)
        stats.refresh()
        updateView({ status: '' }, true)
        reports.refresh()
      } else setActionError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="task3-page task3-moderation">
      <StudyHeader icon="shield" title={demo ? 'Moderation demo' : 'Moderation'}
        context={demo ? 'Read-only preview with sample reports and game evidence.' : 'Review reports, verify game evidence and manage accounts.'}>
        <button type="button" className="btn ghost" onClick={stats.refresh} disabled={stats.loading || stats.refreshing}>
          Refresh stats {stats.refreshing && <LoadingState label="Refreshing platform statistics…" inline />}
        </button>
      </StudyHeader>
      <PlatformStats resource={stats} />
      {notice && <p className="task3-notice" role="status">{notice}</p>}
      <section className="card task3-admin-panel">
        <nav className="task3-section-nav" aria-label="Moderation section">
          <button aria-pressed={tab === 'reports'} type="button" onClick={() => updateView({ tab: null })}>Reports</button>
          <button aria-pressed={tab === 'users'} type="button" onClick={() => updateView({ tab: 'users' })}>Accounts</button>
          <button aria-pressed={tab === 'games'} type="button" onClick={() => updateView({ tab: 'games' })}>Game lookup</button>
        </nav>
        {tab === 'reports' && <Reports resource={reports} page={reportPage}
          setPage={page => updateView({ reportPage: page, evidence: null })} status={reportStatus}
          setStatus={value => updateView({ status: value, reportPage: null, evidence: null })}
          onReview={demo ? undefined : reviewReport} onVoid={demo ? undefined : voidGame}
          evidence={evidence} setEvidence={value => updateView({ evidence: value }, true)}
          evidenceRevision={lookupVersion} demo={demo} />}
        {tab === 'users' && <Users key={search} resource={users} page={userPage}
          setPage={page => updateView({ userPage: page })} search={search}
          onSearch={value => updateView({ search: value, userPage: null })}
          state={state} setState={value => updateView({ state: value, userPage: null })}
          onModerate={demo ? undefined : changeUser} />}
        {tab === 'games' && (
          <div className="task3-admin-results">
            <h2>Find a game</h2>
            {demo ? <ModerationGame id={demoEvidence.id} sample={demoEvidence} /> : <>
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
            </>}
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
  if (!['ADMIN', 'DEMO_ADMIN'].includes(user?.role)) {
    return <EmptyState title="Admin access required" hint="Only admin accounts can access moderation."
      action={<Link to="/admin/login" className="btn">Admin sign-in</Link>} />
  }
  return <AdminConsole demo={user.role === 'DEMO_ADMIN'} />
}
