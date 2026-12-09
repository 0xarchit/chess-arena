const symbols = {
  knight: 'M11 20h8l-2-5 1-4-4-6-5-2v4l-4 3v3l4-1 3 2-4 6h3ZM7 10l.01.01',
  analysis: 'M3 3v18h18M7 15l4-4 3 2 6-7m-4 0h4v4',
  shield: 'M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Zm-3-10 2 2 4-4',
  target: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-5 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-5 0h.01',
  back: 'm14 18-6-6 6-6M8 12h13',
  chevron: 'm9 18 6-6-6-6',
  previous: 'm15 18-6-6 6-6',
  start: 'M5 6v12m12-12-6 6 6 6',
  end: 'M19 6v12M7 6l6 6-6 6',
  play: 'm8 5 11 7-11 7z',
  pause: 'M9 5v14m6-14v14',
  opponent: 'M6 6h12v12H6zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4M9 9h6v6H9z',
  swap: 'M4 8h16m-4-4 4 4-4 4m4 4H4m4-4-4 4 4 4',
  idea: 'M9 18h6m-5 3h4m-2-19a6 6 0 0 0-3 11c.8.6 1 1.3 1 2h4c0-.7.2-1.4 1-2a6 6 0 0 0-3-11Z',
  check: 'm5 12 4 4L19 6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  question: 'M9 8a3 3 0 1 1 5 2.2c-1.4 1.2-2 1.8-2 3.8m0 4h.01',
  alert: 'M12 3 2 20h20L12 3Zm0 6v5m0 3h.01',
  cross: 'm6 6 12 12M18 6 6 18',
}

export function StudyIcon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={symbols[name]} />
    </svg>
  )
}

export function StudyHeader({ icon, title, children, context }) {
  return (
    <header className="task3-heading task3-workspace-heading">
      <div className="task3-workspace-identity">
        <span className="task3-workspace-mark"><StudyIcon name={icon} size={26} /></span>
        <div>
          <h1>{title}</h1>
          {context && <p>{context}</p>}
        </div>
      </div>
      {children}
    </header>
  )
}

export const rivalProfiles = [
  { name: 'Apprentice', style: 'Openings', hint: 'Learn how to develop pieces and build a safe position.' },
  { name: 'Rookie', style: 'Development', hint: 'Practice a clean opening against a more active opponent.' },
  { name: 'Strategist', style: 'Positioning', hint: 'Expect direct threats and simple tactics.' },
  { name: 'Challenger', style: 'Calculation', hint: 'Check for tactics before committing to your plan.' },
  { name: 'Tactician', style: 'Counterplay', hint: 'Defend threats and convert small advantages.' },
  { name: 'Expert', style: 'Pressure', hint: 'Take your time calculating longer continuations.' },
  { name: 'Master', style: 'Precision', hint: 'Look several moves ahead and expect accurate replies.' },
  { name: 'Grandmaster', style: 'Maximum strength', hint: 'Test yourself against the strongest setting available in this browser.' },
]

export function RivalPortrait({ level, prominent = false }) {
  const index = (level ?? 1) - 1
  return (
    <span aria-hidden="true" className={`task3-rival-portrait${prominent ? ' prominent' : ''}`}
      style={{
        '--portrait-x': `${index % 4 / 3 * 100}%`,
        '--portrait-y': index < 4 ? '0%' : '100%',
        '--portrait-tone': ['#454631', '#614536', '#375046', '#243f43', '#633d34', '#434455', '#503946', '#375144'][index],
      }} />
  )
}
