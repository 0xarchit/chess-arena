export function ArenaMark() {
  return (
    <svg className="arena-brand-mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="6" fill="none" stroke="currentColor" opacity=".55" />
      <path d="m10.1 10.1 4.6-1.7 2.2-3.5 1 3.7c4.3 2 5.5 5.8 4.6 9.6l-1.2 4.6H10.4c.7-3.1 2.4-5.8 5.1-7.7l-4.6 1.5-3.1-2.4 2.3-4.1ZM9 25.6h14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="13.8" cy="11.3" r=".8" fill="currentColor" />
    </svg>
  )
}

export function PlayerAvatar({ name, size = 'regular' }) {
  const tone = Array.from(name ?? '').reduce((n, letter) => n + letter.codePointAt(0), 0) % 4
  const initials = (name ?? '').split(/[_ -]+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
  return <span className={`arena-avatar arena-avatar--${size}`} data-tone={tone} aria-hidden="true">{initials || '–'}</span>
}
