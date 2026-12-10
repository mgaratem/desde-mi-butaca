import { useEffect, useMemo } from 'react'
import { MeshReflectorMaterial } from '@react-three/drei'
import { BackSide, BoxGeometry, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, SphereGeometry } from 'three'
import { BOX_STEP_RUN, lineDeg, pistaOutline, ringAisles, ringLastRow, rowFloor, rowRadius, vomitoryDeg, vomitoryRows } from '../venues/layout.ts'
import { metersPerDeg, ovalDeg, ovalPoint, warpGeometry } from '../venues/oval.ts'
import type { BoxSector, Exit, OpenAir, Ring, Seat, Venue } from '../venues/types.ts'
import { prism, ringBlock } from './geometry.ts'
import { exitSignTexture } from './textures.ts'
import { useVenue } from './VenueContext.ts'

const glow = (hex: string, k: number) => new Color(hex).multiplyScalar(k)
const toRad = (d: number) => (d * Math.PI) / 180
const polar = (deg: number, r: number) => [r * Math.sin(toRad(deg)), -r * Math.cos(toRad(deg))] as const

const lastRow = ringLastRow
const frontOf = (ring: Ring) => rowRadius(ring, ring.firstRow) - ring.rowDepth / 2
const backOf = (venue: Venue, ring: Ring) => rowRadius(ring, lastRow(venue, ring)) + ring.rowDepth / 2
/** Piso del pasillo que da acceso a la primera fila del anillo. */
const walkwayOf = (ring: Ring) => ring.walkwayFloor ?? ring.firstRowFloor - ring.rowRise

/** Arco que ocupan los asientos de un anillo en cada lado, con margen para los extremos de las filas. */
function ringArcs(seats: Seat[], venue: Venue, ring: Ring): { fromDeg: number; toDeg: number; lastRow?: number }[] {
  const fixed = venue.ringArcs?.[ring.id]
  if (fixed) return fixed
  const L = venue.oval
  const ids = new Set(venue.sectors.filter((s) => s.kind === 'ring' && s.ring === ring.id).map((s) => s.id))
  return [-1, 1].flatMap((sign) => {
    const angles = seats
      .filter((s) => ids.has(s.sectorId) && Math.sign(s.x) === sign)
      .map((s) => (L === undefined ? (Math.atan2(s.x, -s.z) * 180) / Math.PI : ovalDeg(L, s.x, s.z)))
    // Cada lado termina en el eje (±180°): si el margen lo cruzara, los dos lados dibujarían las mismas
    // gradas en el mismo lugar
    return angles.length ? [{ fromDeg: Math.max(-180, Math.min(...angles) - 1.5), toDeg: Math.min(180, Math.max(...angles) + 1.5) }] : []
  })
}

/**
 * Mitad del ángulo (grados) alrededor del eje del público que queda dentro del muro del recinto al
 * aire libre a radio `r`; 180 si no hay muro que recorte.
 */
function wallLimit(venue: Venue, r: number) {
  const o = venue.openAir
  if (!o) return 180
  const c = (r * r + o.wallCenterZ ** 2 - o.wallRadius ** 2) / (2 * r * o.wallCenterZ)
  return c >= 1 ? 0 : c <= -1 ? 180 : (Math.acos(c) * 180) / Math.PI
}

/** Parte de un arco de `ringArcs` que queda dentro del muro a radio `r`. */
function clipArc(venue: Venue, arc: { fromDeg: number; toDeg: number }, r: number) {
  const lim = wallLimit(venue, r)
  if (lim >= 180) return arc
  const mid = arc.toDeg > 0 ? 180 : -180
  const fromDeg = Math.max(arc.fromDeg, mid - lim)
  const toDeg = Math.min(arc.toDeg, mid + lim)
  return toDeg > fromDeg ? { fromDeg, toDeg } : null
}

function domeRibs(r: number, c: number, phi: number) {
  const pts: number[] = []
  const push = (ph: number, th: number) => pts.push(r * Math.sin(ph) * Math.cos(th), c + r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th))
  for (let m = 0; m < 32; m++) {
    const th = (m / 32) * Math.PI * 2
    for (let i = 0; i < 24; i++) for (const k of [i, i + 1]) push((k / 24) * phi, th)
  }
  for (const f of [0.35, 0.65, 0.92]) {
    for (let i = 0; i < 96; i++) for (const k of [i, i + 1]) push(f * phi, (k / 96) * Math.PI * 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pts, 3))
  return g
}

/** Reticulado del techo plano: vigas paralelas en ambas direcciones. */
function roofGrid(size: number, y: number, step: number) {
  const pts: number[] = []
  for (let v = -size; v <= size; v += step) pts.push(v, y, -size, v, y, size, -size, y, v, size, y, v)
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pts, 3))
  return g
}

/**
 * Escalones de un pasillo radial: medio escalón sobre la parte trasera de cada fila. `offset` desplaza
 * el pasillo de lado, en metros, a la misma distancia en todas las filas.
 */
/** Grados que ocupa un metro de fila a distancia `r`, también en un recinto ovalado. */
const degPerMeter = (venue: Venue, r: number) => (venue.oval ? 1 / metersPerDeg(venue.oval, r) : 180 / Math.PI / r)

