import type { Ring, RingRow, RingSector, Venue } from './types.ts'

// Anfiteatro Quinta Vergara, Viña del Mar, en su configuración del Festival de Viña.
// Fuentes:
// - Sectores, filas y numeración de cada fila: selector de asientos de venta.
// - Ángulo de cada sector: mapa de sectores de venta. Los sectores de la platea son cuñas radiales con
//   un vértice común, que es el centro de las filas de este archivo.
// - Medidas y alturas: modelo 3D público del anfiteatro:
//   escenario, caja escénica, muro del fondo, techo anular y pendientes de platea y galería.
// - Fotos del recinto: la galería son gradas corridas de hormigón, sin butacas, con pasillos marcados en blanco.
//   El borde del pasillo de la galería sobre la platea es una baranda de malla metálica con pasamanos.
//   Galería baja y alta son una sola grada continua, sin muro entre ambas.
// Medidas supuestas: 0,75 m por fila en palcos y platea (el modelo da 0,53 m para las 53 filas, menos de
// lo que ocupa una butaca), 0,50 m por asiento; la galería empieza donde termina la platea y conserva
// el muro del fondo del modelo. La galería no se numera: gradas de 0,80 m y posiciones estimadas cada 0,50 m.

const PITCH = 0.5
const ROW = 0.75
/** Radio del borde delantero de los palcos, desde el centro de las filas. */
const PALCO_FRONT = 22.8

const rings: Ring[] = [
  // Palcos casi planos y platea de pendiente suave, con las alturas del modelo en sus extremos
  { id: 'palcos', name: 'Palcos', firstRow: 2, firstRowRadius: PALCO_FRONT + ROW / 2, rowDepth: ROW, firstRowFloor: 0.7, rowRise: 0.04 },
  { id: 'platea', name: 'Platea', firstRow: 14, firstRowRadius: PALCO_FRONT + 12 * ROW + ROW / 2, rowDepth: ROW, firstRowFloor: 1.1,
    rowRise: 0.0625 },
  // Galería: 8,1 m en el borde delantero y 21,1 m junto al muro del fondo
  { id: 'galeria-baja', name: 'Galería baja', firstRow: 1, firstRowRadius: 66.4, rowDepth: 0.8, firstRowFloor: 8.25, rowRise: 0.286,
    walkwayFloor: 8.1, bench: true, frontBarrier: 'mesh' },
  { id: 'galeria-alta', name: 'Galería alta', firstRow: 1, firstRowRadius: 82.8, rowDepth: 0.8, firstRowFloor: 14.1, rowRise: 0.286,
    walkwayFloor: 13.75, bench: true, frontBarrier: 'none' },
]

// Muro del fondo: círculo de centro y radio propios, que limita la galería
const WALL_Z = 54.3
const WALL_R = 48.9

/** Mitad del ángulo (grados, desde el eje) que cabe dentro del muro a radio `r`, con un margen. */
function insideWall(r: number) {
  const R = WALL_R - 0.6
  const c = (r * r + WALL_Z * WALL_Z - R * R) / (2 * r * WALL_Z)
  return c >= 1 ? 0 : c <= -1 ? 180 : (Math.acos(c) * 180) / Math.PI
}

// Butacas por fila: rangos de números. En cada fila la numeración baja de izquierda
// a derecha del público.
type Ranges = Record<number, string>

/** Números de una fila de izquierda a derecha, con `null` en los números que faltan. */
function numbering(ranges: string): (number | null)[] {
  const set = new Set<number>()
  for (const part of ranges.split(',')) {
    const [a, b] = part.split('-').map(Number)
    for (let n = a; n <= (b ?? a); n++) set.add(n)
  }
  const list = [...set].sort((x, y) => y - x)
  const out: (number | null)[] = []
  list.forEach((n, i) => {
    if (i > 0) for (let m = list[i - 1] - 1; m > n; m--) out.push(null)
    out.push(n)
  })
  return out
}

function ticketRows(ranges: Ranges): RingRow[] {
  return Object.entries(ranges).map(([row, r]) => {
    const numbers = numbering(r)
    return { row: Number(row), seats: numbers.filter((n) => n !== null).length, numbers }
  })
}

// Palco derecho, filas 10–12: los asientos 100–102 siguen al asiento 1, en el extremo exterior,
// donde crecen las filas anteriores del mismo palco.
function palcoDerecho(ranges: Ranges): RingRow[] {
  return Object.entries(ranges).map(([row, r]) => {
    const [main, extra] = r.split(',')
    const numbers = [...numbering(main), ...(extra ? numbering(extra).reverse() : [])]
    return { row: Number(row), seats: numbers.length, numbers }
  })
}

