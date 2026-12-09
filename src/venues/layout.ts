import type { RingSector, Seat, Venue } from './types.ts'

const rad = (deg: number) => (deg * Math.PI) / 180

// La numeración de cada fila va de izquierda a derecha según el público mirando al escenario,
// igual que el orden del selector de la ticketera. En los anillos, la izquierda del público
// corresponde al ángulo mayor.
export function layoutSeats(venue: Venue): Seat[] {
  const seats: Seat[] = []
  const pitch = venue.seatPitch

  // Sectores de anillo agrupados por anillo y lado; cada fila del grupo se reparte de forma
  // contigua (asientos + pasillos) y centrada en el arco total que el mapa asigna a ese lado.
  const groups = new Map<string, RingSector[]>()
  for (const s of venue.sectors) {
    if (s.kind !== 'ring') continue
    const key = `${s.ring}:${Math.sign(s.fromDeg + s.toDeg)}`
    groups.set(key, [...(groups.get(key) ?? []), s])
  }
  for (const group of groups.values()) {
    group.sort((a, b) => a.fromDeg - b.fromDeg)
    const ring = venue.rings.find((r) => r.id === group[0].ring)!
    const sideMid = rad((group[0].fromDeg + group[group.length - 1].toDeg) / 2)
    const rows = [...new Set(group.flatMap((s) => s.rows.map((r) => r.row)))]
    for (const row of rows) {
      const radius = ring.firstRowRadius + (row - ring.firstRow) * ring.rowDepth
      const floorY = ring.firstRowFloor + (row - ring.firstRow) * ring.rowRise
      const parts = group.flatMap((s) => {
        const n = s.rows.find((r) => r.row === row)?.seats ?? 0
        return n > 0 ? [{ s, n }] : []
      })
      const length = parts.reduce((sum, { n }) => sum + n * pitch, 0) + (parts.length - 1) * venue.aisleWidth
      let cursor = sideMid * radius - length / 2
      for (const { s, n } of parts) {
        for (let j = 0; j < n; j++) {
          const a = (cursor + (j + 0.5) * pitch) / radius
          const number = n - j
          seats.push({
            id: `${s.id}/${row}/${number}`,
            sectorId: s.id,
            label: s.label,
            row,
            number,
            x: radius * Math.sin(a),
            floorY,
            z: -radius * Math.cos(a),
            estimated: s.estimated,
          })
        }
        cursor += n * pitch + venue.aisleWidth
      }
    }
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
