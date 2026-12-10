import { metersPerDeg, ovalDeg, ovalOutline } from './oval.ts'
import type { BlockSector, FloorSector, Ring, RingRow, RingSector, Venue, Vomitory } from './types.ts'

// Estadio Bicentenario de La Florida, con escenario en el extremo norte de la cancha.
// Fuentes:
// - Butacas numeradas de la cancha, Pacífico (oeste) y Andes (este): selector de asientos de venta, con
//   la posición de cada butaca. Se usa su escala, 0,5 m entre butacas vecinas, para ubicar las butacas a
//   lo largo de cada tribuna y en el ancho de la cancha; la distancia entre filas de la cancha no está a
//   escala en el selector.
// - Escenario, Movilidad Reducida y Tribuna Central: mismo selector. La tribuna norte no tiene ubicaciones
//   a la venta.
// - Medidas: OpenStreetMap e imagen satelital: recinto de 123 × 159 m, cancha de 69 × 105 m, frente de
//   las tribunas a 41,5 m del eje en los lados y a 63,5 m en los extremos, unos 20 m de fondo de tribuna.
// - Los huecos de 3,5 a 4,5 m en las filas A a F de las secciones 250, 350, 450 y 550 son los accesos a
//   la tribuna Andes.
// Medidas supuestas: 0,8 m de fondo y 0,4 m de alto por fila; 0,9 m entre filas de la cancha; extremo sur
// de Andes en el inicio de la esquina; escenario de 2 m de alto con estructura de 18 m.
// Tribuna Central se vende sin numerar: filas y posiciones estimadas.

const PITCH = 0.5
/** Selector: unidades por metro (20 entre butacas vecinas). */
const UNITS = 40

/** Rectángulo interior de las filas: el frente de las tribunas queda a FRONT de él. */
const OVAL = { straight: 57.5, straightX: 35.5 }
const FRONT = 6
const ROWS = 20

const rings: Ring[] = [{ id: 'tribuna', name: 'Tribuna', firstRow: 1, firstRowRadius: FRONT + 0.5, rowDepth: 0.8, firstRowFloor: 1.2, rowRise: 0.4 }]
const ring = rings[0]
const rowR = (row: number) => ring.firstRowRadius + (row - 1) * ring.rowDepth

const LETTERS = 'ABCDEFGHJKLMNPQRSTUV'
const PACIFICO_LETTERS = 'ABCDEFGHI'

/** Números de una lista de rangos ("12-24,26-29"). */
function parse(ranges: string): number[] {
  return ranges.split(',').flatMap((part) => {
    const [a, b] = part.split('-').map(Number)
    return Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i)
  })
}

/**
 * Posiciones de una fila en orden de y del selector: "a-b" son butacas contiguas numeradas de a a b
 * (en cualquier sentido) y "_k", k posiciones vacías.
 */
function positions(spec: string): (number | null)[] {
  return spec.split(',').flatMap((part): (number | null)[] => {
    if (part.startsWith('_')) return Array(Number(part.slice(1))).fill(null)
    const [a, b] = part.split('-').map(Number)
    const end = b ?? a
    return Array.from({ length: Math.abs(end - a) + 1 }, (_, i) => a + Math.sign(end - a) * i)
  })
}

// Tribunas laterales del selector: por sección, cada fila con su letra, la y de su primera posición y
// sus posiciones. La y crece hacia el sur, en unidades del selector.
type StandRow = [string, number, string]

