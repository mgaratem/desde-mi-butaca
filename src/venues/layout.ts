import { metersPerDeg, normalDeg, ovalPoint } from './oval.ts'
import type { FloorSector, Ring, RingSector, Seat, Sector, Venue, Vomitory } from './types.ts'

/** Fondo de cada escalón frente a un palco recto. */
export const BOX_STEP_RUN = 0.45

const rad = (deg: number) => (deg * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI

export const rowRadius = (ring: Ring, row: number) => ring.firstRowRadius + (row - ring.firstRow) * ring.rowDepth
export const rowFloor = (ring: Ring, row: number) => ring.firstRowFloor + (row - ring.firstRow) * ring.rowRise

/** Zona de color del sector: su nombre, o el nombre sin el sufijo de lado ("Super VIP A" → "Super VIP"). */
const zoneOf = (venue: Venue, s: Sector) => (s.label in venue.zones ? s.label : s.label.replace(/ [AB]$/, ''))

/** Ángulo (rad) que ocupa un metro de fila a distancia `r` del centro, o del eje en un recinto ovalado. */
const perMeter = (venue: Venue, r: number) => (venue.oval ? rad(1 / metersPerDeg(venue.oval, r)) : 1 / r)

/** Posición y orientación de un punto de fila a distancia `r` y ángulo `a` (rad). */
function ringPoint(venue: Venue, a: number, r: number) {
  const p = venue.oval ? ovalPoint(venue.oval, deg(a), r) : null
  const n = p ? rad(p.normal) : a
  return { x: p ? p.x : r * Math.sin(a), z: p ? p.z : -r * Math.cos(a), yaw: Math.atan2(Math.sin(n), -Math.cos(n)) }
}

/** Nombre de la fila en la ticketera, si no es su número. */
const rowLabelOf = (venue: Venue, row: number, label?: string) => label ?? venue.rowLetters?.[row - 1]

/** Última fila de un anillo. */
export const ringLastRow = (venue: Venue, ring: Ring) =>
  Math.max(...venue.sectors.flatMap((s) => (s.kind === 'ring' && s.ring === ring.id ? s.rows.map((r) => r.row) : [])))

/** Primera y última fila que ocupa el pozo de un vomitorio. */
export function vomitoryRows(venue: Venue, ring: Ring, v: Vomitory): [number, number] {
  if (v.at === 'front') return [ring.firstRow, ring.firstRow + v.rows - 1]
  const last = ringLastRow(venue, ring)
  return [last - v.rows + 1, last]
}

/**
 * Ángulo a distancia `r` de una línea perpendicular a las filas (pasillo o vomitorio) que en la
 * primera fila del anillo está en `deg`. En un anillo circular es el mismo ángulo.
 */
export function lineDeg(venue: Venue, ring: Ring, deg: number, r: number) {
  return venue.oval ? normalDeg(venue.oval, deg, ring.firstRowRadius, r) : deg
}

export const vomitoryDeg = (venue: Venue, ring: Ring, v: Vomitory, r: number) => lineDeg(venue, ring, v.deg, r)

/** true si la butaca cae en un pasillo con escalera de `venue.aisles`. */
function inAisle(venue: Venue, ring: Ring, a: number, radius: number) {
  return (venue.aisles?.[ring.id] ?? []).some((deg) => {
    const c = rad(lineDeg(venue, ring, deg, radius))
    const off = Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))) / perMeter(venue, radius)
    return off < venue.aisleWidth / 2 + venue.seatPitch / 2
  })
}

/** true si la butaca cae en el pozo de un vomitorio o en los pasillos que lo flanquean. */
function inVomitory(venue: Venue, ring: Ring, row: number, a: number, radius: number) {
  return (venue.vomitories ?? []).some((v) => {
    if (v.ring !== ring.id) return false
    const c = rad(vomitoryDeg(venue, ring, v, radius))
    const off = Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))) / perMeter(venue, radius)
    const [from, to] = vomitoryRows(venue, ring, v)
    const reach = row >= from && row <= to ? 0 : v.width / 2
    const aisle = v.aisles === false ? 0 : venue.aisleWidth
    if (v.aisles === false && !(row >= from && row <= to)) return false
    return off >= reach - venue.seatPitch / 2 && off < v.width / 2 + aisle + venue.seatPitch / 2
  })
}

