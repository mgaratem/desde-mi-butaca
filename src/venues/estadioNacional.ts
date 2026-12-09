import { metersPerDeg, ovalOutline } from './oval.ts'
import type { BlockSector, Ring, RingRow, RingSector, Venue } from './types.ts'

// Estadio Nacional Julio Martínez Prádanos, Ñuñoa, Santiago, con escenario en un extremo de la cancha.
// Fuentes:
// - Cancha numerada y Tribuna Pacífico: selector de asientos de venta, con números por fila.
// - Ubicación de sectores, escenario, pasarela y bloques de la cancha: mapa de sectores de venta, que
//   no está a escala.
// - Medidas: modelo 3D público del estadio: lados rectos de 84 m, pista atlética hasta 46,3 m del eje,
//   graderías desde 48,3 m, nivel bajo hasta 65,9 m y 9,8 m de altura, pasillo intermedio a 10 m,
//   nivel alto desde 68,4 m hasta 89,2 m y 20,7 m de altura, marquesina sobre el centro de Pacífico
//   de 110 m de largo y 26,8 m de altura. Ese modelo reparte las tribunas en tramos de la curva, que
//   se usan aquí para Andes, Galería y Pacífico Lateral.
// - La fila L es la primera de Pacífico Bajo; en el mapa de venta, el sector de sillas de ruedas está
//   delante de ella, junto a la cancha.
// Medidas supuestas: 0,5 m por asiento; filas repartidas en la profundidad de cada nivel (1,05 m en el
// bajo, 0,95 m en el alto); 0,9 m por fila en la cancha, con pasillos de 0,65 m entre columnas y de
// 1,7 m entre grupos de filas; escenario de 2 m de alto.
// Andes, Galería y Pacífico Lateral se venden sin numerar: filas y posiciones estimadas.

/** Mitad del largo de los lados rectos. */
const STRAIGHT = 42
const PITCH = 0.5

const rings: Ring[] = [
  { id: 'bajo', name: 'Nivel bajo', firstRow: 1, firstRowRadius: 48.9, rowDepth: 1.05, firstRowFloor: 1.2, rowRise: 0.52 },
  { id: 'alto', name: 'Nivel alto', firstRow: 1, firstRowRadius: 68.95, rowDepth: 0.95, firstRowFloor: 10.7, rowRise: 0.48, walkwayFloor: 10.2 },
]
const ROWS: Record<string, number> = { bajo: 16, alto: 21 }

const BAJO_LETTERS = ['L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'ZZ']
const ALTO_LETTERS = 'ABCDEFGHIJKLMNOPQRSTU'.split('').map((c) => c + c)

/** Números de una lista de rangos ("12-24,26-29"). */
function parse(ranges: string): number[] {
  return ranges.split(',').flatMap((part) => {
    const [a, b] = part.split('-').map(Number)
    return Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i)
  })
}

// Tribuna Pacífico: el número de butaca es su posición a lo largo de la tribuna, del 11 (junto al
// escenario) al 168 (hacia el fondo), igual en todas las filas y en los dos niveles. Cada fila ocupa
// las 158 posiciones; las que no tienen butaca a la venta quedan vacías.
const FIRST = 11
const LAST = 168

function pacificoRows(letters: string[], spec: [string, string][]): RingRow[] {
  const byRow = new Map<number, Set<number>>()
  for (const [keys, ranges] of spec) {
    for (const key of keys.split(' ')) {
      const row = letters.indexOf(key) + 1
      byRow.set(row, new Set([...(byRow.get(row) ?? []), ...parse(ranges)]))
    }
  }
  return [...byRow]
    .sort(([a], [b]) => a - b)
    .map(([row, set]) => {
      // El primer número queda en el ángulo mayor, que es la izquierda del público
      const numbers: (number | null)[] = []
      for (let n = LAST; n >= FIRST; n--) numbers.push(set.has(n) ? n : null)
      return { row, seats: set.size, numbers, label: letters[row - 1] }
    })
}

