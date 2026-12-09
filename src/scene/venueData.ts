import { cupula } from '../venues/cupula.ts'
import { layoutSeats } from '../venues/layout.ts'
import type { Seat } from '../venues/types.ts'

export const venue = cupula
export const seats: Seat[] = layoutSeats(venue)

/** Arco que ocupan los asientos de cada anillo y lado, con margen para los extremos de las filas. */
export function ringArcs() {
  const arcs: { ring: string; fromDeg: number; toDeg: number }[] = []
  for (const ring of venue.rings) {
    for (const sign of [-1, 1]) {
      const angles = seats
        .filter((s) => s.sectorId.startsWith(ring.id) && Math.sign(s.x) === sign)
        .map((s) => (Math.atan2(s.x, -s.z) * 180) / Math.PI)
      arcs.push({ ring: ring.id, fromDeg: Math.min(...angles) - 1.5, toDeg: Math.max(...angles) + 1.5 })
    }
  }
  return arcs
}

export const zoneColors: Record<string, string> = {
  'Ultimate VIP': '#8a4dff',
  'Super VIP': '#ff8a3d',
  VIP: '#3fd49a',
  Golden: '#ff4f8b',
  'Platea Baja': '#3aa8ff',
  'Platea Alta': '#5b6cff',
}

export const zoneOf = (s: Seat) => s.label.replace(/ [AB]$/, '')