/** Contorno de la pista en (x, z). */
export function pistaOutline(venue: Venue): [number, number][] {
  const p = venue.pista
  if (p.outline) return p.outline
  const d: [number, number][] = [[-p.radius, p.frontZ], [p.radius, p.frontZ]]
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI
    d.push([p.radius * Math.cos(a), p.radius * Math.sin(a)])
  }
  return d
}

function inside([x, z]: [number, number], poly: [number, number][]) {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i]
    const [xj, zj] = poly[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit
  }
  return hit
}

/** Distancia de un punto al borde de un polígono. */
function edgeDistance([x, z]: [number, number], poly: [number, number][]) {
  let best = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j]
    const [bx, bz] = poly[i]
    const dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - (ax + t * dx), z - (az + t * dz)))
  }
  return best
}

/** true si (x, z) queda sobre el escenario o su pasarela, o a menos de `margin` de ellos. */
export function onStage(venue: Venue, x: number, z: number, margin = 0) {
  const s = venue.stage
  if (s.center) {
    const c = s.center
    const z0 = (s.frontZ + s.backZ) / 2
    if (Math.hypot(x, z - z0) < c.radius + margin) return true
    // Pasarela en el cuadrante del punto: coordenadas a lo largo (u) y a través (v) de su eje
    const [tx, tz] = c.arm.tip
    const len = Math.hypot(tx, tz)
    const px = Math.abs(x), pz = Math.abs(z - z0)
    const u = (px * tx + pz * tz) / len, v = Math.abs(px * tz - pz * tx) / len
    if (u >= 0 && u <= len + margin && v < c.arm.width / 2 + margin) return true
    const k = c.arm.cross
    return Math.abs(u - k.at) < k.length / 2 + margin && v < k.width / 2 + margin
  }
  const half = Math.max(s.frontWidth, s.backWidth) / 2
  if (z <= s.frontZ + margin && z >= s.backZ - margin && Math.abs(x) < half + margin) return true
  const r = s.runway
  if (!r) return false
  if (z >= s.frontZ && z <= s.frontZ + r.length + margin && Math.abs(x) < r.width / 2 + margin) return true
  const p = r.platform
  return !!p && Math.abs(z - (s.frontZ + p.at)) < p.depth / 2 + margin && Math.abs(x) < p.width / 2 + margin
}

/**
 * true si una persona puede estar en (x, z) dentro de la zona de pie: dentro de la pista, a `margin`
 * de su borde y entre las vallas de la zona.
 */
export function walkable(venue: Venue, sector: FloorSector, x: number, z: number, margin = 0.3) {
  const outline = pistaOutline(venue)
  if ((sector.zFrom !== undefined && z < sector.zFrom + margin) || (sector.zTo !== undefined && z > sector.zTo - margin)) return false
  if ((sector.xFrom !== undefined && x < sector.xFrom + margin) || (sector.xTo !== undefined && x > sector.xTo - margin)) return false
  const f = venue.foh
  if (f && Math.abs(x - f.x) < f.width / 2 + margin && z > f.zFrom - margin && z < f.zFrom + f.depth + margin) return false
  if (venue.towers?.some((t) => Math.abs(x - t.x) < t.width / 2 + margin && Math.abs(z - t.z) < t.depth / 2 + margin)) return false
  return inside([x, z], outline) && edgeDistance([x, z], outline) >= margin && !onStage(venue, x, z, margin + 0.7)
}

interface SideLayout {
  ring: Ring
  sectors: RingSector[]
  /** Límites angulares (rad) de cada sector: los pasillos quedan entre ellos, en líneas radiales. */
  bounds: [number, number][]
  /** Ángulos (grados) de los pasillos entre sectores. */
  aisles: number[]
}

