import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, Color, DirectionalLight, InstancedMesh,
  Matrix4, Mesh, MeshStandardMaterial, OrthographicCamera, PCFShadowMap,
  PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, Vector3, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Chess } from 'chess.js'
import { boardTexture, pieceGeometry } from './chessSet.js'

const baseAngle = -.55
const cameraHeight = 9.3
const cameraDistance = 16

export function createBoardScene(host, fen) {
  const canvas = document.createElement('canvas')
  const options = { alpha: true, antialias: true, powerPreference: 'low-power' }
  const context = canvas.getContext('webgl2', options)
  if (!context) return null

  const renderer = new WebGLRenderer({ canvas, context, ...options })
  const scene = new Scene()
  const resources = new Set()
  function keep(resource) {
    resources.add(resource)
    return resource
  }
  function dispose() {
    scene.clear()
    for (const resource of resources) resource.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }

  try {
    renderer.setClearColor(0x000000, 0)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6))
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.toneMappingExposure = .94
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap
    renderer.shadowMap.autoUpdate = false

    const studio = new RoomEnvironment()
    const generator = new PMREMGenerator(renderer)
    try {
      scene.environment = keep(generator.fromScene(studio, .04)).texture
      scene.environmentIntensity = .49
    } finally {
      studio.dispose()
      generator.dispose()
    }

    const key = new DirectionalLight(0xffe3bd, 2.85)
    key.position.set(-5, 10, 5)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 })
    key.shadow.bias = -.0004
    key.shadow.normalBias = .014
    keep(key.shadow)
    const rim = new DirectionalLight(0xffb479, 2.4)
    rim.position.set(4, 6, -5)
    const fill = new DirectionalLight(0xb0cdd5, .65)
    fill.position.set(4, 3, 4)
    scene.add(key, rim, fill, new AmbientLight(0xd1bbac, .12))

    function addMesh(geometry, material, height) {
      const mesh = new Mesh(keep(geometry), keep(material))
      mesh.position.y = height
      mesh.receiveShadow = true
      scene.add(mesh)
      return mesh
    }
    const timber = new MeshStandardMaterial({ color: '#372923', roughness: .40, metalness: .14 })
    const trim = new MeshStandardMaterial({ color: '#be8650', roughness: .27, metalness: .75 })
    addMesh(new RoundedBoxGeometry(9.12, .30, 9.12, 2, .07), timber, -.157).castShadow = true
    addMesh(new BoxGeometry(9.04, .047, 9.04), trim, -.31)
    addMesh(new RoundedBoxGeometry(8.99, .13, 8.99, 2, .038), timber, -.391).castShadow = true
    const pieces = new Chess(fen).board().flat().filter(Boolean)
    const map = keep(boardTexture(pieces))
    map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8)
    addMesh(new PlaneGeometry(9, 9).rotateX(-Math.PI / 2),
      new MeshStandardMaterial({ map, roughness: .55, metalness: .08 }), 0)
    addMesh(new PlaneGeometry(100, 100).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: .24 }), -.47)

    const materials = {
      w: keep(new MeshStandardMaterial({ color: new Color('#cc9d68'), metalness: .70, roughness: .28 })),
      b: keep(new MeshStandardMaterial({ color: new Color('#303536'), metalness: .58, roughness: .27 })),
    }
    for (const type of ['p', 'n', 'b', 'r', 'q', 'k']) {
      const geometry = keep(pieceGeometry(type))
      for (const [side, material] of Object.entries(materials)) {
        const group = pieces.filter(piece => piece.type === type && piece.color === side)
        if (!group.length) continue
        const mesh = keep(new InstancedMesh(geometry, material, group.length))
        mesh.castShadow = mesh.receiveShadow = true
        const matrix = new Matrix4()
        group.forEach(({ square }, index) => {
          const x = square.charCodeAt(0) - 97 - 3.5
          const z = 4.5 - Number(square[1])
          const angle = type === 'n' ? (side === 'w' ? -.55 : Math.PI - .55) : 0
          matrix.makeRotationY(angle).setPosition(x, .006, z)
          mesh.setMatrixAt(index, matrix)
        })
        scene.add(mesh)
      }
    }

    const camera = new OrthographicCamera(-7, 7, 5, -5, .1, 70)
    const centre = new Vector3(0, .44, 0)
    let angle = 0
    let width = 0
    let height = 0
    const render = () => {
      camera.position.set(Math.sin(baseAngle + angle) * cameraDistance, cameraHeight,
        Math.cos(baseAngle + angle) * cameraDistance)
      camera.lookAt(centre)
      renderer.render(scene, camera)
    }
    function resize() {
      const nextWidth = host.clientWidth
      const nextHeight = host.clientHeight
      if (!nextWidth || !nextHeight || (width === nextWidth && height === nextHeight)) return
      width = nextWidth
      height = nextHeight
      const aspect = width / height
      const span = Math.max(7.85, 13.62 / aspect)
      Object.assign(camera, { left: -span * aspect / 2, right: span * aspect / 2, top: span / 2, bottom: -span / 2 })
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      render()
    }
    renderer.shadowMap.needsUpdate = true
    resize()
    canvas.setAttribute('aria-hidden', 'true')
    host.appendChild(canvas)
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    return {
      rotate(value) {
        if (value === angle) return
        angle = value
        render()
      },
      dispose() {
        observer.disconnect()
        dispose()
      },
    }
  } catch (error) {
    dispose()
    throw error
  }
}
