import { caupolican } from './caupolican.ts'
import { cupula } from './cupula.ts'
import { layoutSeats } from './layout.ts'
import { quintaVergara } from './quintaVergara.ts'
import type { Seat, Venue } from './types.ts'

export interface VenueEntry {
  id: string
  name: string
  kind: 'Teatro' | 'Anfiteatro' | 'Estadio' | 'Arena'
  location: string
  /** Butacas del recinto, sin contar las posiciones de pie. */
  seatCount: number
  /** Texto breve sobre la venta de entradas, si difiere de fila y asiento numerados. */
  note?: string
  venue: Venue
  seats: Seat[]
}

function entry(venue: Venue, info: Omit<VenueEntry, 'id' | 'name' | 'seatCount' | 'venue' | 'seats'>): VenueEntry {
  const seats = layoutSeats(venue)
  return { id: venue.id, name: venue.name, seatCount: seats.filter((s) => !s.standing).length, venue, seats, ...info }
}

/** Lugares disponibles en el menú inicial. `id` es el valor de `?lugar=` en la URL. */
export const venues: VenueEntry[] = [
  entry(cupula, { kind: 'Teatro', location: "Parque O'Higgins, Santiago" }),
  entry(caupolican, {
    kind: 'Teatro',
    location: 'San Diego 850, Santiago Centro',
    note: 'Entradas por sector, sin numerar: filas y butacas estimadas.',
  }),
  entry(quintaVergara, {
    kind: 'Anfiteatro',
    location: 'Viña del Mar',
    note: 'Palcos y platea numerados como en el selector de venta; la galería son gradas de hormigón sin numerar: posiciones estimadas.',
  }),
]

/** Lugares pendientes de modelar: aparecen en el menú como próximamente, sin vista 3D. */
export const upcoming: Pick<VenueEntry, 'name' | 'kind'>[] = [
  { name: 'Estadio Nacional', kind: 'Estadio' },
  { name: 'Estadio La Florida', kind: 'Estadio' },
  { name: 'Santander Arena (ex Movistar Arena)', kind: 'Arena' },
  { name: 'Teatro Coliseo', kind: 'Teatro' },
  { name: 'Teatro Teletón', kind: 'Teatro' },
  { name: 'Teatro Nescafé de las Artes', kind: 'Teatro' },
]