// Sectores de anillo agrupados por anillo y lado. Cada sector ocupa el ángulo que necesita su fila
// más exigente; los pasillos van entre sectores en líneas radiales, con su ancho medido en la
// primera fila, y el conjunto se centra en el arco que el mapa asigna a ese lado. En cada fila
// los asientos se centran dentro del ángulo de su sector.
function ringSides(venue: Venue): SideLayout[] {
  const groups = new Map<string, RingSector[]>()
  for (const s of venue.sectors) {
    if (s.kind !== 'ring') continue
    const key = `${s.ring}:${Math.sign(s.fromDeg + s.toDeg)}`
    groups.set(key, [...(groups.get(key) ?? []), s])
  }
  return [...groups.values()].map((sectors) => {
    sectors.sort((a, b) => a.fromDeg - b.fromDeg)
    const ring = venue.rings.find((r) => r.id === sectors[0].ring)!
    const need = sectors.map((s) =>
      Math.max(...s.rows.map((r) => (r.numbers?.length ?? r.seats) * venue.seatPitch * perMeter(venue, rowRadius(ring, r.row)))),
    )
    if (venue.ringLayout === 'mapped') {
      // Cada sector centrado en su ángulo del mapa; el pasillo queda al medio del espacio entre sectores
      const bounds = sectors.map((s, k): [number, number] => {
        const mid = rad((s.fromDeg + s.toDeg) / 2)
        return [mid - need[k] / 2, mid + need[k] / 2]
      })
      const aisles = bounds.slice(1).map(([from], k) => deg((bounds[k][1] + from) / 2))
      return { ring, sectors, bounds, aisles }
    }
    const sideMid = rad((sectors[0].fromDeg + sectors[sectors.length - 1].toDeg) / 2)
    const aisleAngle = venue.aisleWidth * perMeter(venue, rowRadius(ring, ring.firstRow))
    let cursor = sideMid - (need.reduce((a, b) => a + b, 0) + (sectors.length - 1) * aisleAngle) / 2
    const bounds: [number, number][] = []
    const aisles: number[] = []
    sectors.forEach((_, k) => {
      bounds.push([cursor, cursor + need[k]])
      cursor += need[k]
      if (k < sectors.length - 1) {
        aisles.push(deg(cursor + aisleAngle / 2))
        cursor += aisleAngle
      }
    })
    return { ring, sectors, bounds, aisles }
  })
}

/** Ángulos de los pasillos con escalera de cada anillo, para dibujar las escaleras. */
export function ringAisles(venue: Venue) {
  if (venue.aisles) return Object.entries(venue.aisles).map(([ring, aisles]) => ({ ring, aisles }))
  return ringSides(venue).map(({ ring, aisles }) => ({ ring: ring.id, aisles }))
}

