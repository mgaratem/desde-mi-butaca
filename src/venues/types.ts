// Sistema de coordenadas (metros): origen en el centro de los anillos, a nivel de la pista.
// x hacia la derecha del público, y hacia arriba, z hacia el fondo (el escenario queda en z < 0).
// Ángulos en grados medidos desde la dirección del escenario (-z), positivos hacia +x.

export interface RingRow {
  row: number
  seats: number
}

export interface RingSector {
  kind: 'ring'
  id: string
  /** Nombre del sector en el selector de asientos de la ticketera. */
  label: string
  ring: string
  /** Posición dentro del anillo, para distinguir sectores con el mismo nombre en el selector. */
  detail?: string
  fromDeg: number
  toDeg: number
  rows: RingRow[]
  /** true si las filas se calcularon por geometría y no se transcribieron de la ticketera. */
  estimated: boolean
}

export interface PistaRow {
  row: number
  /** Posiciones ocupadas, contadas desde el pasillo central (0 = junto al pasillo). */
  from: number
  to: number
  estimated?: boolean
}

export interface PistaSector {
  kind: 'pista'
  id: string
  label: string
  side: 'left' | 'right'
  rows: PistaRow[]
  estimated: boolean
}

/** Zona de pie: posiciones en grilla dentro del contorno de la pista. */
export interface FloorSector {
  kind: 'floor'
  id: string
  label: string
  /** Distancia entre posiciones, en metros. */
  spacing: number
  estimated: boolean
}

/**
 * Palco recto frente a una cara de la cancha: filas paralelas a la cara, sobre escalones,
 * cerrado al frente y a los lados por una pared de media altura.
 */
export interface BoxSector {
  kind: 'box'
  id: string
  label: string
  detail?: string
  /** Dirección (grados) de la normal de la cara, desde el centro hacia afuera. */
  deg: number
  /** Distancia del centro a la pared frontal del palco. */
  front: number
  /** Distancia del centro al fondo del palco. */
  back: number
  width: number
  /** Escalones al frente, desde la cancha hasta el piso del palco (`firstRowFloor`). */
  steps: number
  /** Altura del techo del palco (la cara inferior de la platea de arriba). */
  ceiling?: number
  rows: number
  rowDepth: number
  firstRowFloor: number
  rowRise: number
  estimated: boolean
}

export type Sector = RingSector | PistaSector | FloorSector | BoxSector

export interface Ring {
  id: string
  name: string
  firstRow: number
  firstRowRadius: number
  rowDepth: number
  firstRowFloor: number
  rowRise: number
  /** Piso del pasillo frente a la primera fila; por defecto, un escalón bajo ella. */
  walkwayFloor?: number
}

export interface Exit {
  id: string
  /** Ángulo de la puerta, en la convención de este archivo. */
  deg: number
  /** Distancia al centro de la cara donde está la puerta. */
  radius: number
  floorY: number
  width: number
  height: number
}

export interface Vomitory {
  ring: string
  deg: number
  width: number
  rows: number
  at: 'front' | 'back'
}

export interface Venue {
  id: string
  name: string
  /** Colores por zona (nombre del sector sin el sufijo de lado). */
  zones: Record<string, string>
  seatPitch: number
  /** Ancho de los pasillos con escalera entre sectores de un mismo anillo. */
  aisleWidth: number
  /**
   * packed: los sectores de cada lado van contiguos, centrados en el arco del lado.
   * mapped: cada sector se centra en su propio ángulo del mapa.
   */
  ringLayout: 'packed' | 'mapped'
  rings: Ring[]
  pista: {
    radius: number
    frontZ: number
    firstRowZ: number
    rowDepth: number
    centerAisle: number
    /** Contorno de la pista en (x, z); si falta, se usa la D de `radius` y `frontZ`. */
    outline?: [number, number][]
  }
  /** Radio interior del muro perimetral. */
  wallRadius: number
  /** Lados del muro perimetral; 0 = circular. */
  wallSides: number
  wallHeight: number
  roof: { kind: 'dome'; top: number } | { kind: 'flat'; height: number }
  /** Altura sobre el escenario del punto al que mira la cámara desde una butaca; por defecto 2,5 m. */
  focusHeight?: number
  colors: { tier: string; wall: string; band: string; palco?: string }
  /** Cabina de control sobre la salida de emergencia del fondo. */
  controlBooth?: { deg: number; width: number; frontRadius: number; height: number }
  exits: Exit[]
  /**
   * Vomitorios: pozo de ancho `width` centrado en `deg` que ocupa `rows` filas del anillo, contadas
   * desde la primera (`at: 'front'`) o desde la última (`at: 'back'`). Un pasillo con escalones
   * flanquea el pozo a cada lado en toda la altura del anillo.
   */
  vomitories?: Vomitory[]
  /** Muros rectos a nivel de cancha, de `from` a `to` en (x, z); el grosor crece hacia afuera. */
  floorWalls?: { from: [number, number]; to: [number, number]; height: number; thickness: number }[]
  /** Escaleras radiales que suben hasta `radius` en `steps` escalones. */
  stairs?: { deg: number; radius: number; width: number; steps: number; rise: number; run: number }[]
  stage: {
    frontZ: number
    backZ: number
    frontWidth: number
    backWidth: number
    height: number
  }
  sectors: Sector[]
}

export interface Seat {
  id: string
  sectorId: string
  label: string
  zone: string
  row: number
  number: number
  /** Posición de pie (zona sin butacas). */
  standing: boolean
  /** Rotación en Y hacia donde mira la persona. */
  yaw: number
  x: number
  /** Altura del piso bajo el asiento. */
  floorY: number
  z: number
  estimated: boolean
}
