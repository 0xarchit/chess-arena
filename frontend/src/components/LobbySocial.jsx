import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { challengesApi, friendsApi } from '../api/endpoints.js'
import { usernameHint, usernamePattern } from '../auth/accountRules.js'
import useTask3Resource from '../hooks/useTask3Resource.js'
import ChallengeCard from './ChallengeCard.jsx'
import { EmptyState, ErrorState, LoadingState } from './States.jsx'
import { useToast } from './Toast.jsx'
import '../styles/career.css'

const views = {
  friends: { label: 'Friends', api: friendsApi, filter: 'ACCEPTED', empty: 'No friends yet.' },
  received: { label: 'Requests received', api: friendsApi, filter: 'INCOMING', empty: 'No incoming friend requests.' },
  sent: { label: 'Requests sent', api: friendsApi, filter: 'OUTGOING', empty: 'No outgoing friend requests.' },
  inbox: { label: 'Challenge inbox', api: challengesApi, filter: 'INCOMING', empty: 'No incoming challenges.' },
  outbox: { label: 'Challenge outbox', api: challengesApi, filter: 'OUTGOING', empty: 'No pending invitations.' },
}

function PlayerName({ player }) {
  return player?.username
    ? <Link to={`/u/${encodeURIComponent(player.username)}`}>{player.username}</Link>
    : (player ? 'Unavailable player' : 'Invitation link')
}

