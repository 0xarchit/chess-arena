import {
  BoxGeometry, CanvasTexture, ExtrudeGeometry, LatheGeometry, Shape, SphereGeometry,
  SRGBColorSpace, Vector2,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Profiles run from the felt base to the top of each turned piece.
const foot = [
  [0, 0], [.26, 0], [.31, .025], [.335, .06], [.335, .099], [.32, .129],
  [.275, .156], [.265, .176], [.284, .188], [.285, .213], [.255, .235],
]
const profiles = {
  p: [[.22, .26], [.15, .31], [.105, .43], [.09, .53], [.115, .56], [.185, .59], [.18, .63], [.105, .66], [0, .67]],
  n: [[.235, .27], [.20, .32], [.21, .36], [.29, .38], [.30, .42], [.25, .46], [0, .46]],
  b: [[.22, .28], [.16, .42], [.103, .68], [.113, .82], [.15, .88], [.24, .91], [.25, .95], [.19, .99], [.18, 1.03], [.21, 1.1], [.19, 1.18], [.135, 1.28], [.055, 1.38], [0, 1.4]],
  r: [[.211, .3], [.182, .51], [.191, .68], [.218, .78], [.27, .82], [.278, .86], [.282, .96], [0, .96]],
  q: [[.24, .28], [.168, .47], [.116, .77], [.122, .96], [.162, 1.04], [.24, 1.066], [.25, 1.1], [.21, 1.135], [.16, 1.15], [.18, 1.22], [.266, 1.36], [.27, 1.39], [.18, 1.37], [.095, 1.38], [0, 1.41]],
  k: [[.242, .28], [.176, .48], [.124, .80], [.13, 1.03], [.174, 1.12], [.25, 1.145], [.258, 1.18], [.194, 1.22], [.167, 1.24], [.194, 1.32], [.247, 1.39], [.242, 1.44], [.15, 1.49], [.073, 1.5], [0, 1.5]],
}

function ball(radius, x, y, z) {
  return new SphereGeometry(radius, 24, 16).translate(x, y, z)
}

function knightHead() {
  const head = new Shape()
  head.moveTo(-.22, .44)
  head.bezierCurveTo(-.16, .62, .055, .76, .01, .91)
  head.bezierCurveTo(-.075, .886, -.19, .844, -.262, .89)
  head.lineTo(-.358, .957)
  head.quadraticCurveTo(-.404, 1.01, -.355, 1.068)
  head.lineTo(-.16, 1.246)
  head.lineTo(-.063, 1.285)
  head.lineTo(-.018, 1.464)
  head.quadraticCurveTo(.034, 1.432, .076, 1.339)
  head.bezierCurveTo(.21, 1.31, .316, 1.18, .326, 1.04)
  head.bezierCurveTo(.36, .862, .24, .68, .246, .53)
  head.lineTo(.269, .44)
  head.closePath()
  return new ExtrudeGeometry(head, {
    depth: .17, bevelSize: .048, bevelThickness: .07, bevelSegments: 4, curveSegments: 14,
  }).translate(0, 0, -.085)
}

export function pieceGeometry(type) {
  const profile = [...foot, ...profiles[type]].map(([radius, y]) => new Vector2(radius, y))
  const parts = [new LatheGeometry(profile, 48)]
  if (type === 'p') parts.push(ball(.19, 0, .79, 0))
  if (type === 'b') parts.push(ball(.064, 0, 1.41, 0))
  if (type === 'n') {
    parts.push(knightHead())
    for (const side of [-1, 1]) {
      parts.push(ball(.032, -.131, 1.18, side * .15))
    }
  }
  if (type === 'r' || type === 'q') {
    const count = type === 'r' ? 6 : 8
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count
      const radius = type === 'r' ? .226 : .225
      const x = Math.sin(angle) * radius
      const z = Math.cos(angle) * radius
      parts.push(type === 'r'
        ? new BoxGeometry(.163, .131, .102).rotateY(angle).translate(x, 1.012, z)
        : ball(.056, x, 1.411, z))
    }
    if (type === 'q') parts.push(ball(.105, 0, 1.421, 0), ball(.055, 0, 1.54, 0))
  }
  if (type === 'k') {
    parts.push(new BoxGeometry(.09, .347, .089).translate(0, 1.66, 0))
    parts.push(new BoxGeometry(.27, .086, .089).translate(0, 1.711, 0))
  }
  const triangles = parts.map(part => part.index ? part.toNonIndexed() : part)
  const geometry = mergeGeometries(triangles)
  for (const part of new Set([...parts, ...triangles])) part.dispose()
  if (type === 'p') geometry.scale(.84, .94, .84)
  return geometry
}

export function boardTexture(pieces) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1152
  const ctx = canvas.getContext('2d')
  const tile = 128
  const rim = 64
  ctx.fillStyle = '#352b24'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const x = rim + file * tile
      const y = rim + rank * tile
      const light = (rank + file) % 2 === 0
      ctx.fillStyle = light ? '#b38b61' : '#292a27'
      ctx.fillRect(x, y, tile, tile)
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, tile, tile)
      ctx.clip()
      // A different length of wood grain is visible in each square.
      const phase = file * 23 + rank * 31
      for (let line = -4; line < 52; line++) {
        ctx.beginPath()
        for (let step = 0; step <= 8; step++) {
          const dx = step * 16
          const dy = line * 3 + Math.sin(line * .7 + phase + step * .43) * 2 + dx * .09
          if (step) ctx.lineTo(x + dx, y + dy)
          else ctx.moveTo(x, y + dy)
        }
        ctx.strokeStyle = line % 4 === 0 ? 'rgba(30,16,9,.13)' : 'rgba(245,209,167,.08)'
        ctx.lineWidth = .9
        ctx.stroke()
      }
      ctx.restore()
    }
  }
  for (const { square, type } of pieces) {
    const x = rim + (square.charCodeAt(0) - 97 + .5) * tile
    const y = rim + (8 - Number(square[1]) + .5) * tile
    const radius = tile * (type === 'p' ? .38 : .45)
    const shadow = ctx.createRadialGradient(x, y, radius * .45, x, y, radius)
    shadow.addColorStop(0, 'rgba(21, 15, 10, .48)')
    shadow.addColorStop(1, 'rgba(21, 15, 10, 0)')
    ctx.fillStyle = shadow
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  ctx.strokeStyle = '#d4b083'
  ctx.lineWidth = 2
  ctx.strokeRect(rim - 3, rim - 3, 8 * tile + 6, 8 * tile + 6)
  ctx.strokeStyle = '#805f41'
  ctx.strokeRect(9, 9, canvas.width - 18, canvas.height - 18)
  ctx.font = '24px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#d8b58a'
  for (let i = 0; i < 8; i++) {
    const centre = rim + (i + .5) * tile
    const file = 'ABCDEFGH'[i]
    ctx.fillText(file, centre, canvas.height - 32)
    ctx.fillText(file, centre, 32)
    ctx.fillText(String(8 - i), 32, centre)
    ctx.fillText(String(8 - i), canvas.width - 32, centre)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}