const PACIFICO: Record<string, StandRow[]> = {
  'Pacifico Centro E': [['A', -933, '53-33'], ['B', -942, '53-33'], ['C', -933, '53-33'], ['D', -942, '53-33'], ['E', -933, '53-33'], ['F', -942, '53-33'], ['G', -1073, '60-33'], ['H', -1062, '59-33'], ['I', -1073, '60-33']],
  'Pacifico Centro D': [['G', -393, '22-17'], ['H', -393, '22-17']],
  'Pacifico Centro C': [['G', -235, '16-12'], ['H', -235, '16-12']],
  'Pacifico Centro B': [['G', -92, '11-7'], ['H', -92, '11-7']],
  'Pacifico Centro A': [['G', 49, '6-1'], ['H', 49, '6-1']],
  'Pacifico Centro': [['A', -436, '32-1'], ['B', -446, '32-1'], ['C', -436, '32-1'], ['D', -446, '32-1'], ['E', -436, '32-1'], ['F', -446, '32-1']],
  'Pacifico Sur A': [['A', 263, '1-21'], ['B', 272, '1-21'], ['C', 263, '1-21'], ['D', 272, '1-21'], ['E', 263, '1-21'], ['F', 272, '1-21'], ['G', 263, '1-28'], ['H', 273, '1-27'], ['I', 263, '1-28']],
  'Pacifico Sur B': [['A', 847, '29-56'], ['B', 857, '29-55'], ['C', 847, '29-56'], ['D', 857, '29-55'], ['E', 847, '29-56'], ['F', 857, '29-55'], ['G', 867, '29-55']],
  'Pacifico Sur C': [['A', 1478, '57-79'], ['B', 1468, '56-79'], ['C', 1478, '57-79'], ['D', 1468, '56-81'], ['E', 1478, '57-81'], ['F', 1468, '56-82'], ['G', 1478, '57-82'], ['H', 1468, '56-83'], ['I', 1473, '56-87']],
}