function aisleSteps(venue: Venue, ring: Ring, centerDeg: number, offset = 0) {
  const steps: BufferGeometry[] = []
  const last = lastRow(venue, ring)
  for (let row = ring.firstRow; row <= last; row++) {
    const r = rowRadius(ring, row)
    const aisleDeg = lineDeg(venue, ring, centerDeg, r) + offset * degPerMeter(venue, r)
    if (Math.abs(180 - Math.abs(aisleDeg)) > wallLimit(venue, r + ring.rowDepth / 2)) continue
    const half = (venue.aisleWidth / 2) * degPerMeter(venue, r)
    const y = rowFloor(ring, row)
    steps.push(ringBlock(r - ring.rowDepth / 2, r + ring.rowDepth / 2, aisleDeg - half, aisleDeg + half, y + 0.01, y))
    if (row < last) steps.push(ringBlock(r, r + ring.rowDepth / 2, aisleDeg - half, aisleDeg + half, y + ring.rowRise / 2, y))
  }
  return steps
}

/** Tramos del arco `fromDeg`–`toDeg` de una fila que quedan fuera de los pozos de vomitorio. */
function arcWithoutWells(venue: Venue, ring: Ring, row: number, r: number, fromDeg: number, toDeg: number) {
  const cuts = (venue.vomitories ?? [])
    .filter((v) => {
      if (v.ring !== ring.id) return false
      const [from, to] = vomitoryRows(venue, ring, v)
      return row >= from && row <= to
    })
    .map((v) => {
      const c = vomitoryDeg(venue, ring, v, r)
      return [c - (v.width / 2) * degPerMeter(venue, r), c + (v.width / 2) * degPerMeter(venue, r)] as const
    })
    .sort((a, b) => a[0] - b[0])
  const parts: [number, number][] = []
  let start = fromDeg
  for (const [c0, c1] of cuts) {
    if (c1 <= start || c0 >= toDeg) continue
    if (c0 > start) parts.push([start, c0])
    start = Math.max(start, c1)
  }
  if (start < toDeg) parts.push([start, toDeg])
  return parts
}

/** Escalera central del fondo: sube desde la pista hasta la salida bajo la cabina. */
function centralStair(first: Ring, to: number, height: number) {
  const steps: BufferGeometry[] = []
  const from = frontOf(first) - 0.2
  const n = Math.round(height / 0.2)
  for (let k = 0; k < n; k++) {
    const r0 = from + ((to - from) * k) / n
    const a = (0.75 / r0) * (180 / Math.PI)
    steps.push(ringBlock(r0, to, 180 - a, 180 + a, ((k + 1) * height) / n))
  }
  return steps
}

/** Caja orientada según la normal `deg`: ancho a lo largo de la cara, fondo hacia afuera. */
function faceBox(deg: number, d: number, t: number, width: number, depth: number, y0: number, y1: number) {
  const a = toRad(deg)
  return new BoxGeometry(width, y1 - y0, depth)
    .translate(0, (y0 + y1) / 2, 0)
    .rotateY(Math.PI - a)
    .translate(d * Math.sin(a) + t * Math.cos(a), 0, -d * Math.cos(a) + t * Math.sin(a))
}

/**
 * Palco recto: escalones de acceso desde la cancha, escalón bajo cada fila y pared de media altura
 * al frente y a los lados.
 */
function boxParts(b: BoxSector) {
  const base: BufferGeometry[] = []
  const steps: BufferGeometry[] = []
  const walls: BufferGeometry[] = []
  const WALL_T = 0.15
  const wallAt = b.front + b.steps * BOX_STEP_RUN
  const start = wallAt + WALL_T
  for (let k = 1; k <= b.steps; k++) {
    const d0 = b.front + (k - 1) * BOX_STEP_RUN
    base.push(faceBox(b.deg, (d0 + wallAt) / 2, 0, b.width + 2 * WALL_T, wallAt - d0, 0, (k * b.firstRowFloor) / b.steps))
  }
  for (let r = 1; r <= b.rows; r++) {
    const d0 = start + (r - 1) * b.rowDepth
    const d1 = r === b.rows ? b.back : d0 + b.rowDepth
    const floor = b.firstRowFloor + (r - 1) * b.rowRise
    steps.push(faceBox(b.deg, (d0 + d1) / 2, 0, b.width, d1 - d0, 0, floor))
    for (const side of [-1, 1]) {
      walls.push(faceBox(b.deg, (d0 + d1) / 2, side * (b.width / 2 + WALL_T / 2), WALL_T, d1 - d0, 0, floor + 1.0))
    }
  }
  walls.push(faceBox(b.deg, wallAt + WALL_T / 2, 0, b.width + 2 * WALL_T, WALL_T, 0, b.firstRowFloor + 1.0))
  if (b.ceiling) walls.push(faceBox(b.deg, (wallAt + b.back) / 2, 0, b.width + 2 * WALL_T, b.back - wallAt, b.ceiling - 0.3, b.ceiling))
  return { base, steps, walls }
}

/** Muro recto entre dos puntos, con el grosor hacia afuera del centro. */
function straightWall(from: [number, number], to: [number, number], height: number, thickness: number) {
  const [x0, z0] = from
  const [x1, z1] = to
  const len = Math.hypot(x1 - x0, z1 - z0)
  let nx = -(z1 - z0) / len
  let nz = (x1 - x0) / len
  if (nx * (x0 + x1) + nz * (z0 + z1) < 0) [nx, nz] = [-nx, -nz]
  return new BoxGeometry(len, height, thickness)
    .translate(0, height / 2, 0)
    .rotateY(-Math.atan2(z1 - z0, x1 - x0))
    .translate((x0 + x1) / 2 + (nx * thickness) / 2, 0, (z0 + z1) / 2 + (nz * thickness) / 2)
}

