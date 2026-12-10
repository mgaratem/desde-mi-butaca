// Sistema de coordenadas (metros): origen en el centro de los anillos, a nivel de la pista.
// x hacia la derecha del público, y hacia arriba, z hacia el fondo (el escenario queda en z < 0).
// Ángulos en grados medidos desde la dirección del escenario (-z), positivos hacia +x.

export interface RingRow {
  row: number
  seats: number
  /**
   * Numeración de la ticketera, de izquierda a derecha según el público; `null` deja vacía la
   * posición. Si falta, las butacas se numeran de 1 a `seats`.
   */
  numbers?: (number | null)[]
  /** Centro angular de la fila (grados); por defecto, el centro del sector. */
  centerDeg?: number
  /** Nombre de la fila en la ticketera, cuando no es el de su posición en el anillo. */
  label?: string
}

export interface RingSector {
  kind: 'ring'
  id: string
  /** Nombre del sector en el selector de asientos de la ticketera. */
  label: string
  ring: string
  /** Posición dentro del anillo, para distinguir sectores con el mismo nombre en el selector. */
  detail?: string
  /** Grupo del selector de asientos; por defecto, el nombre del anillo. */
  group?: string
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
  /** Parte de la pista entre estos valores de z, separada del resto por una valla; por defecto, toda. */
  zFrom?: number
  zTo?: number
  /** Parte de la pista entre estos valores de x; por defecto, todo el ancho. */
  xFrom?: number
  xTo?: number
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

/**
 * Recinto al aire libre: graderías dentro de un muro circular de centro propio, techo anular sobre
 * columnas y caja escénica de muros de hormigón alrededor del escenario.
 */
export interface OpenAir {
  /** Centro del muro (z) y radio de su cara interior; las filas se recortan a ese círculo. */
  wallCenterZ: number
  wallRadius: number
  /** Altura del muro según el ángulo desde el fondo (0°), medida en el centro del muro. */
  wallTop: [number, number][]
  /** Ángulo desde el fondo donde el muro termina, junto a la caja escénica. */
  wallEndDeg: number
  roof: { inner: number; outer: number; bottom: number; top: number }
  /** Columnas del techo: radio desde el centro del muro y ángulos desde el fondo. */
  columns: { radius: number; degs: number[]; diameter: number }
  stageHouse: {
    /** Cara exterior de los muros, de un lado (x ≥ 0), desde el fondo hasta la boca; el otro es su espejo. */
    outline: [number, number][]
    thickness: number
    height: number
    /** Boca del escenario en z, con su ancho y la altura del dintel. */
    opening: { z: number; width: number; height: number }
  }
}

/**
 * Bloque de butacas sobre la pista: filas rectas, paralelas al escenario. La posición en x de cada
 * número sale de `pista.columns`.
 */
export interface BlockSector {
  kind: 'block'
  id: string
  label: string
  detail?: string
  /** z de la primera fila; las siguientes se alejan del escenario cada `pista.rowDepth`. */
  firstRowZ: number
  rows: { row: number; numbers: number[] }[]
  estimated: boolean
}

export type Sector = RingSector | PistaSector | FloorSector | BoxSector | BlockSector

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
  /** Gradas de hormigón que sirven de asiento corrido, sin butacas. */
  bench?: boolean
  /**
   * Borde del pasillo frente a la primera fila, sobre el anillo anterior: `mesh`, baranda de malla
   * metálica con pasamanos; `none`, gradas continuas sin baranda. Por defecto, muro con pasamanos.
   */
  frontBarrier?: 'mesh' | 'none'
  /**
   * Voladizo sobre las últimas filas del anillo anterior: el pasillo de acceso es una losa con borde
   * en `edge` (distancia al centro) y cara inferior a la altura `soffit`, que es también la base de
   * las gradas del anillo.
   */
  overhang?: { edge: number; soffit: number }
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
  /** false: sin pasillos a los lados del pozo; las filas de detrás siguen de corrido. */
  aisles?: boolean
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
    /** Columnas de butacas de los bloques: números `first`–`last`, el primero en x = `x`. */
    columns?: { first: number; last: number; x: number }[]
  }
  /**
   * Recinto ovalado: mitad del largo de los lados rectos de cada fila y, si los extremos también son
   * rectos, mitad de su ancho (ver venues/oval.ts).
   */
  oval?: { straight: number; straightX?: number }
  /** Letras de las filas en orden (fila 1 = primera letra), si la ticketera las nombra con letras. */
  rowLetters?: string
  /** Arcos con gradas de cada anillo, cuando hay gradas sin butacas a la venta. */
  ringArcs?: Record<string, { fromDeg: number; toDeg: number; lastRow?: number }[]>
  /** Radio interior del muro perimetral. */
  wallRadius: number
  /** Lados del muro perimetral; 0 = circular. */
  wallSides: number
  wallHeight: number
  roof: { kind: 'dome'; top: number } | { kind: 'flat'; height: number } | { kind: 'open' }
  /**
   * Techo recto sobre parte de la tribuna de la derecha del público (x > 0): losa de `x0` a `x1`
   * entre z = ±`zHalf`, con columnas en su borde exterior.
   */
  canopy?: { x0: number; x1: number; zHalf: number; bottom: number; top: number }
  /**
   * Techo sobre un lado recto (`side` 1 = x > 0, −1 = x < 0): losa entre las distancias |x| `inner` y
   * `outer` y entre z = `zFrom` y `zTo`, con su cara inferior a `frontBottom` en el borde hacia la cancha
   * y a `backBottom` en el de atrás, y mástiles en el borde de atrás.
   */
  standRoofs?: { side: 1 | -1; inner: number; outer: number; zFrom: number; zTo: number; frontBottom: number; backBottom: number }[]
  /**
   * Edificio en un lado recto, entre |x| `inner` y `outer`, de hormigón hasta `buildingTop`, con un
   * palco cerrado de vidrio en su cara hacia la cancha entre las alturas `bottom` y `top`.
   */
  glassBoxes?: { side: 1 | -1; inner: number; outer: number; zFrom: number; zTo: number; bottom: number; top: number; buildingTop: number }[]
  /** Carpa de la mesa de sonido sobre la cancha: centrada en `x`, desde `zFrom` hacia el fondo. */
  foh?: { x: number; zFrom: number; width: number; depth: number; height: number }
  /** Torres de andamio sobre la cancha, de 3 × 3 m, dentro de un área vallada de `width` × `depth` centrada en (x, z). */
  towers?: { x: number; z: number; width: number; depth: number; height: number }[]
  openAir?: OpenAir
  /** Vista general fija, para recintos donde no sirve la proporcional al muro. */
  overview?: { pos: [number, number, number]; look: [number, number, number] }
  /** Ángulos de los pasillos por anillo, cuando los sectores de un anillo se superponen en ángulo. */
  aisles?: Record<string, number[]>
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
    /**
     * Pasarela centrada que avanza desde el frente del escenario, a la misma altura, con una
     * plataforma más ancha centrada a `platform.at` metros del frente.
     */
    runway?: { width: number; length: number; platform?: { at: number; width: number; depth: number } }
    /**
     * Escenario circular de radio `radius` en el centro de la cancha, en z = (frontZ + backZ) / 2.
     * Cuatro pasarelas diagonales, una hacia `arm.tip` y sus reflejos en x y en z, con un tramo más
     * ancho centrado a `cross.at` metros del centro. Techo cuadrado sobre cuatro pilares, con una
     * pantalla hacia afuera en cada cara.
     */
    center?: {
      radius: number
      arm: { tip: [number, number]; width: number; cross: { at: number; width: number; length: number } }
      roof: { side: number; height: number; screen: { width: number; height: number; bottom: number } }
    }
    /**
     * Estructura de escenario de estadio: techo de `roofWidth` a la altura `roofHeight` sobre el
     * escenario, telón de fondo con pantalla y un ala de `wingWidth` a cada lado con una pantalla
     * vertical de `screen` (ancho, alto).
     */
    structure?: { roofWidth: number; roofHeight: number; wingWidth: number; screen: [number, number] }
  }
  sectors: Sector[]
}

export interface Seat {
  id: string
  sectorId: string
  label: string
  zone: string
  row: number
  /** Nombre de la fila en la ticketera, si no es su número. */
  rowLabel?: string
  number: number
  /** Posición de pie (zona sin butacas). */
  standing: boolean
  /** Sentado en la grada de hormigón, con los pies en la grada de abajo. */
  bench?: boolean
  /** Rotación en Y hacia donde mira la persona. */
  yaw: number
  x: number
  /** Altura del piso bajo el asiento. */
  floorY: number
  z: number
  estimated: boolean
}