const ANDES: Record<string, StandRow[]> = {
  'Sección 250': [['A', -1117, '250-257,_9,267-272'], ['B', -1117, '250-257,_9,267-272'], ['C', -1117, '250-257,_9,267-272'], ['D', -1117, '250-257,_9,267-272'], ['E', -1117, '250-257,_9,267-272'], ['F', -1117, '250-257,_9,267-272'], ['G', -1117, '250-272'], ['H', -1117, '250-272'], ['J', -1117, '250-272'], ['K', -1117, '250-272'], ['L', -1117, '250-272'], ['M', -1117, '250-272'], ['N', -1117, '250-272'], ['P', -1117, '250-272'], ['Q', -1117, '250-272'], ['R', -1117, '250-272'], ['S', -1117, '250-272'], ['T', -1117, '250-272'], ['U', -1117, '250-272'], ['V', -1117, '250-257,_4,262-275']],
  'Sección 300': [['A', -598, '300-318'], ['B', -600, '300-316'], ['C', -598, '300-317'], ['D', -598, '300-316'], ['E', -598, '300-317'], ['F', -598, '300-316'], ['G', -598, '300-317'], ['H', -598, '300-316'], ['J', -598, '300-317'], ['K', -598, '300-316'], ['L', -598, '300-318'], ['M', -598, '300-317'], ['N', -598, '300-317'], ['P', -598, '300-318'], ['Q', -598, '300-317'], ['R', -598, '300-317'], ['S', -598, '300-318'], ['T', -598, '300-317'], ['U', -598, '300-318'], ['V', -598, '300,_1,302-320']],
  'Sección 350': [['A', -182, '350-356,_8,365-371'], ['B', -182, '350-356,_8,365-371'], ['C', -182, '350-356,_8,365-371'], ['D', -182, '350-356,_8,365-371'], ['E', -182, '350-356,_8,365-371'], ['F', -182, '350-356,_8,365-371'], ['G', -182, '350-371'], ['H', -182, '350-371'], ['J', -182, '350-371'], ['K', -182, '350-371'], ['L', -182, '350-371'], ['M', -182, '350-371'], ['N', -182, '350-371'], ['P', -182, '350-371'], ['Q', -182, '350-371'], ['R', -182, '350-371'], ['S', -182, '350-371'], ['T', -182, '350-371'], ['U', -182, '350-371'], ['V', -102, '354-367']],
  'Sección 400': [['A', 324, '403-420'], ['B', 324, '403-420'], ['C', 324, '403-420'], ['D', 324, '403-420'], ['E', 324, '403-420'], ['F', 324, '403-420'], ['G', 324, '403-420'], ['H', 324, '403-420'], ['J', 324, '403-420'], ['K', 324, '403-419'], ['L', 324, '403-420'], ['M', 324, '403-419'], ['N', 324, '403-420'], ['P', 324, '403-419'], ['Q', 324, '403-420'], ['R', 325, '403-419'], ['S', 324, '403-420'], ['T', 324, '403-419'], ['U', 324, '403-420'], ['V', 264, '400-412,_7,420-423']],
  'Sección 450': [['A', 743, '450-455,_9,465-472'], ['B', 743, '450-455,_9,465-472'], ['C', 743, '450-455,_9,465-472'], ['D', 743, '450-455,_9,465-472'], ['E', 743, '450-455,_9,465-472'], ['F', 743, '450-455,_9,465-472'], ['G', 743, '450-472'], ['H', 743, '450-472'], ['J', 743, '450-472'], ['K', 743, '450-471'], ['L', 744, '450-472'], ['M', 743, '450-471'], ['N', 744, '450-472'], ['P', 743, '450-471'], ['Q', 743, '450-472'], ['R', 743, '450-471'], ['S', 743, '450-472'], ['T', 744, '450-471'], ['U', 743, '450-472'], ['V', 743, '450-458,_7,466-475']],
  'Sección 500': [['A', 1275, '500-517'], ['B', 1275, '500-516'], ['C', 1275, '500-516'], ['D', 1275, '500-516'], ['E', 1275, '500-517'], ['F', 1275, '500-516'], ['G', 1275, '500-517'], ['H', 1275, '500-516'], ['J', 1275, '500-517'], ['K', 1275, '500-516'], ['L', 1275, '500-517'], ['M', 1275, '500-517'], ['N', 1275, '500-517'], ['P', 1275, '500-517'], ['Q', 1275, '500-517'], ['R', 1275, '500-516'], ['S', 1275, '500-517'], ['T', 1275, '500-516'], ['U', 1275, '500-517'], ['V', 1276, '500-506,_3,510-520']],
  'Sección 550': [['A', 1701, '550-556,_7,564-568'], ['B', 1721, '551-556,_7,557-561'], ['C', 1701, '550-556,_7,564-568'], ['D', 1721, '551-556,_7,557-561'], ['E', 1701, '550-556,_7,564-568'], ['F', 1721, '551-556,_7,564-568'], ['G', 1701, '550-568'], ['H', 1701, '550-568'], ['J', 1701, '550-569'], ['K', 1701, '550-568'], ['L', 1701, '550-569'], ['M', 1701, '550-568'], ['N', 1701, '550-569'], ['P', 1701, '550-568'], ['Q', 1701, '550-569'], ['R', 1701, '550-568'], ['S', 1701, '550-569'], ['T', 1701, '550-568'], ['U', 1701, '550-569'], ['V', 1701, '550-555,_3,559-570']],
  'Sección 600': [['A', 2113, '600'], ['B', 2113, '600-601'], ['C', 2113, '600-601'], ['D', 2113, '600-602'], ['E', 2112, '600-602'], ['F', 2113, '600-604'], ['G', 2112, '600-604'], ['H', 2113, '600-605'], ['J', 2113, '600-605'], ['K', 2113, '600-606'], ['L', 2113, '600-607'], ['M', 2113, '600-608'], ['N', 2113, '600-608'], ['P', 2113, '600-609'], ['Q', 2113, '600-609'], ['R', 2113, '600-610'], ['S', 2113, '600-610'], ['T', 2113, '600-611'], ['U', 2113, '600-612'], ['V', 2113, '600-609']],
}