export default function LobbySocial({ socialUpdate }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [view, setView] = useState('friends')
  const [page, setPage] = useState(1)
  const [username, setUsername] = useState('')
  const [opponent, setOpponent] = useState(null)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [inputError, setInputError] = useState('')
  const { api, filter, empty } = views[view]
  const showingChallenges = api === challengesApi
  const load = useCallback(opts => api.list(filter, page, opts), [api, filter, page])
  const { data, error, loading, refreshing, refresh } = useTask3Resource(load)
  const loadingLabel = `Loading ${views[view].label.toLowerCase()}…`
  const handledUpdate = useRef(null)

  useEffect(() => {
    if (!socialUpdate || handledUpdate.current === socialUpdate) return
    handledUpdate.current = socialUpdate
    if (socialUpdate.status === 'REMOVED') {
      setOpponent(current => current?.id === socialUpdate.id ? null : current)
    }
    if ((view === 'sent' || view === 'received') && socialUpdate.status === 'ACCEPTED') {
      setView('friends')
      setPage(1)
      setNotice('')
      return
    }
    if (socialUpdate.scope === 'all' || socialUpdate.scope === (showingChallenges ? 'challenges' : 'friends')) refresh()
  }, [socialUpdate, showingChallenges, view, refresh])

  useEffect(() => {
    if (!data) return
    if (page > Math.max(1, data.totalPages)) setPage(Math.max(1, data.totalPages))
    if (view === 'friends' && opponent && !data.items.some(row => row.id === opponent.id)) setOpponent(null)
  }, [data, opponent, page, view])

  function show(next) {
    setView(next)
    setPage(1)
    setOpponent(null)
    if (view === next && page === 1) refresh()
  }

  async function act(action) {
    setPending(true)
    try {
      await action()
    } catch (err) {
      toast.error(err.message)
      refresh()
    } finally {
      setPending(false)
    }
  }

  function sendRequest(event) {
    event.preventDefault()
    setNotice('')
    const name = username.trim()
    if (!usernamePattern.test(name)) {
      setInputError(usernameHint)
      return
    }
    setInputError('')
    void act(async () => {
      const request = await friendsApi.send(name)
      setUsername('')
      if (request.status === 'ACCEPTED') {
        setNotice(`You and ${request.player.username} are already friends.`)
        show('friends')
      } else if (request.direction === 'INCOMING') {
        setNotice(`${request.player.username} has already sent you a request.`)
        show('received')
      } else {
        setNotice(`Friend request sent to ${request.player.username}.`)
        show('sent')
      }
    })
  }

  function friendAction(row) {
    if (row.status === 'ACCEPTED') {
      const name = row.player.username
      function removeFriend() {
        if (!window.confirm(name ? `Remove ${name} from your friends?` : 'Remove this friend?')) return
        void act(async () => {
          await friendsApi.remove(row.id)
          setOpponent(current => current?.id === row.id ? null : current)
          toast.success('Friend removed.')
          refresh()
        })
      }
      return (
        <div className="arena-social-actions">
          {name && <button className="btn ghost" type="button" disabled={pending} onClick={() => setOpponent(row)}>Challenge</button>}
          <button className="btn ghost" type="button" disabled={pending} onClick={removeFriend}>Remove friend</button>
        </div>
      )
    }
    if (view === 'received') {
      return <button className="btn" type="button" disabled={pending} onClick={() => void act(async () => {
        await friendsApi.accept(row.id)
        toast.success('Friend request accepted.')
        setNotice('')
        show('friends')
      })}>Accept friend</button>
    }
    return null
  }

  function challengeAction(row) {
    const incoming = view === 'inbox'
    return (
      <div className="arena-social-actions">
        {!incoming && !row.to && (
          <button className="btn ghost" type="button" disabled={pending} onClick={() => void act(async () => {
            const url = new URL(row.invitePath, window.location.origin)
            await navigator.clipboard.writeText(url.href)
            toast.success('Invitation link copied.')
          })}>Copy link</button>
        )}
        {incoming && <button className="btn primary" type="button" disabled={pending} onClick={() => void act(async () => {
          const { gameId } = await challengesApi.accept(row.token)
          navigate(`/game/${gameId}`)
        })}>Accept challenge</button>}
        <button className="btn ghost" type="button" disabled={pending} onClick={() => void act(async () => {
          await challengesApi.close(row.token, incoming ? 'decline' : 'cancel')
          toast.success(incoming ? 'Challenge declined.' : 'Invitation cancelled.')
          refresh()
        })}>{incoming ? 'Decline challenge' : 'Cancel invitation'}</button>
      </div>
    )
  }

  return (
    <section className="career-panel arena-social" aria-labelledby="arena-social-title">
      <form className="arena-social-request" onSubmit={sendRequest}>
        <div className="field">
          <label htmlFor="arena-friend-name">Player username</label>
          <input id="arena-friend-name" value={username} maxLength={24} autoComplete="off"
            onChange={event => { setUsername(event.target.value); setInputError('') }}
            aria-invalid={Boolean(inputError)} aria-describedby={inputError ? 'arena-friend-error' : undefined} />
          {inputError && <span id="arena-friend-error" className="error">{inputError}</span>}
        </div>
        <button className="btn" type="submit" disabled={pending}>Send friend request</button>
        {notice && <p className="arena-social-notice" role="status">{notice}</p>}
      </form>
      <div className="arena-social-actions" role="group" aria-label="Friends and challenge lists">
        {Object.entries(views).map(([key, { label }]) => (
          <button key={key} className="btn ghost" type="button" aria-pressed={view === key} disabled={pending}
            onClick={() => show(key)}>{label}</button>
        ))}
      </div>
      <div className="arena-social-list-head">
        <h3>{views[view].label}</h3>
        <button className="btn ghost" type="button" disabled={loading || refreshing || pending} onClick={refresh}>
          Refresh list {refreshing && <LoadingState label={loadingLabel} inline />}
        </button>
      </div>
      {loading && <LoadingState label={loadingLabel} />}
      {error && <ErrorState message={error} onRetry={refresh} />}
      {data && (
        <>
          {data.items.length ? <ul className="arena-social-list">
            {data.items.map(row => (
              <li key={row.id ?? row.token}>
                <div>
                  <PlayerName player={showingChallenges ? (view === 'inbox' ? row.from : row.to) : row.player} />
                  {showingChallenges && <small>{row.timeControl} · {row.rated ? 'Rated' : 'Casual'}</small>}
                </div>
                {showingChallenges ? challengeAction(row) : friendAction(row)}
              </li>
            ))}
          </ul> : <EmptyState title={empty} />}
          {(page > 1 || data.totalPages > 1) && (
            <div className="arena-page-actions">
              <button className="btn ghost" type="button" disabled={pending || page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <button className="btn ghost" type="button" disabled={pending || page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </>
      )}
      {opponent && (
        <div className="arena-social-challenge">
          <ChallengeCard key={opponent.id} opponent={opponent.player} onCreated={() => show('outbox')} />
          <button className="btn ghost" type="button" onClick={() => setOpponent(null)}>Close challenge form</button>
        </div>
      )}
    </section>
  )
}