// La numeración de cada fila va de izquierda a derecha según el público mirando al escenario,
// igual que el orden del selector de la ticketera. En los anillos, la izquierda del público
// corresponde al ángulo mayor.
export function layoutSeats(venue: Venue): Seat[] {
  const seats: Seat[] = []
  const pitch = venue.seatPitch

  for (const { ring, sectors, bounds } of ringSides(venue)) {
    sectors.forEach((s, k) => {
      const center = (bounds[k][0] + bounds[k][1]) / 2
      for (const { row, seats: count, numbers, centerDeg, label } of s.rows) {
        const radius = rowRadius(ring, row)
        const floorY = rowFloor(ring, row)
        const mid = centerDeg === undefined ? center : rad(centerDeg)
        const n = numbers?.length ?? count
        let number = 0
        for (let j = 0; j < n; j++) {
          const a = mid + ((n - 1) / 2 - j) * pitch * perMeter(venue, radius)
          if (numbers) {
            if (numbers[j] === null) continue
            number = numbers[j]!
          } else {
            if (inVomitory(venue, ring, row, a, radius) || inAisle(venue, ring, a, radius)) continue
            number++
          }
          const { x, z, yaw } = ringPoint(venue, a, radius)
          const rowLabel = rowLabelOf(venue, row, label)
          seats.push({
            id: `${s.id}/${row}/${number}`,
            sectorId: s.id,
            label: s.label,
            zone: zoneOf(venue, s),
            row,
            ...(rowLabel && { rowLabel }),
            number,
            standing: false,
            ...(ring.bench && { bench: true }),
            yaw,
            x,
            floorY,
            z,
            estimated: s.estimated,
          })
        }
      }
    })
  }

  for (const sector of venue.sectors) {
    if (sector.kind === 'pista') {
      const { firstRowZ, rowDepth, centerAisle } = venue.pista
      const sign = sector.side === 'right' ? 1 : -1
      for (const { row, from, to, estimated } of sector.rows) {
        for (let k = from; k <= to; k++) {
          const number = sector.side === 'right' ? k - from + 1 : to - k + 1
          seats.push({
            id: `${sector.id}/${row}/${number}`,
            sectorId: sector.id,
            label: sector.label,
            zone: zoneOf(venue, sector),
            row,
            number,
            standing: false,
            yaw: 0,
            x: sign * (centerAisle / 2 + pitch / 2 + k * pitch),
            floorY: 0,
            z: firstRowZ + (row - 1) * rowDepth,
            estimated: sector.estimated || !!estimated,
          })
        }
      }
    }
    if (sector.kind === 'block') {
      const columns = venue.pista.columns ?? []
      for (const { row, numbers } of sector.rows) {
        const rowLabel = rowLabelOf(venue, row)
        for (const number of numbers) {
          const c = columns.find((c) => number >= c.first && number <= c.last)!
          seats.push({
            id: `${sector.id}/${row}/${number}`,
            sectorId: sector.id,
            label: sector.label,
            zone: zoneOf(venue, sector),
            row,
            ...(rowLabel && { rowLabel }),
            number,
            standing: false,
            yaw: 0,
            x: c.x + (number - c.first) * pitch,
            floorY: 0,
            z: sector.firstRowZ + (row - 1) * venue.pista.rowDepth,
            estimated: sector.estimated,
          })
        }
      }
    }
    if (sector.kind === 'box') {
      // Filas paralelas a la cara; fila 1 junto a la cancha. Como en los anillos, el asiento 1
      // queda hacia el ángulo mayor.
      const a = rad(sector.deg)
      const u = [Math.sin(a), -Math.cos(a)]
      const v = [Math.cos(a), Math.sin(a)]
      const n = Math.floor((sector.width - 0.2) / pitch)
      for (let r = 1; r <= sector.rows; r++) {
        const d = sector.front + sector.steps * BOX_STEP_RUN + 0.15 + (r - 0.5) * sector.rowDepth
        for (let j = 1; j <= n; j++) {
          const t = ((n + 1) / 2 - j) * pitch
          seats.push({
            id: `${sector.id}/${r}/${j}`,
            sectorId: sector.id,
            label: sector.label,
            zone: zoneOf(venue, sector),
            row: r,
            number: j,
            standing: false,
            yaw: Math.PI - a,
            x: d * u[0] + t * v[0],
            floorY: sector.firstRowFloor + (r - 1) * sector.rowRise,
            z: d * u[1] + t * v[1],
            estimated: sector.estimated,
          })
        }
      }
    }
    if (sector.kind === 'floor') {
      // Grilla de posiciones de pie desde el frente de la pista; fila 1 = la más cercana al escenario
      const outline = pistaOutline(venue)
      const xs = outline.map(([x]) => x), zs = outline.map(([, z]) => z)
      const d = sector.spacing
      let row = 0
      const z0 = sector.zFrom === undefined ? Math.min(...zs) + d : sector.zFrom + d / 2
      const z1 = Math.min(Math.max(...zs), sector.zTo ?? Infinity)
      for (let z = z0; z <= z1 - d / 2; z += d) {
        const line: number[] = []
        for (let x = Math.min(...xs) + d / 2; x <= Math.max(...xs); x += d) {
          if (walkable(venue, sector, x, z, d / 2)) line.push(x)
        }
        if (!line.length) continue
        row++
        line.forEach((x, k) =>
          seats.push({
            id: `${sector.id}/${row}/${k + 1}`,
            sectorId: sector.id,
            label: sector.label,
            zone: zoneOf(venue, sector),
            row,
            number: k + 1,
            standing: true,
            yaw: 0,
            x,
            floorY: 0,
            z,
            estimated: sector.estimated,
          }),
        )
      }
    }
  }
  return seats
}