/** y del selector que queda en z = 0: el extremo sur de Andes coincide con el inicio de la esquina. */
const Y0 = Math.max(...Object.values(ANDES).flat().map(([, y, spec]) => y + (positions(spec).length - 1) * 20)) - OVAL.straight * UNITS
const zOf = (y: number) => (y - Y0) / UNITS

/** Ángulo de un punto del lado recto de Andes (+1) o Pacífico (−1) a la distancia de la fila. */
const sideDeg = (side: 1 | -1, row: number, z: number) => ovalDeg(OVAL, side * (OVAL.straightX + rowR(row)), z)

function standRows(side: 1 | -1, letters: string, rows: StandRow[]): RingRow[] {
  return rows.map(([letter, y, spec]) => {
    const row = letters.indexOf(letter) + 1
    const pos = positions(spec)
    const center = zOf(y + ((pos.length - 1) * 20) / 2)
    // El primer número de la lista queda en el ángulo mayor (la izquierda del público): en Andes, el
    // extremo sur; en Pacífico, el norte
    const numbers = side === 1 ? [...pos].reverse() : pos
    return { row, seats: pos.filter((n) => n !== null).length, numbers, centerDeg: sideDeg(side, row, center), label: letter }
  })
}

function stand(side: 1 | -1, id: string, label: string, detail: string | undefined, letters: string, rows: StandRow[]): RingSector {
  const ys = rows.flatMap(([, y, spec]) => [y, y + (positions(spec).length - 1) * 20])
  const degs = [sideDeg(side, 1, zOf(Math.min(...ys))), sideDeg(side, 1, zOf(Math.max(...ys)))]
  return {
    kind: 'ring',
    id,
    label,
    detail,
    group: side === 1 ? 'Tribuna Andes' : 'Tribuna Pacífico',
    ring: ring.id,
    fromDeg: Math.min(...degs),
    toDeg: Math.max(...degs),
    rows: standRows(side, letters, rows),
    estimated: false,
  }
}

const PACIFICO_SECTORS: [string, string, string | undefined][] = [
  ['Pacifico Centro E', 'Pacífico Centro', 'norte'],
  ['Pacifico Centro', 'Pacífico Centro', 'filas A-F'],
  ['Pacifico Centro D', 'Pacífico Centro', 'filas G-H, 17-22'],
  ['Pacifico Centro C', 'Pacífico Centro', 'filas G-H, 12-16'],
  ['Pacifico Centro B', 'Pacífico Centro', 'filas G-H, 7-11'],
  ['Pacifico Centro A', 'Pacífico Centro', 'filas G-H, 1-6'],
  ['Pacifico Sur A', 'Pacífico Sur', 'A'],
  ['Pacifico Sur B', 'Pacífico Sur', 'B'],
  ['Pacifico Sur C', 'Pacífico Sur', 'C'],
]

const ANDES_SECTORS: [string, string][] = [
  ['Sección 250', 'Platea Zafiro'],
  ['Sección 300', 'Platea Zafiro'],
  ['Sección 350', 'Platea Zafiro'],
  ['Sección 400', 'Platea Royal'],
  ['Sección 450', 'Platea Royal'],
  ['Sección 500', 'Platea Baja'],
  ['Sección 550', 'Platea Baja'],
  ['Sección 600', 'Platea Baja'],
]

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replaceAll(',', '').replaceAll(' ', '-')

const pacificoSectors = PACIFICO_SECTORS.map(([key, label, detail]) => stand(-1, slug(key), label, detail, PACIFICO_LETTERS, PACIFICO[key]))
const andesSectors = ANDES_SECTORS.map(([key, label]) => stand(1, slug(`${label} ${key}`), label, key, LETTERS, ANDES[key]))

