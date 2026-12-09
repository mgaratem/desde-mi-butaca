import type { Ring, RingSector, Seat, Venue } from './types.ts'

const rad = (deg: number) => (deg * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI

export const rowRadius = (ring: Ring, row: number) => ring.firstRowRadius + (row - ring.firstRow) * ring.rowDepth
export const rowFloor = (ring: Ring, row: number) => ring.firstRowFloor + (row - ring.firstRow) * ring.rowRise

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
    const sideMid = rad((sectors[0].fromDeg + sectors[sectors.length - 1].toDeg) / 2)
    const need = sectors.map((s) => Math.max(...s.rows.map((r) => (r.seats * venue.seatPitch) / rowRadius(ring, r.row))))
    const aisleAngle = venue.aisleWidth / rowRadius(ring, ring.firstRow)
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
      for (const { row, seats: n } of s.rows) {
        const radius = rowRadius(ring, row)
        const floorY = rowFloor(ring, row)
        for (let j = 0; j < n; j++) {
          const a = center + ((n - 1) / 2 - j) * (pitch / radius)
          seats.push({
            id: `${s.id}/${row}/${j + 1}`,
            sectorId: s.id,
            label: s.label,
            row,
            number: j + 1,
            x: radius * Math.sin(a),
            floorY,
            z: -radius * Math.cos(a),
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
            row,
            number,
            x: sign * (centerAisle / 2 + pitch / 2 + k * pitch),
            floorY: 0,
            z: firstRowZ + (row - 1) * rowDepth,
            estimated: sector.estimated || !!estimated,
          })
        }
      }
    }
  }
  return seats
}
