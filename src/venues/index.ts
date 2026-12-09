import { cupula } from './cupula.ts'

export interface VenueEntry {
  id: string
  name: string
  kind: 'Teatro' | 'Estadio' | 'Arena'
  location: string
  seatCount: number
}

/** Lugares disponibles en el menú inicial. `id` es el valor de `?lugar=` en la URL. */
export const venues: VenueEntry[] = [
  {
    id: cupula.id,
    name: cupula.name,
    kind: 'Teatro',
    location: "Parque O'Higgins, Santiago",
    seatCount: cupula.sectors.reduce(
      (sum, s) => sum + s.rows.reduce((n, r) => n + ('seats' in r ? r.seats : r.to - r.from + 1), 0),
      0,
    ),
  },
]