/** z del extremo sur de una fila (o de la última fila con butacas) de un lado. */
function southEnd(table: Record<string, StandRow[]>, letters: string, row: number) {
  const ends = Object.values(table)
    .flat()
    .map(([letter, y, spec]) => ({ row: letters.indexOf(letter) + 1, end: y + (positions(spec).length - 1) * 20 }))
  const last = Math.max(...ends.filter((e) => e.row <= row).map((e) => e.row))
  return zOf(Math.max(...ends.filter((e) => e.row === last).map((e) => e.end)))
}

// Tribuna Central: esquinas y extremo sur, entre el final de Andes y el de Pacífico en cada fila, con un
// pasillo de 1 m a cada lado.
const tribunaCentral: RingSector = (() => {
  const rows: RingRow[] = Array.from({ length: ROWS }, (_, i) => {
    const row = i + 1
    const mpd = metersPerDeg(OVAL, rowR(row))
    const from = sideDeg(1, row, southEnd(ANDES, LETTERS, row) + PITCH / 2) + 1 / mpd
    const to = 360 + sideDeg(-1, row, southEnd(PACIFICO, PACIFICO_LETTERS, row) + PITCH / 2) - 1 / mpd
    return { row, seats: Math.floor(((to - from) * mpd) / PITCH), centerDeg: (from + to) / 2 }
  })
  return { kind: 'ring', id: 'tribuna-central', label: 'Tribuna Central', ring: ring.id, fromDeg: 100, toDeg: 260, rows, estimated: true }
})()

// Accesos de Andes: posiciones vacías de las filas A a F, centradas en su hueco.
const vomitories: Vomitory[] = Object.values(ANDES).flatMap((rows) => {
  const [, y, spec] = rows.find(([letter]) => letter === 'A')!
  const pos = positions(spec)
  const empty = pos.flatMap((n, k) => (n === null ? [k] : []))
  if (!empty.length) return []
  const center = y + ((empty[0] + empty[empty.length - 1]) / 2) * 20
  return [{ ring: ring.id, deg: sideDeg(1, 1, zOf(center)), width: empty.length * PITCH, rows: 6, at: 'front', aisles: false }]
})

// Escaleras: al medio de los espacios entre secciones en la fila A.
function standAisles(side: 1 | -1, table: Record<string, StandRow[]>) {
  const spans = Object.values(table)
    .flatMap((rows) => rows.filter(([letter]) => letter === 'A'))
    .map(([, y, spec]) => [y, y + (positions(spec).length - 1) * 20])
    .sort((a, b) => a[0] - b[0])
  return spans.slice(1).flatMap(([from], k) => (from - spans[k][1] > 30 ? [sideDeg(side, 1, zOf((from + spans[k][1]) / 2))] : []))
}

// Cancha: columnas de butacas de izquierda a derecha del público, con la x del selector.
const COLUMNS: [number, number, number][] = [
  [37, 54, -1273],
  [55, 72, -892],
  [73, 90, -509],
  [96, 107, -130],
  [113, 130, 130],
  [131, 148, 508],
  [149, 166, 890],
]
/** x del selector en el eje de la cancha: centro de la columna 96–107. */
const X0 = (-130 + 90) / 2

const ROW = 0.9
/** Fondo del palco de vidrio de Pacífico, estimado. */
const GLASS_DEPTH = 6
/** Fachada del edificio de Pacífico: detrás del pasillo de la fila I. */
const PACIFICO_BACK = OVAL.straightX + rowR(PACIFICO_LETTERS.length) + 0.4
/** Ángulos del lado recto de Pacífico en la primera fila. */
const PACIFICO_DEGS = [ovalDeg(OVAL, -(OVAL.straightX + rowR(1)), -OVAL.straight), ovalDeg(OVAL, -(OVAL.straightX + rowR(1)), OVAL.straight)].sort((a, b) => a - b)
const STAGE_BACK = -63
const STAGE_FRONT = STAGE_BACK + 16.6
// Primera fila de cada bloque: 4,55 m del escenario a la fila A de Diamante, y entre bloques la distancia
// del selector descontadas las filas.
const DIAMANTE_Z = STAGE_FRONT + 4.55
const PLATINUM_Z = DIAMANTE_Z + 11 * ROW + ROW + 0.5
const GOLDEN_Z = PLATINUM_Z + 16 * ROW + ROW + 1.875

