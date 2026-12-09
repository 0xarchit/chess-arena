/** Reusable loading, empty, and error states for data-driven screens. */

export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="state" role="status" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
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
export function FetchState({ loading, error, empty, skeleton, onRetry, children }) {
  if (error) return <ErrorState message={error} onRetry={onRetry} />
  if (loading) return skeleton || <LoadingState />
  if (empty) return empty
  return children
}