const pacifico = (id: string, label: string, ring: string, letters: string[], spec: [string, string][]): RingSector => ({
  kind: 'ring',
  id,
  label,
  group: 'Tribuna Pacífico',
  ring,
  fromDeg: 60,
  toDeg: 120,
  rows: pacificoRows(letters, spec),
  estimated: false,
})

const pacificoBajo = pacifico('pacifico-bajo', 'Pacífico Bajo', 'bajo', BAJO_LETTERS, [
  ['L M N O', '12-24,26-29,31-50,121-144'],
  ['P Q R', '12-24,26-50,64-78,121-144'],
  ['S T', '12-50,64-78,121-144'],
  ['N', '101-113'],
  ['O', '94-108'],
  ['P Q', '79-108'],
  ['R S T', '79-109'],
  ['L', '145-155,160-167'],
  ['M', '145-156,160-167'],
  ['N O', '145-156,160-168'],
  ['P Q R', '145-157,160-168'],
  ['S T', '145-158,160-168'],
  ['U V W X Y', '12-77,79-158'],
  ['Z ZZ', '11-77,79-159'],
  ['U V W X Y Z ZZ', '160-168'],
])

const pacificoMedio = pacifico('pacifico-medio', 'Pacífico Medio', 'alto', ALTO_LETTERS, [
  ['AA BB CC DD EE FF GG', '48-68,95-115'],
  ['CC DD EE FF GG II JJ', '69-94'],
  ['II JJ KK', '54-68'],
  ['JJ KK', '95-109'],
])

const pacificoAlto = pacifico('pacifico-alto', 'Pacífico Alto', 'alto', ALTO_LETTERS, [
  ['AA BB CC DD EE FF GG HH II JJ KK LL MM', '12-36'],
  ['NN', '12-19,31-36'],
  ['AA BB CC DD EE FF GG', '37-47,116-126'],
  ['II JJ KK', '37-53,110-125'],
  ['BB DD FF HH JJ LL', '127-128,130-133,135-136,138-139,141-144,146-147,149-150'],
  ['NN', '127-128,130-131,144,146-147,149-150'],
  ['AA BB CC', '162-168'],
  ['DD', '155-161'],
  ['EE', '154-162'],
  ['FF GG HH II JJ KK LL MM NN OO PP QQ RR SS TT', '152-162'],
  ['UU', '156-162'],
])

/** Pasillos de la tribuna: posiciones sin butaca en ninguna fila, convertidas en ángulos. */
function pacificoAisles(ring: Ring, sectors: RingSector[]) {
  const used = new Set(sectors.flatMap((s) => s.rows.flatMap((r) => r.numbers ?? [])))
  const r = ring.firstRowRadius
  const degAt = (n: number) => 90 + (n - (LAST + FIRST) / 2) * (PITCH / metersPerDeg(STRAIGHT, r))
  const aisles: number[] = []
  for (let n = FIRST + 1; n < LAST; n++) if (!used.has(n) && used.has(n - 1)) aisles.push(degAt(n))
  return aisles
}

// Sectores sin numerar: tramos de las curvas del modelo 3D (fracción del semicírculo, 0 en el lado de
// Pacífico), convertidos al ángulo de cada nivel a la distancia de su fila central.
function curveDeg(ringId: string, u: number, end: 'escenario' | 'fondo') {
  const ring = rings.find((r) => r.id === ringId)!
  const r = ring.firstRowRadius + (ROWS[ringId] / 2) * ring.rowDepth
  const side = (90 * STRAIGHT) / (STRAIGHT + (r * Math.PI) / 2)
  const span = 2 * (90 - side)
  // En la curva del fondo el ángulo crece desde el lado de Pacífico; en la del escenario, desde Andes
  return end === 'fondo' ? 90 + side + u * span : -(90 - side) + u * span
}

function estimatedRows(ringId: string, fromDeg: number, toDeg: number): RingRow[] {
  const ring = rings.find((r) => r.id === ringId)!
  return Array.from({ length: ROWS[ringId] }, (_, i) => {
    const r = ring.firstRowRadius + i * ring.rowDepth
    const seats = Math.floor(((toDeg - fromDeg) * metersPerDeg(STRAIGHT, r)) / PITCH) - 2
    return { row: i + 1, seats }
  })
}

