import { useEffect, useRef } from 'react'
import ChessPiece from '../components/ChessPiece.jsx'

export default function FloatingKnight() {
  const host = useRef(null)

  useEffect(() => {
    if (!window.IntersectionObserver || !window.ResizeObserver) return

    const element = host.current
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
    let alive = true
    let visible = false
    let requested = false
    let scene

    function update() {
      const active = visible && motion.matches
      scene?.setActive(active)
      if (!active || requested) return
      requested = true
      import('./knightScene.js').then(({ createKnightScene }) => {
        if (!alive) return
        if (!motion.matches) {
          requested = false
          return
        }
        scene = createKnightScene(element)
        scene?.setActive(visible)
      }).catch(() => { /* Keep the static illustration when WebGL is unavailable. */ })
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    })
    observer.observe(element)
    motion.addEventListener('change', update)
    return () => {
      alive = false
      observer.disconnect()
      motion.removeEventListener('change', update)
      scene?.dispose()
    }
  }, [])

  return (
    <div className="landing-knight" ref={host} aria-hidden="true">
      <div className="landing-knight-fallback"><ChessPiece type="n" color="w" /></div>
    </div>
  )
}
