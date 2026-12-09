import { memo, useId } from 'react'

const bodies = {
  p: 'M25 31c-5-3-8-7-8-12a15 15 0 0 1 30 0c0 5-3 9-8 12l4 5c-2 4-6 10-5 16l7 4H19l7-4c1-6-3-12-5-16l4-5Z',
  r: 'M13 9h9v9h6V9h8v9h6V9h9v16l-7 7-2 16 6 8H16l6-8-2-16-7-7V9Z',
  n: 'M17 56c0-9 4-15 10-21l-5-3-9 6-6-5 5-10L31 8l2-7 7 7c10 3 16 13 16 24 0 10-5 15-7 24H17Z',
  b: 'M29 33c-5-4-10-8-10-15 0-5 6-10 13-15 7 5 13 10 13 15 0 7-5 11-10 15l8 5-5 7 4 8 6 3H16l6-3 4-8-5-7 8-5Z',
  q: 'm10 16 12 11 2-16 8 11 8-11 2 16 12-11-10 23-3 9 6 8H17l6-8-3-9-10-23Z',
  k: 'M27 26c-4-9-15-10-17-1-2 8 7 12 12 16l3 7-7 8h28l-7-8 3-7c5-4 14-8 12-16-2-9-13-8-17 1l-2-9v-5h7V7h-7V1h-6v6h-7v5h7v5l-2 9Z',
}

const bases = {
  p: 'M19 53h26l5 6c1 3-1 4-4 4H18c-3 0-5-1-4-4l5-6Z',
  n: 'M15 52h35l5 7c1 3-1 4-4 4H13c-3 0-5-1-4-4l6-7Z',
}
const base = 'M17 53h30l6 6c1 3-1 4-4 4H15c-3 0-5-1-4-4l6-6Z'

function Detail({ type, light }) {
  const carve = light ? '#715846' : '#0b1020'
  const shine = light ? '#fffced' : '#99928a'
  const details = {
    p: 'M22 36q10 4 20 0M26 51q6 2 12 0',
    r: 'M20 24h24M21 31h22M22 46h20',
    n: 'M33 12c10 2 17 11 17 21M14 29l4-2M20 46c3-7 8-11 15-15',
    b: 'm36 9-8 11M23 38q9 4 18 0M26 45h12',
    q: 'M21 34q11 4 22 0M23 40q9 2 18 0M24 48h16',
    k: 'M23 40q9-5 18 0M25 48h14M13 26c1 4 4 7 7 9m24 0c3-2 6-5 7-9',
  }
  return (
    <>
      <path d={details[type]} fill="none" stroke={carve} strokeWidth="1.8" strokeLinecap="round" opacity=".87"/>
      <path d="M17 57q15 2 30 0" fill="none" stroke={shine} strokeWidth="1.5" strokeLinecap="round" opacity=".55"/>
      {type === 'n' && <circle cx="26.4" cy="21" r="1.85" fill={carve}/>}
    </>
  )
}

function ChessPiece({ type, color }) {
  const paint = useId()
  const light = color === 'w'
  if (!bodies[type]) return null
  const palette = light
    ? ['#fffdf4', '#f1e2c1', '#b48b62', '#4e3625']
    : ['#85827d', '#404247', '#171c23', '#101316']

  return (
    <svg viewBox="0 0 64 66" aria-hidden="true" focusable="false" width="100%" height="100%">
      <defs>
        <linearGradient id={paint} x1="15%" y1="10%" x2="92%" y2="86%">
          <stop offset="0%" stopColor={palette[0]}/>
          <stop offset="44%" stopColor={palette[1]}/>
          <stop offset="100%" stopColor={palette[2]}/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="62.5" rx="24" ry="2.5" fill="#111713" opacity=".32"/>
      <g fill={`url(#${paint})`} stroke={palette[3]} strokeWidth="1.6" strokeLinejoin="round">
        <path d={bodies[type]}/>
        {type === 'q' && <>{[[9,14],[24,10],[32,17],[40,10],[55,14]].map(([x,y]) =>
          <circle key={x} cx={x} cy={y} r="3.8"/>
        )}</>}
        <path d={bases[type] ?? base}/>
      </g>
      <Detail type={type} light={light}/>
    </svg>
  )
}

export default memo(ChessPiece)
