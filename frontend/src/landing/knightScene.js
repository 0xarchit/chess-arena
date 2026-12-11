import {
  ACESFilmicToneMapping, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial,
  OrthographicCamera, Scene, WebGLRenderer,
} from 'three'
import { pieceGeometry } from './chessSet.js'

const frameInterval = 1000 / 30

export function createKnightScene(host) {
  const canvas = document.createElement('canvas')
  const options = { alpha: true, antialias: true, powerPreference: 'low-power' }
  const context = canvas.getContext('webgl2', options)
  if (!context) return null

  const renderer = new WebGLRenderer({ canvas, context, ...options })
  const scene = new Scene()
  const geometry = pieceGeometry('n').center()
  const material = new MeshStandardMaterial({ color: '#c69a5d', metalness: .38, roughness: .34 })
  const knight = new Mesh(geometry, material)
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 20)
  camera.position.set(0, .36, 4)
  camera.lookAt(0, 0, 0)

  const key = new DirectionalLight('#ffe0b5', 3.1)
  key.position.set(-2, 3, 4)
  const rim = new DirectionalLight('#efab61', 2.6)
  rim.position.set(3, 1, -3)
  scene.add(knight, key, rim, new HemisphereLight('#f5dcbf', '#493521', 1.3))
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4))
  renderer.toneMapping = ACESFilmicToneMapping

  let active = false
  let previousFrame = -Infinity
  let previousScroll = NaN
  let scrollOffset = 0
  function render(now) {
    if (now - previousFrame < frameInterval) return
    previousFrame = now
    if (window.scrollY !== previousScroll) {
      previousScroll = window.scrollY
      const { top, height } = host.getBoundingClientRect()
      scrollOffset = Math.max(-.6, Math.min(.6, .5 - (top + height / 2) / window.innerHeight))
    }
    knight.position.set(scrollOffset * .36, Math.sin(now / 1100) * .055 - scrollOffset * .35, 0)
    knight.rotation.set(-.075, -.47 + scrollOffset * .9 + Math.sin(now / 1900) * .15, -.09 + scrollOffset * .17)
    renderer.render(scene, camera)
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height || context.isContextLost()) return
    const halfWidth = 1.17 * width / height
    Object.assign(camera, { left: -halfWidth, right: halfWidth, top: 1.17, bottom: -1.17 })
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    previousScroll = NaN
    previousFrame = -Infinity
    render(performance.now())
    host.dataset.ready = 'true'
  }

  function setActive(value) {
    active = value
    renderer.setAnimationLoop(active && !context.isContextLost() ? render : null)
  }

  function onLoss() {
    host.dataset.ready = 'false'
    renderer.setAnimationLoop(null)
  }

  function onRestore() {
    resize()
    setActive(active)
  }

  const observer = new ResizeObserver(resize)
  function dispose() {
    observer.disconnect()
    canvas.removeEventListener('webglcontextlost', onLoss)
    canvas.removeEventListener('webglcontextrestored', onRestore)
    renderer.setAnimationLoop(null)
    geometry.dispose()
    material.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
    delete host.dataset.ready
  }

  try {
    resize()
    host.appendChild(canvas)
    canvas.addEventListener('webglcontextlost', onLoss)
    canvas.addEventListener('webglcontextrestored', onRestore)
    observer.observe(host)
    return { setActive, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
