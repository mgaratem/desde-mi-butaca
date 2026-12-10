import { BoxGeometry, BufferGeometry, CylinderGeometry, ExtrudeGeometry, Shape } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Las figuras 2D se dibujan en (x, -z) del mundo y se extruyen hacia arriba.
const toWorld = (g: BufferGeometry) => g.rotateX(-Math.PI / 2)

/** Ancho de cada segmento de arco: 48 segmentos por cada 180°. */
const SEGMENT_DEG = 180 / 48

/** Bloque con planta de sector de anillo, desde el piso hasta `height`. Ángulos como en venues/types.ts. */
export function ringBlock(rIn: number, rOut: number, fromDeg: number, toDeg: number, height: number, bottom = 0): BufferGeometry {
  // En tramos de un segmento: la triangulación de un arco largo une vértices lejanos, y al deformar
  // el anillo a un óvalo (warpGeometry) esos triángulos cortan en recta a través de las curvas
  const pieces = Math.ceil(Math.abs(toDeg - fromDeg) / SEGMENT_DEG - 1e-9)
  if (pieces > 1) {
    const step = (toDeg - fromDeg) / pieces
    return mergeGeometries(Array.from({ length: pieces }, (_, k) => ringBlock(rIn, rOut, fromDeg + k * step, fromDeg + (k + 1) * step, height, bottom)))
  }
  // Ángulo del mundo θ → ángulo de la figura φ = 90° − θ
  const a0 = ((90 - toDeg) * Math.PI) / 180
  const a1 = ((90 - fromDeg) * Math.PI) / 180
  const s = new Shape()
  s.absarc(0, 0, rOut, a0, a1, false)
  s.absarc(0, 0, rIn, a1, a0, true)
  const g = new ExtrudeGeometry(s, { depth: height - bottom, bevelEnabled: false, curveSegments: 1 })
  return toWorld(g).translate(0, bottom, 0)
}

/** Prisma de planta poligonal; puntos en coordenadas (x, z) del mundo. */
export function prism(points: [number, number][], height: number) {
  const s = new Shape()
  points.forEach(([x, z], i) => (i === 0 ? s.moveTo(x, -z) : s.lineTo(x, -z)))
  s.closePath()
  return toWorld(new ExtrudeGeometry(s, { depth: height, bevelEnabled: false }))
}

/** Butaca simple mirando hacia -z: asiento, respaldo y apoyabrazos. */
export function chairGeometry() {
  const seat = new BoxGeometry(0.46, 0.08, 0.42).translate(0, 0.45, -0.02)
  const back = new BoxGeometry(0.46, 0.5, 0.06).translate(0, 0.72, 0.2)
  const armL = new BoxGeometry(0.04, 0.2, 0.4).translate(-0.24, 0.58, 0)
  const armR = new BoxGeometry(0.04, 0.2, 0.4).translate(0.24, 0.58, 0)
  const leg = new BoxGeometry(0.4, 0.4, 0.05).translate(0, 0.2, 0.05)
  return mergeGeometries([seat, back, armL, armR, leg])
}

/** Tramo de truss cuadrado (4 cordones y diagonales) a lo largo del eje Y, de 0 a `length`. */
export function trussGeometry(length: number, size = 0.3) {
  const parts: BufferGeometry[] = []
  const h = size / 2
  for (const [x, z] of [[-h, -h], [h, -h], [h, h], [-h, h]]) {
    parts.push(new CylinderGeometry(0.025, 0.025, length, 6).translate(x, length / 2, z))
  }
  const step = size * 1.6
  const diag = Math.hypot(step, size)
  const tilt = Math.atan2(size, step)
  for (let y = 0; y + step <= length + 1e-6; y += step) {
    for (const face of [0, 1, 2, 3]) {
      const d = new CylinderGeometry(0.012, 0.012, diag, 4).rotateZ(tilt * (y / step % 2 ? 1 : -1))
      d.translate(0, y + step / 2, h).rotateY((face * Math.PI) / 2)
      parts.push(d)
    }
  }
  return mergeGeometries(parts)
}