function unnumbered(id: string, label: string, group: string, ringId: string, detail: string, [fromDeg, toDeg]: [number, number]): RingSector {
  return { kind: 'ring', id, label, detail, group, ring: ringId, fromDeg, toDeg, rows: estimatedRows(ringId, fromDeg, toDeg), estimated: true }
}

const LEVEL = { bajo: 'nivel bajo', alto: 'nivel alto' }

const unnumberedSectors: RingSector[] = (['bajo', 'alto'] as const).flatMap((ringId) => [
  unnumbered(`pacifico-lateral-${ringId}`, 'Pacífico Lateral', 'Tribuna Pacífico', ringId, LEVEL[ringId], [curveDeg(ringId, 0.01, 'fondo'), curveDeg(ringId, 0.09, 'fondo')]),
  unnumbered(`galeria-${ringId}-pacifico`, 'Galería', 'Galería', ringId, `${LEVEL[ringId]}, lado Pacífico`, [curveDeg(ringId, 0.1, 'fondo'), 179.5]),
  unnumbered(`galeria-${ringId}-andes`, 'Galería', 'Galería', ringId, `${LEVEL[ringId]}, lado Andes`, [-179.5, -curveDeg(ringId, 0.1, 'fondo')]),
  unnumbered(`andes-${ringId}`, 'Andes', 'Tribuna Andes', ringId, LEVEL[ringId], [-curveDeg(ringId, 0.08, 'fondo'), curveDeg(ringId, 0.06, 'escenario')]),
])

// Cancha: seis grupos de filas desde el escenario, numeradas del 1 al 71, con columnas de butacas de
// izquierda a derecha del público. La columna 71–88 queda al centro; en las filas 1 a 10 la ocupa la
// pasarela.
const ROW = 0.9
const BAND_GAP = 1.7
const COLUMN_GAP = 0.65
const BANDS: [number, number][] = [[1, 10], [11, 22], [23, 34], [35, 46], [47, 58], [59, 71]]
const FIRST_ROW_Z = -57

/** z de la primera fila de cada grupo. */
const bandZ = BANDS.map((_, k) => FIRST_ROW_Z + BANDS.slice(0, k).reduce((z, [a, b]) => z + (b - a + 1) * ROW + BAND_GAP, 0))

const COLUMNS: [number, number][] = [[1, 16], [17, 34], [35, 52], [53, 70], [71, 88], [89, 106], [107, 124], [125, 142], [143, 158]]

/** x del primer número de cada columna, con la columna 71–88 centrada en el eje. */
function columnsX() {
  const width = ([a, b]: [number, number]) => (b - a + 1) * PITCH
  const center = 4
  const xs: number[] = []
  let left = -width(COLUMNS[center]) / 2
  for (let k = center; k >= 0; k--) {
    if (k < center) left -= width(COLUMNS[k]) + COLUMN_GAP
    xs[k] = left + PITCH / 2
  }
  let right = width(COLUMNS[center]) / 2
  for (let k = center + 1; k < COLUMNS.length; k++) {
    xs[k] = right + COLUMN_GAP + PITCH / 2
    right += COLUMN_GAP + width(COLUMNS[k])
  }
  return COLUMNS.map(([first, last], k) => ({ first, last, x: xs[k] }))
}

function block(label: string, detail: string, spec: Record<string, string>): BlockSector {
  const rows = Object.entries(spec).flatMap(([key, ranges]) => {
    const [from, to] = key.split('-').map(Number)
    return Array.from({ length: (to ?? from) - from + 1 }, (_, i) => ({ row: from + i, numbers: parse(ranges) }))
  })
  // La fila n del bloque queda en firstRowZ + (n − 1) · ROW: se descuentan las filas de los grupos anteriores
  const k = BANDS.findIndex(([a, b]) => rows[0].row >= a && rows[0].row <= b)
  return {
    kind: 'block',
    id: `${label}-${detail}`.toLowerCase().replaceAll(' ', '-').replaceAll('·', ''),
    label,
    detail,
    firstRowZ: bandZ[k] - (BANDS[k][0] - 1) * ROW,
    rows,
    estimated: false,
  }
}

