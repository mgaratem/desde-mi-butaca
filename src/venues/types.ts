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

export type Sector = RingSector | PistaSector

export interface Ring {
  id: string
  name: string
  firstRow: number
  firstRowRadius: number
  rowDepth: number
  firstRowFloor: number
  rowRise: number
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

export interface Venue {
  id: string
  name: string
  seatPitch: number
  /** Ancho de los pasillos con escalera entre sectores de un mismo anillo. */
  aisleWidth: number
  rings: Ring[]
  pista: {
    radius: number
    frontZ: number
    firstRowZ: number
    rowDepth: number
    centerAisle: number
  }
  /** Radio interior del muro perimetral. */
  wallRadius: number
  /** Cabina de control sobre la salida de emergencia del fondo. */
  controlBooth: { deg: number; width: number; frontRadius: number; height: number }
  exits: Exit[]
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
  row: number
  number: number
  x: number
  /** Altura del piso bajo el asiento. */
  floorY: number
  z: number
  estimated: boolean
}
