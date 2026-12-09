import { useEffect, useRef } from 'react'
import { materialLabel, moveLabel } from './matchPlayback.js'
import styles from './LiveMatch.module.css'

const navigation = [
  { label: 'Starting position', key: 'Home', glyph: '⇤', destination: () => 0 },
  { label: 'Previous move', key: 'ArrowLeft', glyph: '‹', destination: (ply) => ply - 1 },
  { label: 'Next move', key: 'ArrowRight', glyph: '›', destination: (ply) => ply + 1 },
  { label: 'Latest position', key: 'End', glyph: '⇥', destination: (_, total) => total },
]

function replayKeys(position, selectPosition) {
  return (event) => {
    const control = navigation.find(({ key }) => key === event.key)
    if (!control || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    selectPosition(control.destination(position.ply, position.total))
  }
}

export function PlaybackBar({ position, ended, selectPosition, liveTurn }) {
  const { move, ply, total, viewingHistory, fen } = position
  const latestLabel = ended ? 'Final position' : 'Live position'
  const onKeyDown = replayKeys(position, selectPosition)

  return (
    <div className={styles.playback} data-history={viewingHistory} onKeyDown={onKeyDown}>
      <div className={styles.positionSummary}>
        <div>
          <span className={styles.positionTag} role="status">
            {viewingHistory ? 'Replay' : latestLabel}
          </span>
          <strong>{moveLabel(move, ply)}</strong>
        </div>
        <span className={styles.positionDetail}>{materialLabel(fen)}</span>
      </div>
      <div className={styles.playbackActions} role="group" aria-label="Position controls">
        {navigation.map(({ label, key, glyph, destination }) => {
          const nextPosition = destination(ply, total)
          return (
            <button key={label} type="button" className={styles.positionButton}
              title={label} aria-label={label} aria-keyshortcuts={key}
              disabled={nextPosition < 0 || nextPosition > total || nextPosition === ply}
              onClick={() => selectPosition(nextPosition)}>
              <span aria-hidden="true">{glyph}</span>
            </button>
          )
        })}
        {viewingHistory && (
          <button type="button" className="btn primary" onClick={() => selectPosition(total)}>
            {ended ? 'Final position' : 'Return live'}
          </button>
        )}
      </div>
      {viewingHistory && !ended && (
        <p className={styles.replayNotice}>
          The clocks show live time.{liveTurn && ' Return live to play your turn.'}
        </p>
      )}
    </div>
  )
}

function MoveCell({ move, ply, position, selectPosition }) {
  if (!move) return <td><span className={styles.missingMove}>—</span></td>
  const color = ply % 2 ? 'White' : 'Black'
  const selected = ply === position.ply

  return (
    <td>
      <button type="button" aria-label={`${color} ${moveLabel(move, ply)}`}
        aria-current={selected ? 'step' : undefined}
        className={styles.moveButton}
        onClick={() => selectPosition(ply)}>
        {move.san}
      </button>
    </td>
  )
}

export function MoveHistory({ moves, position, selectPosition }) {
  const scroller = useRef(null)
  const onKeyDown = replayKeys(position, selectPosition)

  useEffect(() => {
    const panel = scroller.current
    const active = panel?.querySelector('[aria-current="step"]')
    if (!active) return
    const bounds = panel.getBoundingClientRect()
    const row = active.getBoundingClientRect()
    const margin = 36
    if (row.top < bounds.top + margin) panel.scrollTop += row.top - bounds.top - margin
    else if (row.bottom > bounds.bottom) panel.scrollTop += row.bottom - bounds.bottom
  }, [position.ply])

  return (
    <section className={styles.panel} aria-labelledby="move-history-title">
      <header className={styles.panelHeader}>
        <h2 id="move-history-title">Move history</h2>
        <span>{position.total ? `${position.ply} / ${position.total} plies` : 'Starting position'}</span>
      </header>
      {moves.length ? (
        <>
          <div className={styles.moveSheet} ref={scroller} onKeyDown={onKeyDown}>
            <table>
              <caption className={styles.srOnly}>Select a move to view its position</caption>
              <thead><tr><th scope="col">Move</th><th scope="col">White</th><th scope="col">Black</th></tr></thead>
              <tbody>
                {Array.from({ length: Math.ceil(moves.length / 2) }, (_, row) => (
                  <tr key={row}>
                    <th scope="row">{row + 1}</th>
                    <MoveCell move={moves[row * 2]} ply={row * 2 + 1} position={position} selectPosition={selectPosition} />
                    <MoveCell move={moves[row * 2 + 1]} ply={row * 2 + 2} position={position} selectPosition={selectPosition} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.shortcut}>
            Use <kbd>←</kbd> and <kbd>→</kbd> in the move list to replay.
          </p>
        </>
      ) : (
        <p className={styles.emptyNote}>The move list will open after White’s first move.</p>
      )}
    </section>
  )
}