const PREF = 'Cancha Numerada Preferencial'
const GRAL = 'Cancha Numerada General'

const canchaNumerada: BlockSector[] = [
  block(PREF, 'Filas 1-10', { 1: '27-70,89-132', 2: '21-70,89-138', '3-10': '17-70,89-142' }),
  block(PREF, 'Filas 11-22', { '11-22': '1-158' }),
  block(PREF, 'Filas 23-34', { '23-34': '1-158' }),
  block(GRAL, 'Filas 35-46', { '35-46': '1-158' }),
  block(GRAL, 'Filas 47-58', { '47-57': '1-158', 58: '1-118' }),
  block(GRAL, 'Filas 59-71', { '59-62': '17-117', '63-66': '17-34,37-117', '67-71': '39-117' }),
]

const STAGE_FRONT = -63.6

export const estadioNacional: Venue = {
  id: 'estadio-nacional',
  name: 'Estadio Nacional',
  zones: {
    [PREF]: '#ec9f3f',
    [GRAL]: '#da3450',
    'Cancha General de Pie': '#d95fdc',
    'Pacífico Bajo': '#3497e0',
    'Pacífico Medio': '#d5b5f7',
    'Pacífico Alto': '#b77ef3',
    'Pacífico Lateral': '#a6f2c6',
    Andes: '#2ce5f5',
    Galería: '#6047bd',
  },
  seatPitch: PITCH,
  aisleWidth: 1.0,
  ringLayout: 'mapped',
  rings,
  oval: { straight: STRAIGHT },
  ringArcs: {
    bajo: [{ fromDeg: -180, toDeg: 0 }, { fromDeg: 0, toDeg: 180 }],
    alto: [{ fromDeg: -180, toDeg: 0 }, { fromDeg: 0, toDeg: 180 }],
  },
  aisles: {
    bajo: pacificoAisles(rings[0], [pacificoBajo]),
    alto: pacificoAisles(rings[1], [pacificoMedio, pacificoAlto]),
  },
  pista: {
    radius: 46.3,
    frontZ: STAGE_FRONT,
    firstRowZ: FIRST_ROW_Z,
    rowDepth: ROW,
    centerAisle: COLUMN_GAP,
    outline: ovalOutline(STRAIGHT, 46.3),
    columns: columnsX(),
  },
  wallRadius: 89.4,
  wallSides: 0,
  wallHeight: 21.5,
  roof: { kind: 'open' },
  canopy: { x0: 70, x1: 92, zHalf: 55, bottom: 25.6, top: 26.8 },
  overview: { pos: [0, 95, 125], look: [0, 0, -15] },
  colors: { tier: '#77737c', wall: '#8a8590', band: '#5a5660' },
  exits: [],
  // Escenario del mapa de venta: 40 m de ancho y 20 m de fondo, con una pasarela de 5 m de ancho que
  // llega hasta la fila 10. Estructura según fotos de conciertos desde Pacífico: techo a la altura del
  // borde superior de las graderías y alas laterales con pantallas verticales.
  stage: {
    frontZ: STAGE_FRONT,
    backZ: STAGE_FRONT - 20,
    frontWidth: 40,
    backWidth: 40,
    height: 2,
    runway: { width: 5, length: 15 },
    structure: { roofWidth: 34, roofHeight: 24, wingWidth: 10, screen: [9, 14] },
  },
  sectors: [
    ...canchaNumerada,
    { kind: 'floor', id: 'cancha-general-de-pie', label: 'Cancha General de Pie', spacing: 1, zFrom: bandZ[5] + 13 * ROW + 1.5, estimated: true },
    pacificoBajo,
    pacificoMedio,
    pacificoAlto,
    ...unnumberedSectors,
  ],
}
