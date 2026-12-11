import ChessPiece from './ChessPiece.jsx'
import './LoadingState.css'

export function LoadingState({ label = 'Loading…', inline = false }) {
  const Container = inline ? 'span' : 'div'
  return (
    <Container className={`chess-loading${inline ? ' chess-loading-inline' : ''}`} role="status">
      <span className="chess-loading-board" aria-hidden="true">
        <span className="chess-loading-knight"><ChessPiece type="n" color="w" /></span>
      </span>
      <span className="chess-loading-label">{label}</span>
    </Container>
  )
}

export function EmptyState({ title = 'Nothing here yet', hint, action }) {
  return (
    <div className="state">
      <strong>{title}</strong>
      {hint && <span>{hint}</span>}
      {action}
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div className="state" role="alert">
      <strong style={{ color: 'var(--danger)' }}>{title}</strong>
      {message && <span>{message}</span>}
      {onRetry && (
        <button className="btn" onClick={onRetry} type="button">
          Try again
        </button>
      )}
    </div>
  )
}

/** Wraps a data-fetch render with loading, error, and empty states. */
export function FetchState({ loading, refreshing, error, empty, label, onRetry, children }) {
  if (error) return <ErrorState message={error} onRetry={onRetry} />
  if (loading) return <LoadingState label={label} />
  return <>{refreshing && <LoadingState label={label} inline />}{empty || children}</>
}