/** Altura del muro del recinto al aire libre a un ángulo desde el fondo, interpolada entre los puntos dados. */
function wallTopAt(o: OpenAir, deg: number) {
  const t = o.wallTop
  const d = Math.abs(deg)
  for (let k = 1; k < t.length; k++) {
    if (d <= t[k][0]) return t[k - 1][1] + ((d - t[k - 1][0]) * (t[k][1] - t[k - 1][1])) / (t[k][0] - t[k - 1][0])
  }
  return t[t.length - 1][1]
}

/**
 * Recinto al aire libre: muro del fondo de altura variable, techo anular sobre columnas y caja
 * escénica (muros, dintel sobre la boca y losa superior). Ángulos del muro y del techo medidos desde
 * el fondo, alrededor del centro del muro.
 */
function openAirParts(o: OpenAir) {
  const concrete: BufferGeometry[] = []
  const roof: BufferGeometry[] = []
  const steel: BufferGeometry[] = []
  const dark: BufferGeometry[] = []
  const at = (deg: number, r: number): [number, number] => [r * Math.sin(toRad(deg)), o.wallCenterZ + r * Math.cos(toRad(deg))]
  // Muro en tramos de 2°, con la cara interior en el radio del muro
  const STEP = 2
  for (let d = -o.wallEndDeg; d < o.wallEndDeg; d += STEP) {
    const h = wallTopAt(o, d + STEP / 2)
    const [x0, z0] = at(d, o.wallRadius)
    const [x1, z1] = at(d + STEP, o.wallRadius)
    const len = Math.hypot(x1 - x0, z1 - z0)
    const [cx, cz] = at(d + STEP / 2, o.wallRadius + 0.3)
    concrete.push(new BoxGeometry(len, h, 0.6).translate(0, h / 2, 0).rotateY(toRad(d + STEP / 2)).translate(cx, 0, cz))
  }
  // Techo anular: ringBlock usa el centro del origen; se desplaza al centro del muro
  roof.push(ringBlock(o.roof.inner, o.roof.outer, -180, 180, o.roof.top, o.roof.bottom).translate(0, 0, o.wallCenterZ))
  for (const d of o.columns.degs) {
    const [x, z] = at(d, o.columns.radius)
    // La columna entra 0,2 m en el techo para no compartir cara con él
    const top = o.roof.bottom + 0.2
    steel.push(new CylinderGeometry(o.columns.diameter / 2, o.columns.diameter / 2, top, 16).translate(x, top / 2, z))
  }
  // Caja escénica: muros de un lado y su espejo, con el grosor hacia afuera
  const h = o.stageHouse
  const sides = [h.outline, h.outline.map(([x, z]): [number, number] => [-x, z])]
  for (const line of sides) {
    for (let k = 1; k < line.length; k++) concrete.push(straightWall(line[k - 1], line[k], h.height, h.thickness))
  }
  const { z, width, height } = h.opening
  concrete.push(new BoxGeometry(width, h.height - height, h.thickness).translate(0, (height + h.height) / 2, z - h.thickness / 2))
  const full: [number, number][] = [...h.outline, ...[...h.outline].reverse().map(([x, zz]): [number, number] => [-x, zz])]
  concrete.push(prism(full, 0.6).translate(0, h.height - 0.6, 0))
  // Interior oscuro de la caja, visible por la boca: 0,1 m adentro de los muros y detrás del dintel,
  // para no compartir caras con ellos
  const back = z - h.thickness - 0.1
  const inner = full.map(([x, zz]): [number, number] => [x - 0.1 * Math.sign(x), Math.min(Math.max(zz, full[0][1] + 0.1), back)])
  dark.push(prism(inner, h.height - 0.7))
  return { concrete, roof, steel, dark }
}

