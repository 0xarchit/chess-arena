/** Skeleton loading placeholders (PS 1.4: "Loading (skeletons/spinners)"). */

export function SkeletonLine({ width = '100%', height = 14 }) {
  return (
    <div
      className="skeleton"
      style={{ width, height: `${height}px` }}
      aria-hidden="true"
    />
  )
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="card" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <SkeletonLine
          key={i}
          width={i === lines - 1 ? '60%' : '100%'}
          height={13}
        />
      ))}
    </div>
  )
}

export function SkeletonTable({ rows = 5, cols = 4 }) {
  return (
    <div className="table-wrap" aria-hidden="true" aria-busy="true">
      <table className="data">
        <thead>
          <tr>
            {Array.from({ length: cols }, (_, c) => (
              <th key={c}><SkeletonLine width="60%" height={10} /></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <tr key={r}>
              {Array.from({ length: cols }, (_, c) => (
                <td key={c}><SkeletonLine width={c === 0 ? '80%' : '55%'} height={12} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Skeleton for the lobby's rating + quick-pair area. */
export function SkeletonLobby() {
  return (
    <div aria-busy="true" aria-label="Loading lobby">
      <div className="lobby-hero">
        <div className="skeleton" style={{ width: 52, height: 52, borderRadius: '50%' }} />
        <div style={{ flex: 1 }}>
          <SkeletonLine width="40%" height={20} />
          <div style={{ height: 8 }} />
          <SkeletonLine width="25%" height={12} />
        </div>
      </div>
      <div className="rating-cards">
        {['bullet', 'blitz', 'rapid'].map((c) => (
          <div key={c} className="rating-card">
            <SkeletonLine width="50%" height={9} />
            <div style={{ height: 8 }} />
            <SkeletonLine width="60%" height={22} />
          </div>
        ))}
      </div>
      <div className="lobby-grid" style={{ marginTop: '1.25rem' }}>
        <SkeletonCard lines={5} />
        <SkeletonCard lines={4} />
      </div>
    </div>
  )
}
