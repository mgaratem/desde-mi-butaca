import { pistaOutline, walkable } from './layout.ts'
import type { Seat, Venue } from './types.ts'

/** Público en el recinto: sin gente, con gente, o con parte de la gente con el celular en alto. */
export type CrowdMode = 'off' | 'people' | 'phones'

export interface Person {
  x: number
  /** Piso bajo la persona. */
  y: number
  z: number
  yaw: number
  /** Estatura, en metros. */
  height: number
  seated: boolean
  /** Levanta el celular en el modo `phones`. */
  phone: boolean
  /** Color de la ropa: índice de la paleta, entre 0 y 1. */
  tint: number
}

// Estatura de un público joven, con 3 cm de suela: 1,77 m los hombres y 1,64 m las mujeres (supuesta, sobre
// el promedio adulto en Chile de 1,73 y 1,59 m sin zapatos). Desviación supuesta: 7 y 6,5 cm.
const HEIGHTS = [
  { mean: 1.77, sd: 0.07 },
  { mean: 1.64, sd: 0.065 },
]
/** Distancia entre personas de pie, en metros: 2,5 personas por m² (supuesta). */
const STANDING_PITCH = 0.63
/** Parte del público con el celular en alto (supuesta). */
const PHONE_SHARE = 0.3

/** Generador de números al azar con semilla: el público es el mismo en cada visita. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Una persona por butaca y las zonas de pie llenas, con la gente mirando al escenario. */
export function crowdOf(venue: Venue, seats: Seat[]): Person[] {
  const rnd = random(7)
  const stageZ = (venue.stage.frontZ + venue.stage.backZ) / 2
  const person = (x: number, y: number, z: number, yaw: number, seated: boolean): Person => {
    const { mean, sd } = HEIGHTS[rnd() < 0.5 ? 0 : 1]
    const normal = Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())
    const height = mean + sd * Math.max(-2.5, Math.min(2.5, normal))
    return { x, y, z, yaw: yaw + (rnd() - 0.5) * 0.3, height, seated, phone: rnd() < PHONE_SHARE, tint: rnd() }
  }

  // En Movilidad Reducida hay una persona sentada por posición
  const reduced = (id: string) => id === 'movilidad-reducida'
  const people = seats.filter((s) => !s.standing || reduced(s.sectorId)).map((s) => person(s.x, s.floorY, s.z, s.yaw, true))

  const outline = pistaOutline(venue)
  const xs = outline.map(([x]) => x), zs = outline.map(([, z]) => z)
  for (const sector of venue.sectors) {
    if (sector.kind !== 'floor' || reduced(sector.id)) continue
    for (let z = Math.min(...zs); z <= Math.max(...zs); z += STANDING_PITCH) {
      for (let x = Math.min(...xs); x <= Math.max(...xs); x += STANDING_PITCH) {
        const px = x + (rnd() - 0.5) * 0.24, pz = z + (rnd() - 0.5) * 0.24
        if (walkable(venue, sector, px, pz)) people.push(person(px, 0, pz, Math.atan2(-(0 - px), -(stageZ - pz)), false))
      }
    }
  }
  return people
}