const sector = (
  id: string,
  label: string,
  detail: string,
  ring: string,
  [a, b]: [number, number],
  rows: RingRow[],
  estimated = false,
): RingSector => ({ kind: 'ring', id, label, detail, ring, fromDeg: 180 + a, toDeg: 180 + b, rows, estimated })

// Ángulos desde el eje del recinto, positivos hacia la izquierda del público (mapa de venta,
// promediando cada lado con su espejo)
const ticketSectors: RingSector[] = [
  sector('palco-izq', 'Palco', 'izquierdo', 'palcos', [25.15, 47.75], ticketRows({
    4: '52-63', 5: '53-68', 6: '54-71,73', 7: '55-74', 8: '56-76', 9: '57-77', 10: '58-79', 11: '59-81', 12: '60-83',
  })),
  sector('palco-central', 'Palco', 'central', 'palcos', [-22, 22], ticketRows({
    2: '22-26,39-44', 3: '21-47', 4: '22-51', 5: '22-52', 6: '22-53', 7: '22-54', 8: '22-55', 9: '22-56', 10: '22-57', 11: '22-58',
    12: '22-37,44-59',
  })),
  sector('palco-der', 'Palco', 'derecho', 'palcos', [-47.75, -25.15], palcoDerecho({
    4: '10-21', 5: '6-21', 6: '4-21', 7: '3-21', 8: '2-21', 9: '1-21', 10: '1-21,100', 11: '1-21,100-101', 12: '1-21,100-102',
  })),
  sector('preferencial-izq', 'Platea Preferencial', 'izquierda', 'platea', [8.55, 21.55], ticketRows(span(14, 39, (r) =>
    `136-${[150, 150, 151, 151, 151, 152, 152, 153, 153, 153, 154, 154, 155, 155, 155, 156, 156, 156, 157, 157, 158, 158, 159, 159, 159, 160][r - 14]}`))),
  sector('preferencial-central', 'Platea Preferencial', 'central', 'platea', [-6.7, 6.7], ticketRows({
    14: '107-121', 15: '107-121', 16: '107-122', 17: '107-122', 18: '107-122', 19: '106-122', 20: '106-122', 21: '106-123', 22: '106-123',
    23: '106-123', 24: '105-123', 25: '105-123', 26: '105-124', 27: '105-124', 28: '104-124', 29: '104-124', 30: '104-124', 31: '103-124',
    32: '103-124', 33: '103-124', 34: '103-125', 35: '103-125', 36: '103-126', 37: '103-126', 38: '102-126', 39: '102-126',
  })),
  sector('preferencial-der', 'Platea Preferencial', 'derecha', 'platea', [-21.55, -8.55], ticketRows(span(14, 39, (r) =>
    `${[82, 82, 81, 81, 81, 80, 80, 79, 79, 79, 78, 78, 77, 77, 77, 76, 76, 76, 75, 75, 74, 74, 73, 73, 73, 72][r - 14]}-96`))),
  sector('premium-izq', 'Platea Premium', 'izquierda', 'platea', [23.45, 35.6], ticketRows(span(14, 45, (r) =>
    `170-${[184, 184, 184, 185, 185, 185, 186, 186, 187, 187, 188, 188, 188, 189, 189, 190, 190, 190, 191, 191, 192, 192, 192, 193, 193, 194, 194, 194, 195, 195, 196, 196][r - 14]}`))),
  sector('premium-centro-izq', 'Platea Premium', 'centro izquierda', 'platea', [8.45, 21.55], ticketRows({
    40: '136-160', 41: '136-161', 42: '136-161', 43: '136-161',
  })),
  sector('premium-centro', 'Platea Premium', 'centro', 'platea', [-6.75, 6.75], ticketRows({
    40: '102-126', 41: '102-127', 42: '102-127', 43: '101-127',
  })),
  sector('premium-centro-der', 'Platea Premium', 'centro derecha', 'platea', [-21.55, -8.45], ticketRows({
    40: '72-96', 41: '71-96', 42: '71-96', 43: '71-96',
  })),
  sector('premium-der', 'Platea Premium', 'derecha', 'platea', [-35.6, -23.45], ticketRows(span(14, 45, (r) =>
    `${[47, 47, 47, 46, 46, 46, 45, 45, 44, 44, 43, 43, 43, 42, 42, 41, 41, 41, 40, 40, 39, 39, 39, 38, 38, 37, 37, 37, 36, 36, 35, 35][r - 14]}-61`))),
  sector('golden-izq', 'Platea Golden', 'izquierda', 'platea', [37, 54.3], ticketRows(span(19, 40, (r) =>
    `204-${[227, 227, 228, 228, 228, 228, 228, 228, 228, 228, 229, 228, 228, 228, 228, 227, 227, 227, 226, 226, 225, 225][r - 19]}`))),
  sector('golden-centro-izq', 'Platea Golden', 'centro izquierda', 'platea', [8.4, 21.6], ticketRows({
    44: '136-162', 45: '136-162', 46: '136-163', 47: '136-163', 48: '136-163', 49: '136-164', 50: '136-162', 51: '136-161', 52: '136-161',
    53: '136-156',
  })),
  sector('golden-centro', 'Platea Golden', 'centro', 'platea', [-6.85, 6.85], ticketRows({
    44: '101-127', 45: '101-127', 46: '101-127', 47: '100-127', 48: '100-128', 49: '100-128', 50: '100-128', 51: '102-127', 52: '102-128',
    53: '102-128', 54: '102-128',
  })),
  sector('golden-centro-der', 'Platea Golden', 'centro derecha', 'platea', [-21.6, -8.4], ticketRows({
    44: '70-96', 45: '70-96', 46: '69-96', 47: '69-96', 48: '69-96', 49: '68-96', 50: '69-95', 51: '69-94', 52: '69-94', 53: '74-94',
  })),
  sector('golden-der', 'Platea Golden', 'derecha', 'platea', [-54.3, -37], ticketRows(span(14, 40, (r) =>
    `${[7, 6, 6, 6, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4, 4, 3, 4, 4, 4, 4, 5, 5, 5, 6, 6, 7, 7][r - 14]}-28`))),
  sector('general-izq-ext', 'Platea General', 'izquierda exterior', 'platea', [36.95, 49.6], ticketRows({
    41: '204-225', 42: '204-224', 43: '204-222', 44: '204-221', 45: '204-220', 46: '204-219', 47: '206-218', 48: '206-212',
  })),
  sector('general-izq-int', 'Platea General', 'izquierda interior', 'platea', [23.3, 35.7], ticketRows({
    46: '170-196', 47: '170-195', 48: '170-195', 49: '170-195', 50: '172-195', 51: '172-185',
  })),
  sector('general-der-int', 'Platea General', 'derecha interior', 'platea', [-35.7, -23.3], ticketRows({
    46: '35-61', 47: '36-61', 48: '36-61', 49: '36-61', 50: '36-59', 51: '46-59',
  })),
  sector('general-der-ext', 'Platea General', 'derecha exterior', 'platea', [-49.6, -36.95], ticketRows({
    41: '7-28', 42: '8-28', 43: '10-28', 44: '11-28', 45: '12-28', 46: '13-28', 47: '14-26', 48: '18-26',
  })),
]