function ExitDoor({ exit, sign }: { exit: Exit; sign: ReturnType<typeof exitSignTexture> }) {
  const [x, z] = polar(exit.deg, exit.radius - 0.03)
  const yaw = Math.atan2(-x, -z)
  const { width: w, height: h } = exit
  return (
    <group position={[x, exit.floorY, z]} rotation-y={yaw}>
      <mesh position-y={h / 2}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color="#020104" />
      </mesh>
      {[
        [0, h + 0.06, w + 0.24, 0.12],
        [-w / 2 - 0.06, h / 2, 0.12, h],
        [w / 2 + 0.06, h / 2, 0.12, h],
      ].map(([fx, fy, fw, fh], i) => (
        <mesh key={i} position={[fx, fy, 0.02]}>
          <boxGeometry args={[fw, fh, 0.06]} />
          <meshStandardMaterial color="#8d8794" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, h + 0.38, 0.05]}>
        <planeGeometry args={[0.75, 0.28]} />
        <meshBasicMaterial map={sign} color={new Color(2.2, 2.2, 2.2)} toneMapped={false} />
      </mesh>
    </group>
  )
}

export function Building({ day = false }: { day?: boolean }) {
  const { venue, seats } = useVenue()
  const WALL_R = venue.wallRadius
  const WALL_H = venue.wallHeight
  // Muro poligonal: el radio del cilindro es el de las esquinas, así las caras quedan a WALL_R
  const sides = venue.wallSides || (venue.oval ? 192 : 96)
  const cornerR = venue.wallSides ? WALL_R / Math.cos(Math.PI / sides) : WALL_R
  const thetaStart = venue.wallSides ? Math.PI / sides : 0

  const parts = useMemo(() => {
    const tiers: BufferGeometry[] = []
    const walls: BufferGeometry[] = []
    const strips: BufferGeometry[] = []
    const wood: BufferGeometry[] = []
    const mesh: BufferGeometry[] = []
    const rings = [...venue.rings].sort((a, b) => a.firstRowRadius - b.firstRowRadius)

    rings.forEach((ring, i) => {
      const last = lastRow(venue, ring)
      const next = rings[i + 1]
      for (const arc of ringArcs(seats, venue, ring)) {
        for (let row = ring.firstRow; row <= (arc.lastRow ?? last); row++) {
          const r = rowRadius(ring, row)
          const rowArc = clipArc(venue, arc, r + ring.rowDepth / 2)
          if (!rowArc) continue
          for (const [a0, a1] of arcWithoutWells(venue, ring, row, r, rowArc.fromDeg, rowArc.toDeg)) {
            tiers.push(ringBlock(r - ring.rowDepth / 2, r + ring.rowDepth / 2, a0, a1, rowFloor(ring, row), ring.overhang?.soffit))
          }
        }
        const front = frontOf(ring)
        const frontArc = clipArc(venue, arc, front)
        if (!frontArc) continue
        if (i === 0) {
          // Baranda frontal con franja de luz
          const top = ring.firstRowFloor + 0.55
          walls.push(ringBlock(front - 0.18, front, frontArc.fromDeg, frontArc.toDeg, top))
          strips.push(ringBlock(front - 0.2, front - 0.18, frontArc.fromDeg, frontArc.toDeg, top - 0.08, top - 0.32))
        } else if (ring.overhang) {
          // Losa en voladizo sobre el anillo anterior, con baranda y franja de luz en el borde
          const { edge, soffit } = ring.overhang
          const floor = walkwayOf(ring)
          tiers.push(ringBlock(edge, front, frontArc.fromDeg, frontArc.toDeg, floor, soffit))
          walls.push(ringBlock(edge, edge + 0.12, frontArc.fromDeg, frontArc.toDeg, floor + 1.0, floor))
          strips.push(ringBlock(edge - 0.02, edge, frontArc.fromDeg, frontArc.toDeg, soffit + 0.2, soffit + 0.05))
        } else {
          // Pasillo de acceso desde el anillo anterior y borde iluminado
          // Empieza detrás del muro de la última fila del anillo anterior
          tiers.push(ringBlock(backOf(venue, rings[i - 1]) + 0.2, front, frontArc.fromDeg, frontArc.toDeg, walkwayOf(ring)))
          strips.push(ringBlock(front - 0.02, front, frontArc.fromDeg, frontArc.toDeg, ring.firstRowFloor - 0.05, ring.firstRowFloor - 0.1))
        }
        const back = backOf(venue, ring)
        const backArc = clipArc(venue, arc, back + 0.2)
        if (next?.overhang && backArc) {
          // Muro detrás de la última fila, hasta la losa del anillo siguiente
          walls.push(ringBlock(back, back + 0.2, backArc.fromDeg, backArc.toDeg, next.overhang.soffit))
        } else if (next?.frontBarrier === 'none') {
          // Gradas continuas hasta el anillo siguiente
        } else if (next?.frontBarrier === 'mesh' && backArc) {
          // Muro hasta el pasillo del anillo siguiente y, encima, malla metálica con pasamanos de madera
          const top = walkwayOf(next) + 0.95
          walls.push(ringBlock(back, back + 0.2, backArc.fromDeg, backArc.toDeg, walkwayOf(next)))
          mesh.push(ringBlock(back + 0.08, back + 0.12, backArc.fromDeg, backArc.toDeg, top, walkwayOf(next)))
          wood.push(ringBlock(back - 0.03, back + 0.23, backArc.fromDeg, backArc.toDeg, top + 0.07, top))
        } else if (next && backArc) {
          // Muro claro con pasamanos de madera detrás de la última fila
          const top = walkwayOf(next) + 0.95
          walls.push(ringBlock(back, back + 0.2, backArc.fromDeg, backArc.toDeg, top))
          wood.push(ringBlock(back - 0.03, back + 0.23, backArc.fromDeg, backArc.toDeg, top + 0.07, top))
        } else if (venue.openAir || arc.lastRow !== undefined) {
          // La última fila llega al muro del fondo o al edificio que la corta
        } else {
          // Pasillo superior hasta el muro perimetral
          tiers.push(ringBlock(back, cornerR, arc.fromDeg, arc.toDeg, rowFloor(ring, last) + ring.rowRise))
        }
      }
    })
    // Vomitorios: pozo con muros de madera al ras de la grada, baranda metálica, boca oscura del túnel y un pasillo a cada lado
    const hollow: BufferGeometry[] = []
    const edges: BufferGeometry[] = []
    const rails: BufferGeometry[] = []
    const vomSigns: { deg: number; radius: number; y: number }[] = []
    for (const v of venue.vomitories ?? []) {
      const ring = venue.rings.find((r) => r.id === v.ring)!
      const [from, to] = vomitoryRows(venue, ring, v)
      const rF = rowRadius(ring, from) - ring.rowDepth / 2
      const rB = rowRadius(ring, to) + ring.rowDepth / 2
      const floor = v.at === 'front' ? walkwayOf(ring) : rowFloor(ring, from)
      const t = 0.1 * degPerMeter(venue, rF)
      const p = 0.03 * degPerMeter(venue, rF)
      const cF = vomitoryDeg(venue, ring, v, rF)
      const half = (v.width / 2) * degPerMeter(venue, rF)
      for (let row = from; row <= to; row++) {
        const r = rowRadius(ring, row)
        const c = vomitoryDeg(venue, ring, v, r)
        const k = degPerMeter(venue, r)
        // Piso del pozo bajo esta fila
        hollow.push(ringBlock(r - ring.rowDepth / 2, r + ring.rowDepth / 2, c - (v.width / 2) * k, c + (v.width / 2) * k, floor + 0.02, floor - 0.3))
        for (const side of [-1, 1]) {
          const y = rowFloor(ring, row)
          const e = c + side * (v.width / 2 + 0.1) * k
          // Muro lateral al ras de la grada (apenas por encima, para no compartir plano con ella) y
          // baranda metálica de 1 m encima
          edges.push(ringBlock(r - ring.rowDepth / 2, r + ring.rowDepth / 2, e - 0.1 * k, e + 0.1 * k, y + 0.02, floor))
          rails.push(ringBlock(r - ring.rowDepth / 2, r + ring.rowDepth / 2, e - 0.03 * k, e + 0.03 * k, y + 1.0, y + 0.95))
          rails.push(ringBlock(r - 0.03, r + 0.03, e - 0.03 * k, e + 0.03 * k, y + 0.95, y + 0.02))
        }
      }
      // Boca del túnel al fondo del pozo
      const cB = vomitoryDeg(venue, ring, v, rB)
      const halfB = (v.width / 2) * degPerMeter(venue, rB)
      hollow.push(ringBlock(rB - 0.05, rB + 0.02, cB - halfB, cB + halfB, rowFloor(ring, to) + ring.rowRise - 0.02, floor))
      if (v.at === 'back') {
        // Baranda hacia el escenario, sobre el borde del pozo
        rails.push(ringBlock(rF - 0.03, rF + 0.03, cF - half - t, cF + half + t, floor + 1.0, floor + 0.95))
        for (const a of [cF - half, cF, cF + half]) rails.push(ringBlock(rF - 0.03, rF + 0.03, a - p, a + p, floor + 1.0, floor))
      }
      vomSigns.push({ deg: cB, radius: rB - 0.08, y: Math.min(rowFloor(ring, to) + ring.rowRise, floor + 2.6) - 0.25 })
      if (v.aisles !== false) for (const side of [-1, 1]) wood.push(...aisleSteps(venue, ring, v.deg, side * (v.width / 2 + venue.aisleWidth / 2)))
    }
    for (const { ring, aisles } of ringAisles(venue)) {
      const wells = (venue.vomitories ?? []).filter((v) => v.ring === ring).map((v) => v.deg)
      for (const a of aisles) {
        if (wells.some((d) => Math.abs(d - a) < 2)) continue
        wood.push(...aisleSteps(venue, venue.rings.find((r) => r.id === ring)!, a))
      }
    }
    const palco: BufferGeometry[] = []
    const dark: BufferGeometry[] = []
    const concrete: BufferGeometry[] = []
    for (const sector of venue.sectors) {
      if (sector.kind !== 'box') continue
      const { base, steps, walls: w } = boxParts(sector)
      dark.push(...base)
      tiers.push(...steps)
      palco.push(...w)
    }
    for (const w of venue.floorWalls ?? []) palco.push(straightWall(w.from, w.to, w.height, w.thickness))
    for (const st of venue.stairs ?? []) {
      const half = (st.width / 2 / st.radius) * (180 / Math.PI)
      for (let k = 1; k <= st.steps; k++) {
        const r0 = st.radius - (st.steps - k + 1) * st.run
        concrete.push(ringBlock(r0, st.radius, st.deg - half, st.deg + half, k * st.rise))
      }
    }
    if (venue.controlBooth) wood.push(...centralStair(rings[0], venue.controlBooth.frontRadius, walkwayOf(rings[1] ?? rings[0])))

    let roof:
      | { kind: 'dome'; ribs: BufferGeometry; r: number; c: number; phi: number }
      | { kind: 'flat'; grid: BufferGeometry; y: number }
      | { kind: 'open' }
    if (venue.roof.kind === 'dome') {
      const top = venue.roof.top
      // Esfera que pasa por el borde superior del muro y por la cima de la cúpula
      const c = (top ** 2 - WALL_R ** 2 - WALL_H ** 2) / (2 * (top - WALL_H))
      const r = top - c
      const phi = Math.acos((WALL_H - c) / r)
      roof = { kind: 'dome', ribs: domeRibs(r, c, phi), r, c, phi }
    } else if (venue.roof.kind === 'flat') {
      roof = { kind: 'flat', grid: roofGrid(cornerR, venue.roof.height - 0.05, 3), y: venue.roof.height }
    } else {
      roof = { kind: 'open' }
    }
    const open = venue.openAir ? openAirParts(venue.openAir) : null

    // Piso, muro perimetral y cúpula. El piso se dibuja en el plano XY, que el material reflectante
    // espera, y la malla lo gira al plano horizontal.
    const shell = {
      floor: new CircleGeometry(cornerR, sides, thetaStart).rotateX(-Math.PI / 2),
      wall: new CylinderGeometry(cornerR, cornerR, WALL_H, sides, 1, true, thetaStart),
      band: new CylinderGeometry(cornerR - 1.2, cornerR - 1.2, 1.4, sides, 1, true, thetaStart),
      glass: new CylinderGeometry(cornerR - 1.3, cornerR - 1.3, 0.8, sides, 1, true, thetaStart),
      dome: roof.kind === 'dome' ? new SphereGeometry(roof.r, 96, 32, 0, Math.PI * 2, 0, roof.phi) : null,
    }
    const L = venue.oval
    if (L !== undefined) {
      for (const list of [tiers, walls, strips, wood, mesh, palco, dark, concrete, hollow, edges, rails]) for (const g of list) warpGeometry(g, L)
      for (const g of Object.values(shell)) if (g) warpGeometry(g, L)
      if (roof.kind === 'dome') warpGeometry(roof.ribs, L)
    }
    shell.floor.rotateX(Math.PI / 2)
    return { tiers, walls, strips, wood, mesh, palco, dark, concrete, hollow, edges, rails, vomSigns, pista: prism(pistaOutline(venue), 0.03), roof, open, shell }
  }, [venue, seats, WALL_R, WALL_H, cornerR, sides, thetaStart])

  // Libera las geometrías anteriores al recalcularlas o al desmontar la escena
  useEffect(
    () => () => {
      for (const v of Object.values(parts)) {
        if (Array.isArray(v)) for (const g of v) if (g instanceof BufferGeometry) g.dispose()
      }
      parts.pista.dispose()
      for (const g of Object.values(parts.shell)) g?.dispose()
      if (parts.roof.kind === 'dome') parts.roof.ribs.dispose()
      else if (parts.roof.kind === 'flat') parts.roof.grid.dispose()
      if (parts.open) for (const list of Object.values(parts.open)) for (const g of list) g.dispose()
    },
    [parts],
  )

  const sign = useMemo(() => exitSignTexture(), [])
  useEffect(() => () => sign.dispose(), [sign])
  const booth = venue.controlBooth
  const balconyLights = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2
    const r = WALL_R - 1.35
    if (!venue.oval) return { key: a, x: r * Math.cos(a), z: r * Math.sin(a) }
    const p = ovalPoint(venue.oval, (Math.atan2(Math.cos(a), -Math.sin(a)) * 180) / Math.PI, r)
    return { key: a, x: p.x, z: p.z }
  })
  const { roof } = parts
  const canopy = venue.canopy
  const canopyColumns = canopy ? Array.from({ length: 11 }, (_, i) => -canopy.zHalf + 1 + (i * (2 * canopy.zHalf - 2)) / 10) : []

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} geometry={parts.shell.floor}>
        <MeshReflectorMaterial
          resolution={1024}
          blur={[300, 80]}
          mixBlur={1}
          mixStrength={6}
          roughness={0.85}
          depthScale={0.6}
          color={day ? '#3b3742' : '#0d0a14'}
          metalness={day ? 0.1 : 0.4}
          mirror={0}
        />
      </mesh>
      <mesh geometry={parts.pista}>
        <meshStandardMaterial color={day ? '#55505c' : '#2a1e34'} roughness={0.6} metalness={0.2} />
      </mesh>
      {parts.tiers.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color={venue.colors.tier} roughness={0.9} />
        </mesh>
      ))}
      {parts.walls.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#6f6878" roughness={0.8} />
        </mesh>
      ))}
      {parts.mesh.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#b9b6bf" roughness={0.5} metalness={0.5} transparent opacity={0.35} depthWrite={false} side={DoubleSide} />
        </mesh>
      ))}
      {parts.wood.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#6b4a30" roughness={0.7} />
        </mesh>
      ))}
      {parts.dark.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#141118" roughness={0.6} />
        </mesh>
      ))}
      {parts.concrete.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#5d5862" roughness={0.9} />
        </mesh>
      ))}
      {parts.palco.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color={venue.colors.palco ?? '#7a3424'} roughness={0.75} />
        </mesh>
      ))}
      {parts.strips.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshBasicMaterial color={glow('#ff5fa8', 2.2)} toneMapped={false} />
        </mesh>
      ))}

      {/* Muro perimetral, franja superior y baranda del balcón técnico */}
      {!venue.openAir && (
        <>
      <mesh position-y={WALL_H / 2} geometry={parts.shell.wall}>
        <meshStandardMaterial color={venue.colors.wall} roughness={0.95} side={BackSide} />
      </mesh>
      {venue.roof.kind !== 'open' && (
        <>
      <mesh position-y={WALL_H - 1.5} geometry={parts.shell.band}>
        <meshStandardMaterial color={venue.colors.band} roughness={0.9} side={BackSide} />
      </mesh>
      <mesh position-y={WALL_H - 0.4} geometry={parts.shell.glass}>
        <meshStandardMaterial color="#141019" metalness={0.6} roughness={0.5} transparent opacity={0.7} side={BackSide} />
      </mesh>
      {balconyLights.map(({ key, x, z }) => (
        <mesh key={key} position={[x, WALL_H - 0.2, z]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshBasicMaterial color={glow('#7fb8ff', 4)} toneMapped={false} />
        </mesh>
      ))}
        </>
      )}
        </>
      )}
      {canopy && (
        <>
          {/* Marquesina: losa recta sobre la tribuna, con columnas en el borde exterior */}
          <mesh position={[(canopy.x0 + canopy.x1) / 2, (canopy.bottom + canopy.top) / 2, 0]}>
            <boxGeometry args={[canopy.x1 - canopy.x0, canopy.top - canopy.bottom, 2 * canopy.zHalf]} />
            <meshStandardMaterial color={venue.colors.wall} roughness={0.9} />
          </mesh>
          {canopyColumns.map((z) => (
            <mesh key={z} position={[canopy.x1 - 0.6, canopy.bottom / 2, z]}>
              <boxGeometry args={[0.8, canopy.bottom, 0.8]} />
              <meshStandardMaterial color={venue.colors.wall} roughness={0.9} />
            </mesh>
          ))}
        </>
      )}
      {venue.standRoofs?.map((r, i) => {
        // Losa inclinada: sube hacia la cancha desde `backBottom` hasta `frontBottom`
        const depth = r.outer - r.inner
        const length = r.zTo - r.zFrom
        const tilt = Math.atan2(r.frontBottom - r.backBottom, depth)
        const masts = Math.max(2, Math.round(length / 8) + 1)
        return (
          <group key={`roof${i}`}>
            <mesh
              position={[(r.side * (r.inner + r.outer)) / 2, (r.frontBottom + r.backBottom) / 2 + 0.15, (r.zFrom + r.zTo) / 2]}
              rotation-z={r.side * tilt}
            >
              <boxGeometry args={[Math.hypot(depth, r.frontBottom - r.backBottom), 0.3, length]} />
              <meshStandardMaterial color="#e4e1e6" roughness={0.8} />
            </mesh>
            {Array.from({ length: masts }, (_, k) => (
              <mesh key={k} position={[r.side * (r.outer - 0.3), (r.backBottom + 0.2) / 2, r.zFrom + 0.3 + (k * (length - 0.6)) / (masts - 1)]}>
                <cylinderGeometry args={[0.25, 0.25, r.backBottom + 0.2, 12]} />
                <meshStandardMaterial color="#b9b6bf" roughness={0.4} metalness={0.5} />
              </mesh>
            ))}
          </group>
        )
      })}
      {venue.glassBoxes?.map((b, i) => (
        <group key={`glass${i}`} position={[(b.side * (b.inner + b.outer)) / 2, 0, (b.zFrom + b.zTo) / 2]}>
          {/* Hormigón bajo y sobre el palco, y el ventanal 0,1 m hacia adentro de la fachada */}
          <mesh position-y={b.bottom / 2}>
            <boxGeometry args={[b.outer - b.inner, b.bottom, b.zTo - b.zFrom]} />
            <meshStandardMaterial color={venue.colors.wall} roughness={0.95} />
          </mesh>
          <mesh position-y={(b.top + b.buildingTop) / 2}>
            <boxGeometry args={[b.outer - b.inner, b.buildingTop - b.top, b.zTo - b.zFrom]} />
            <meshStandardMaterial color={venue.colors.wall} roughness={0.95} />
          </mesh>
          <mesh position-y={(b.bottom + b.top) / 2}>
            <boxGeometry args={[b.outer - b.inner - 0.2, b.top - b.bottom, b.zTo - b.zFrom - 0.2]} />
            <meshStandardMaterial color={day ? '#6f8fa8' : '#1c2a3a'} metalness={0.7} roughness={0.15} transparent opacity={0.85} />
          </mesh>
        </group>
      ))}
      {venue.foh && (
        <group position={[venue.foh.x, 0, venue.foh.zFrom + venue.foh.depth / 2]}>
          {/* Carpa de la mesa de sonido: cerrada con tela negra y techo blanco a dos aguas */}
          <mesh position-y={(venue.foh.height - 1.2) / 2}>
            <boxGeometry args={[venue.foh.width, venue.foh.height - 1.2, venue.foh.depth]} />
            <meshStandardMaterial color="#141218" roughness={1} />
          </mesh>
          {/* Prisma triangular: base a la altura de la tela y cumbrera a `height` */}
          <group position-y={venue.foh.height - 1.2 + 0.4} scale={[(venue.foh.width / 2 + 0.2) / 0.866, 0.8, 1]}>
            <mesh rotation-x={-Math.PI / 2}>
              <cylinderGeometry args={[1, 1, venue.foh.depth + 0.4, 3, 1]} />
              <meshStandardMaterial color="#efedf1" roughness={0.8} />
            </mesh>
          </group>
        </group>
      )}
      {venue.towers?.map((t, i) => {
        const levels = Math.floor(t.height / 2)
        return (
          <group key={`tower${i}`} position={[t.x, 0, t.z]}>
            {/* Andamio: cuatro pies, travesaños cada 2 m y caseta cerrada arriba */}
            {[-1, 1].flatMap((sx) =>
              [-1, 1].map((sz) => (
                <mesh key={`${sx}${sz}`} position={[sx * 1.45, (t.height - 2) / 2, sz * 1.45]}>
                  <boxGeometry args={[0.1, t.height - 2, 0.1]} />
                  <meshStandardMaterial color="#9a97a0" roughness={0.5} metalness={0.5} />
                </mesh>
              )),
            )}
            {Array.from({ length: levels }, (_, k) => (
              <group key={k} position-y={(k + 1) * 2 - 0.05}>
                {[-1, 1].map((s) => (
                  <mesh key={`x${s}`} position-z={s * 1.45}>
                    <boxGeometry args={[3, 0.08, 0.08]} />
                    <meshStandardMaterial color="#9a97a0" roughness={0.5} metalness={0.5} />
                  </mesh>
                ))}
                {[-1, 1].map((s) => (
                  <mesh key={`z${s}`} position-x={s * 1.45}>
                    <boxGeometry args={[0.08, 0.08, 3]} />
                    <meshStandardMaterial color="#9a97a0" roughness={0.5} metalness={0.5} />
                  </mesh>
                ))}
              </group>
            ))}
            <mesh position-y={t.height - 1}>
              <boxGeometry args={[3.1, 2, 3.1]} />
              <meshStandardMaterial color="#141218" roughness={1} />
            </mesh>
            {/* Valla de 1,1 m alrededor del área */}
            {[
              [0, t.depth / 2, t.width, 0.06],
              [0, -t.depth / 2, t.width, 0.06],
              [t.width / 2, 0, 0.06, t.depth],
              [-t.width / 2, 0, 0.06, t.depth],
            ].map(([fx, fz, w, d], k) => (
              <mesh key={`v${k}`} position={[fx, 0.55, fz]}>
                <boxGeometry args={[w, 1.1, d]} />
                <meshStandardMaterial color="#8d8794" roughness={0.6} />
              </mesh>
            ))}
          </group>
        )
      })}
      {parts.open && (
        <>
          {parts.open.concrete.map((g, i) => (
            <mesh key={i} geometry={g}>
              <meshStandardMaterial color={venue.colors.wall} roughness={0.95} />
            </mesh>
          ))}
          {parts.open.roof.map((g, i) => (
            <mesh key={i} geometry={g}>
              <meshStandardMaterial color="#d9d6dc" roughness={0.8} />
            </mesh>
          ))}
          {parts.open.steel.map((g, i) => (
            <mesh key={i} geometry={g}>
              <meshStandardMaterial color="#b9b6bf" roughness={0.4} metalness={0.5} />
            </mesh>
          ))}
          {parts.open.dark.map((g, i) => (
            <mesh key={i} geometry={g}>
              <meshStandardMaterial color="#0c0a10" roughness={1} side={BackSide} />
            </mesh>
          ))}
        </>
      )}

      {/* Cabina de control sobre la salida de emergencia del fondo */}
      {booth && (
        <group rotation-y={Math.PI - toRad(booth.deg)}>
          <mesh position={[0, booth.height / 2, booth.frontRadius + (WALL_R - booth.frontRadius) / 2]}>
            <boxGeometry args={[booth.width, booth.height, WALL_R - booth.frontRadius]} />
            <meshStandardMaterial color="#3a2c26" roughness={0.8} />
          </mesh>
          <mesh position={[0, booth.height - 1.1, booth.frontRadius - 0.01]} rotation-y={Math.PI}>
            <planeGeometry args={[booth.width * 0.7, 0.7]} />
            <meshBasicMaterial color={glow('#ffcf8a', 1.4)} toneMapped={false} />
          </mesh>
        </group>
      )}
      {parts.hollow.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshBasicMaterial color="#030205" />
        </mesh>
      ))}
      {parts.edges.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#4a2a1c" roughness={0.7} />
        </mesh>
      ))}
      {parts.rails.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#141118" roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
      {parts.vomSigns.map(({ deg, radius, y }) => {
        const [x, z] = polar(deg, radius)
        return (
          <mesh key={deg + radius} position={[x, y, z]} rotation-y={Math.atan2(-x, -z)}>
            <planeGeometry args={[0.75, 0.28]} />
            <meshBasicMaterial map={sign} color={new Color(2.2, 2.2, 2.2)} toneMapped={false} />
          </mesh>
        )
      })}
      {venue.exits.map((e) => (
        <ExitDoor key={e.id} exit={e} sign={sign} />
      ))}

      {roof.kind === 'dome' ? (
        <>
          <mesh position-y={roof.c} geometry={parts.shell.dome!}>
            <meshStandardMaterial color={day ? '#d9d7df' : '#0e0a16'} roughness={1} side={BackSide} />
          </mesh>
          <lineSegments geometry={roof.ribs}>
            <lineBasicMaterial color="#3b2d58" transparent opacity={0.6} />
          </lineSegments>
        </>
      ) : roof.kind === 'flat' ? (
        <>
          {/* Techo plano oscuro con reticulado de vigas; el muro sube hasta el techo */}
          <mesh position-y={roof.y} rotation-x={Math.PI / 2}>
            <circleGeometry args={[cornerR, sides, thetaStart]} />
            <meshStandardMaterial color={day ? '#4a4652' : '#0b0810'} roughness={1} />
          </mesh>
          <mesh position-y={(WALL_H + roof.y) / 2}>
            <cylinderGeometry args={[cornerR, cornerR, roof.y - WALL_H, sides, 1, true, thetaStart]} />
            <meshStandardMaterial color="#120c18" roughness={1} side={BackSide} />
          </mesh>
          <lineSegments geometry={roof.grid}>
            <lineBasicMaterial color="#3b2d58" transparent opacity={0.25} />
          </lineSegments>
        </>
      ) : null}
    </group>
  )
}