function block(label: string, firstRowZ: number, spec: Record<string, string>): BlockSector {
  const rows = Object.entries(spec).flatMap(([letters, ranges]) => letters.split('').map((l) => ({ row: LETTERS.indexOf(l) + 1, numbers: parse(ranges) })))
  return { kind: 'block', id: slug(label), label, firstRowZ, rows, estimated: false }
}

const cancha: BlockSector[] = [
  block('Diamante Lateral', DIAMANTE_Z, { A: '48-54,149-155', B: '45-54,149-158', C: '41-54,149-162', D: '39-54,149-164', EFGHJKLM: '37-54,149-166' }),
  block('Diamante', DIAMANTE_Z, { AB: '55-90,113-148', CDEFGHJKLM: '55-90,96-107,113-148' }),
  block('Platinum', PLATINUM_Z, { ABCDEFGHJKLMNPQRS: '37-90,96-107,113-166' }),
  block('Golden', GOLDEN_Z, {
    ABCDEF: '37-90,96-107,113-166',
    G: '37-90,114-166',
    H: '37-86,116-166',
    J: '37-52,73-86,117-130,151-166',
    K: '37-51,73-86,117-130,152-166',
    L: '37-50,73-86,117-130,152-166',
    M: '37-50,73-86,117-130,153-166',
    N: '37-49,73-86,117-130,154-166',
    P: '37-48,73-86,117-130,154-166',
    Q: '37-48,73-86,117-130,155-166',
    RS: '37-47,73-86,117-130',
    T: '37-46,73-86,117-130',
    U: '73-86,117-130',
  }),
]

// Movilidad Reducida: plataforma al costado de Platinum, del lado de Andes.
const movilidad: FloorSector = {
  kind: 'floor',
  id: 'movilidad-reducida',
  label: 'Movilidad Reducida',
  spacing: 1.5,
  xFrom: (1240 - X0) / UNITS,
  xTo: (1383 - X0) / UNITS,
  zFrom: PLATINUM_Z + 2.3,
  zTo: PLATINUM_Z + 17.2,
  estimated: true,
}