function span(from: number, to: number, f: (row: number) => string): Ranges {
  const out: Ranges = {}
  for (let r = from; r <= to; r++) out[r] = f(r)
  return out
}

// Galería: bloques del mapa de venta en dos bandas. Cada fila ocupa la parte de su bloque que
// queda dentro del muro, con un asiento de margen.
function galeriaRows(ringId: string, [a, b]: [number, number]): RingRow[] {
  const ring = rings.find((r) => r.id === ringId)!
  const rows: RingRow[] = []
  for (let row = 1; ; row++) {
    const r = ring.firstRowRadius + (row - 1) * ring.rowDepth
    const lim = insideWall(r + ring.rowDepth / 2)
    if (lim === 0) break
    const lo = Math.max(a, -lim), hi = Math.min(b, lim)
    const seats = Math.floor((((hi - lo) * Math.PI) / 180) * r / PITCH) - 1
    if (seats >= 2) rows.push({ row, seats, centerDeg: 180 + (lo + hi) / 2 })
    if (ringId === 'galeria-baja' && row === 19) break
  }
  return rows
}

type Block = { key: string; detail: string; deg: [number, number] }
const galeriaBlocks: Record<string, Block[]> = {
  'galeria-baja': [
    { key: 'izq-3', detail: 'izquierda lateral', deg: [34.05, 43.45] },
    { key: 'izq-2', detail: 'izquierda diagonal', deg: [20.85, 32.9] },
    { key: 'izq-1', detail: 'izquierda centro', deg: [6.1, 19.65] },
    { key: 'centro', detail: 'centro', deg: [-4.8, 4.8] },
    { key: 'der-1', detail: 'derecha centro', deg: [-19.65, -6.1] },
    { key: 'der-2', detail: 'derecha diagonal', deg: [-32.9, -20.85] },
    { key: 'der-3', detail: 'derecha lateral', deg: [-43.45, -34.05] },
  ],
  'galeria-alta': [
    { key: 'izq-2', detail: 'izquierda diagonal', deg: [20.85, 30.9] },
    { key: 'izq-1', detail: 'izquierda centro', deg: [6, 19.8] },
    { key: 'centro', detail: 'centro', deg: [-5, 5] },
    { key: 'der-1', detail: 'derecha centro', deg: [-19.8, -6] },
    { key: 'der-2', detail: 'derecha diagonal', deg: [-30.9, -20.85] },
  ],
}
const galeriaSectors: RingSector[] = Object.entries(galeriaBlocks).flatMap(([ringId, blocks]) =>
  blocks.map((b) =>
    sector(`${ringId}-${b.key}`, 'Galería', `${ringId === 'galeria-baja' ? 'baja' : 'alta'}, ${b.detail}`, ringId, b.deg, galeriaRows(ringId, b.deg), true),
  ),
)

