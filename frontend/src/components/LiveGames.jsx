import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { ArrowUpRight, Eye, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { gamesApi } from '../api/endpoints.js'
import useTask3Resource from '../hooks/useTask3Resource.js'
import ChessBoard from './ChessBoard.jsx'
import { ArenaMark, PlayerAvatar } from './ArenaIdentity.jsx'
import QuickMatchButton from './QuickMatchButton.jsx'
import { ErrorState, LoadingState } from './States.jsx'

function AllLiveGames({ onWatch }) {
  const [page, setPage] = useState(1)
  const load = useCallback(({ signal }) => gamesApi.livePage(page, signal), [page])
  const { data, loading, refreshing, error, refresh } = useTask3Resource(load)

  useEffect(() => {
    const timer = window.setInterval(() => { if (!document.hidden) refresh() }, 15000)
    return () => window.clearInterval(timer)
  }, [refresh])

  if (loading) return <LoadingState label="Loading live games…" />
  if (error) return <ErrorState title="Live games unavailable" message={error} onRetry={refresh} />
  const pages = Math.max(1, data?.totalPages ?? 1)
  return (
    <>
      {refreshing && <LoadingState label="Refreshing live games…" inline />}
      <LiveGames live={data?.items} onWatch={onWatch} />
      {(pages > 1 || page > 1) && <nav className="pager" aria-label="Live games pages">
        <button type="button" className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="info">{page > pages ? 'Games have ended' : `Page ${page} of ${pages}`}</span>
        <button type="button" className="btn" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </>
  )
}

export function LiveGamesPreview({ listing, onFindMatch, searching, refreshing }) {
  const dialog = useRef(null)
  const preview = useRef(null)
  const opener = useRef(null)
  const title = useId()
  const [open, setOpen] = useState(false)
  const more = (listing.total ?? listing.items.length) > 3

  function close() {
    setOpen(false)
    if (more) opener.current?.focus()
    else preview.current?.focus()
  }

  return (
    <div ref={preview} tabIndex={-1}>
      {refreshing && <LoadingState label="Refreshing live games…" inline />}
      <LiveGames live={listing.items.slice(0, 3)} onFindMatch={onFindMatch} searching={searching} />
      {more && <div className="arena-live-more">
        <button ref={opener} type="button" className="btn ghost" aria-haspopup="dialog" onClick={() => {
          dialog.current.showModal()
          setOpen(true)
        }}>Show all ({listing.total ?? listing.items.length})</button>
      </div>}
      <dialog className="arena-dialog arena-live-dialog" ref={dialog} aria-labelledby={title} onClose={close}>
        <header className="arena-dialog-head">
          <h2 id={title}>Public live games</h2>
          <button autoFocus type="button" className="arena-icon-button" aria-label="Close live games"
            onClick={() => dialog.current.close()}><X aria-hidden="true" /></button>
        </header>
        {open && <AllLiveGames onWatch={() => dialog.current.close()} />}
      </dialog>
    </div>
  )
}

export default function LiveGames({ live, onFindMatch, searching, onWatch }) {
  if (!live?.length) {
    return (
      <div className="arena-live-empty">
        <ArenaMark />
        <div><h3>The boards are quiet</h3><p>Live games will appear here as players take their seats.</p></div>
        {onFindMatch && <QuickMatchButton onClick={onFindMatch} searching={searching} />}
      </div>
    )
  }

  return (
    <ul className="arena-live-list">
      {live.map((game) => (
        <li key={game.id} className="arena-live-game">
          {game.fen && <div className="arena-mini-board" aria-hidden="true" inert=""><ChessBoard fen={game.fen} lastMove={game.lastMove} readOnly showCoordinates={false} animate={false} enableSounds={false} /></div>}
          <div className="arena-live-pair">
            <span className="arena-live-player"><PlayerAvatar name={game.white} /><strong>{game.white}</strong><span>{game.whiteRating ?? '—'}</span></span>
            <span className="arena-live-player"><PlayerAvatar name={game.black} /><strong>{game.black}</strong><span>{game.blackRating ?? '—'}</span></span>
          </div>
          <div className="arena-live-details">
            <span><span className="arena-presence" /> {game.status === 'WAITING' ? 'Waiting' : 'Live'} · {game.timeControl}</span>
            {game.viewers != null && <span><Eye size={15} aria-hidden="true" /> {game.viewers} watching</span>}
          </div>
          <Link className="btn ghost arena-icon-copy" to={`/watch/${game.id}`} onClick={onWatch}>Watch Game <ArrowUpRight /></Link>
        </li>
      ))}
    </ul>
  )
}
