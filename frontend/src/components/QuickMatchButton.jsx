import { Swords } from 'lucide-react'

export default function QuickMatchButton({ onClick, searching, primary = false }) {
  return (
    <button className={`btn ${primary ? 'primary' : 'ghost'} arena-icon-copy`} type="button" onClick={onClick}
      aria-haspopup={searching ? undefined : 'dialog'} aria-controls={searching ? 'quick-pair' : 'match-time-controls'}>
      <Swords aria-hidden="true" />
      {searching ? 'View search' : 'Find a match'}
      {searching && <small className="arena-quick-format">{searching}</small>}
    </button>
  )
}