const aisle = (degs: number[]) => degs.flatMap((d) => [180 - d, 180 + d])

// Piso frente al escenario, hasta el borde de los palcos
const pit: [number, number][] = [[-13.3, 18.3], [13.3, 18.3]]
for (let i = 0; i <= 16; i++) {
  const a = ((36 - (72 * i) / 16) * Math.PI) / 180
  pit.push([22.6 * Math.sin(a), 22.6 * Math.cos(a)])
}

export const quintaVergara: Venue = {
  id: 'quinta-vergara',
  name: 'Anfiteatro Quinta Vergara',
  zones: {
    Palco: '#ffdc95',
    'Platea Preferencial': '#22d3f0',
    'Platea Premium': '#f29ccc',
    'Platea Golden': '#c4449c',
    'Platea General': '#8f8cff',
    Galería: '#4f4de0',
  },
  seatPitch: PITCH,
  aisleWidth: 1.0,
  ringLayout: 'mapped',
  rings,
  aisles: {
    palcos: aisle([23.6]),
    platea: aisle([7.6, 22.5, 36.3]),
    'galeria-baja': aisle([5.45, 20.25, 33.5]),
    'galeria-alta': aisle([5.5, 20.4]),
  },
  pista: { radius: 22.6, frontZ: 18.3, firstRowZ: 19, rowDepth: 1, centerAisle: 0, outline: pit },
  wallRadius: 105,
  wallSides: 0,
  wallHeight: 22,
  roof: { kind: 'open' },
  openAir: {
    wallCenterZ: WALL_Z,
    wallRadius: WALL_R,
    // Altura del muro: baranda de 1 m sobre los pilares del modelo, que bajan del fondo hacia los lados
    wallTop: [[0, 21.8], [22, 21.8], [45, 21.2], [60, 19.6], [75, 17], [91, 13.9], [110, 12.5], [140, 12]],
    wallEndDeg: 140,
    // Techo anular hasta la cara exterior del muro (el modelo lo da entre 38 y 49 m del centro)
    roof: { inner: 38.4, outer: WALL_R + 0.6, bottom: 26.1, top: 29.2 },
    // Columnas en la línea del muro, detrás de la última grada, como en las fotos. Ángulos de los lados
    // (57,6° a 142,8°) según el modelo; las del fondo siguen el mismo paso de unos 14,4°.
    columns: { radius: WALL_R + 0.3, diameter: 1.0, degs: [0, 14.4, 28.8, 43.2, 57.6, 71.7, 85.4, 100.4, 120.7, 132, 142.8].flatMap((d) => (d ? [d, -d] : [d])) },
    stageHouse: {
      outline: [[0, -17], [7.8, -16.3], [15.2, -14.3], [22.2, -11.1], [28.6, -6.7], [34, -1.3], [38.5, 5], [20, 15.3]],
      thickness: 2.6,
      height: 23.1,
      opening: { z: 15.3, width: 40, height: 17.7 },
    },
  },
  overview: { pos: [0, 62, 118], look: [0, 4, 30] },
  colors: { tier: '#6f6a74', wall: '#8a858c', band: '#8a858c', palco: '#55505a' },
  exits: [],
  stage: { frontZ: 18.3, backZ: -14.4, frontWidth: 40, backWidth: 26, height: 2.7 },
  sectors: [...ticketSectors, ...galeriaSectors],
}