export const estadioLaFlorida: Venue = {
  id: 'estadio-la-florida',
  name: 'Estadio Bicentenario de La Florida',
  zones: {
    'Diamante Lateral': '#56098e',
    Diamante: '#ba6fb2',
    Platinum: '#f0913b',
    Golden: '#4a626c',
    'Movilidad Reducida': '#68d072',
    'Cancha General': '#3178eb',
    'Pacífico Centro': '#9b795b',
    'Pacífico Sur': '#4e8d48',
    'Platea Zafiro': '#ebc75e',
    'Platea Royal': '#7d8147',
    'Platea Baja': '#8664b9',
    'Tribuna Central': '#a42a30',
  },
  seatPitch: PITCH,
  aisleWidth: 1.0,
  ringLayout: 'mapped',
  rings,
  oval: OVAL,
  rowLetters: LETTERS,
  // Pacífico: gradas hasta la fila I en el lado recto; detrás, el edificio
  ringArcs: {
    tribuna: [
      { fromDeg: -180, toDeg: PACIFICO_DEGS[0] },
      { fromDeg: PACIFICO_DEGS[0], toDeg: PACIFICO_DEGS[1], lastRow: PACIFICO_LETTERS.length },
      { fromDeg: PACIFICO_DEGS[1], toDeg: 0 },
      { fromDeg: 0, toDeg: 180 },
    ],
  },
  aisles: { tribuna: [...standAisles(1, ANDES), ...standAisles(-1, PACIFICO)] },
  pista: {
    radius: OVAL.straightX + FRONT,
    frontZ: STAGE_FRONT,
    firstRowZ: DIAMANTE_Z,
    rowDepth: ROW,
    centerAisle: 0,
    outline: ovalOutline(OVAL, FRONT),
    columns: COLUMNS.map(([first, last, x]) => ({ first, last, x: (x - X0) / UNITS })),
  },
  wallRadius: rowR(ROWS) + 0.8,
  wallSides: 0,
  wallHeight: ring.firstRowFloor + ROWS * ring.rowRise + 1.2,
  roof: { kind: 'open' },
  // Techo de membrana sobre Andes y Pacífico, de la última fila hasta sobre la fila B. Alturas estimadas.
  standRoofs: ([1, -1] as const).map((side) => ({
    side,
    inner: OVAL.straightX + rowR(2),
    outer: OVAL.straightX + rowR(ROWS) + 0.8 + (side === -1 ? GLASS_DEPTH : 0),
    zFrom: -OVAL.straight,
    zTo: OVAL.straight,
    frontBottom: 17,
    backBottom: 15,
  })),
  // Edificio de Pacífico detrás de la fila I, con el palco de vidrio de las salas de transmisión y el
  // área VIP sobre el pasillo de esa fila. Altura del palco estimada.
  glassBoxes: [
    {
      side: -1,
      inner: PACIFICO_BACK,
      outer: OVAL.straightX + rowR(ROWS) + 0.8 + GLASS_DEPTH,
      zFrom: -OVAL.straight,
      zTo: OVAL.straight,
      bottom: ring.firstRowFloor + PACIFICO_LETTERS.length * ring.rowRise + 1,
      top: ring.firstRowFloor + PACIFICO_LETTERS.length * ring.rowRise + 4.5,
      buildingTop: 16,
    },
  ],
  // Torres en los espacios sin butacas de Golden a cada lado de la carpa (columnas 53–72 y 131–150, filas
  // J a S). Alto estimado.
  towers: [-1, 1].map((side) => ({ x: side * 18.3, z: GOLDEN_Z + 12 * ROW, width: 6, depth: 6.5, height: 12 })),
  // Carpa de la mesa de sonido: 9 × 10,2 m del selector, desde la fila L de Golden. Alto estimado.
  foh: { x: (-21 - X0) / UNITS, zFrom: GOLDEN_Z + 9.5 * ROW, width: 9, depth: 10.2, height: 5 },
  overview: { pos: [0, 95, 140], look: [0, 0, -5] },
  colors: { tier: '#77737c', wall: '#8a8590', band: '#5a5660' },
  exits: [],
  vomitories,
  // Escenario del selector: 28 m de ancho y 16,6 m de fondo, con un ala de 8 m a cada lado.
  stage: {
    frontZ: STAGE_FRONT,
    backZ: STAGE_BACK,
    frontWidth: 28,
    backWidth: 28,
    height: 2,
    structure: { roofWidth: 28, roofHeight: 18, wingWidth: 8, screen: [7, 10] },
  },
  sectors: [
    ...cancha,
    movilidad,
    { kind: 'floor', id: 'cancha-general', label: 'Cancha General', spacing: 1, zFrom: GOLDEN_Z + 18 * ROW + 1.5, estimated: true },
    ...pacificoSectors,
    ...andesSectors,
    tribunaCentral,
  ],
}

/** Cancha completa de pie, con el mismo escenario y la carpa de la mesa de sonido en su lugar. */
export const estadioLaFloridaPie: Venue = {
  ...estadioLaFlorida,
  zones: { ...estadioLaFlorida.zones, Cancha: '#3178eb' },
  sectors: [
    { kind: 'floor', id: 'cancha', label: 'Cancha', spacing: 1, zFrom: STAGE_FRONT + 1.2, estimated: true },
    ...pacificoSectors,
    ...andesSectors,
    tribunaCentral,
  ],
}
