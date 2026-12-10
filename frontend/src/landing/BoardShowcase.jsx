import { useEffect, useRef, useState } from 'react'
import { Box, ChevronLeft, ChevronRight } from 'lucide-react'
import { featuredOpening, featuredPly } from './openings.js'

const step = Math.PI / 6
const position = featuredOpening.positions[featuredPly]
const poster = `${import.meta.env.BASE_URL}arena/italian-board.webp`

export default function BoardShowcase() {
  const host = useRef(null)
  const controller = useRef(null)
  const drag = useRef(null)
  const angle = useRef(0)
  const frame = useRef(0)
  const [ready, setReady] = useState(false)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const element = host.current
    let alive = true
    const loader = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      loader.disconnect()
      import('./boardScene.js').then(({ createBoardScene }) => {
        if (!alive) return
        controller.current = createBoardScene(element, position.fen)
        setReady(Boolean(controller.current))
      }).catch(() => { if (alive) setReady(false) })
    })
    loader.observe(element)
    const onLoss = () => {
      drag.current = null
      setDragging(false)
      setReady(false)
    }
    element.addEventListener('webglcontextlost', onLoss, true)
    return () => {
      alive = false
      loader.disconnect()
      element.removeEventListener('webglcontextlost', onLoss, true)
      cancelAnimationFrame(frame.current)
      controller.current?.dispose()
      controller.current = null
    }
  }, [])

  function rotate(value) {
    angle.current = value
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => controller.current?.rotate(value))
  }

  function startDrag(event) {
    if (!ready || !event.isPrimary || event.button !== 0) return
    drag.current = { id: event.pointerId, x: event.clientX, angle: angle.current }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }
  function moveDrag(event) {
    const start = drag.current
    if (start?.id === event.pointerId) rotate(start.angle + (start.x - event.clientX) * .008)
  }
  function endDrag(event) {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    setDragging(false)
  }

  return (
    <figure className="landing-stage" aria-label={`${featuredOpening.name}, after ${position.label}`}>
      <div className="landing-stage-art" data-ready={ready} data-dragging={dragging}
        onPointerDown={startDrag} onPointerMove={moveDrag}
        onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
        <img className="landing-stage-poster" src={poster} width="1080" height="720" fetchpriority="high" alt=""
          draggable="false" />
        <div className="landing-stage-canvas" ref={host} />
      </div>
      <figcaption className="landing-stage-caption">
        <span><Box aria-hidden="true" />{featuredOpening.name}<i aria-hidden="true">/</i>{position.label}</span>
        {ready && <div className="landing-stage-controls">
          <button type="button" aria-label="Rotate board left" onClick={() => rotate(angle.current - step)}><ChevronLeft /></button>
          <button type="button" aria-label="Rotate board right" onClick={() => rotate(angle.current + step)}><ChevronRight /></button>
        </div>}
      </figcaption>
    </figure>
  )
}
