import { caupolican } from './caupolican.ts'
import { cupula } from './cupula.ts'
import { estadioNacional, estadioNacionalCentro, estadioNacionalPasarela, estadioNacionalPie } from './estadioNacional.ts'
import { layoutSeats } from './layout.ts'
import { quintaVergara } from './quintaVergara.ts'
import { santanderArena, santanderArenaCentro, santanderArenaPie } from './santanderArena.ts'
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
  /**
   * Configuraciones de la cancha que el recinto alterna según el evento; la primera es `venue`.
   * `id` es el valor de `?cancha=` en la URL.
   */
  layouts?: { id: string; label: string; venue: Venue; seats: Seat[] }[]
}

function entry(
  venue: Venue,
  info: Omit<VenueEntry, 'id' | 'name' | 'seatCount' | 'venue' | 'seats' | 'layouts'>,
  layouts?: { id: string; label: string; venue: Venue }[],
): VenueEntry {
  const seats = layoutSeats(venue)
  return {
    id: venue.id,
    name: venue.name,
    seatCount: seats.filter((s) => !s.standing).length,
    venue,
    seats,
    ...info,
    ...(layouts && { layouts: layouts.map((l) => ({ ...l, seats: l.venue === venue ? seats : layoutSeats(l.venue) })) }),
  }
}

/** El recinto con la configuración de cancha `layoutId`, o la primera si no la tiene. */
export function withLayout(entry: VenueEntry, layoutId: string | null): VenueEntry {
  const l = entry.layouts?.find((l) => l.id === layoutId)
  return l ? { ...entry, venue: l.venue, seats: l.seats } : entry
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
    note: 'Palcos y platea numerados; la galería son gradas de hormigón sin numerar: posiciones estimadas.',
  }),
  entry(
    santanderArena,
    {
      kind: 'Arena',
      location: "Parque O'Higgins, Santiago",
      note: 'Sectores y butacas numerados; alturas de las plateas y posiciones de pie estimadas.',
    },
    [
      { id: 'butacas', label: 'Cancha con butacas', venue: santanderArena },
      { id: 'pie', label: 'Cancha de pie', venue: santanderArenaPie },
      { id: 'centro', label: 'Escenario al centro', venue: santanderArenaCentro },
    ],
  ),
  entry(
    estadioNacional,
    {
      kind: 'Estadio',
      location: 'Av. Grecia 2001, Ñuñoa',
      note: 'Cancha y Pacífico numerados; Andes, Galería y Pacífico Lateral sin numerar: posiciones estimadas.',
    },
    [
      { id: 'butacas', label: 'Cancha con butacas', venue: estadioNacional },
      { id: 'pie', label: 'Cancha de pie', venue: estadioNacionalPie },
      { id: 'pasarela', label: 'Escenario con pasarela larga', venue: estadioNacionalPasarela },
      { id: 'centro', label: 'Escenario al centro', venue: estadioNacionalCentro },
    ],
  ),
]

/** Lugares pendientes de modelar: aparecen en el menú como próximamente, sin vista 3D. */
export const upcoming: Pick<VenueEntry, 'name' | 'kind'>[] = [
  { name: 'Estadio La Florida', kind: 'Estadio' },
  { name: 'Teatro Coliseo', kind: 'Teatro' },
  { name: 'Teatro Teletón', kind: 'Teatro' },
  { name: 'Teatro Nescafé de las Artes', kind: 'Teatro' },
]
