import { ovalOutline } from './oval.ts'
import type { BlockSector, Ring, RingRow, RingSector, Venue } from './types.ts'

// Santander Arena (ex Movistar Arena), Parque O'Higgins, Santiago, con escenario en un extremo.
// Fuentes:
// - Cancha, Platea Baja y Tribuna: selectores de asientos de venta, con números por fila.
// - Platea Alta: selector de asientos de venta, con el primer y el último número de cada fila.
// - Ángulo de cada sector y ubicación del escenario: mapa de sectores de venta, que no está a escala.
// - Medidas: modelo 3D público del recinto: cancha ovalada de 38 × 76 m,
//   cúpula de 51,5 m de altura y platea baja que parte en el borde de la cancha.
// - Fotos del recinto: platea baja sobre un muro alrededor de la cancha; el borde de la platea alta,
//   con baranda, avanza en voladizo sobre las últimas filas de la platea baja y las cubre.
// Medidas supuestas: 0,5 m por asiento, 0,9 m por fila en la cancha con pasillos de 1 m entre columnas
// y de 1,6 m entre bloques; platea baja de 0,8 m por fila entre 1,5 y 8 m de altura, platea alta de
// 0,85 m por fila entre 11,4 y 20 m; voladizo de 3,2 m sobre la platea baja, con la cara inferior a
// 10,2 m; escenario de 1,8 m de alto. La Tribuna son las dos filas detrás
// de la última fila de la Platea Alta en su sector del mapa, con la misma pendiente.

/** Mitad del largo de los lados rectos de la cancha y de cada fila. */
const STRAIGHT = 19
const PITCH = 0.5
const LETTERS = 'ABCDEFGHJKLMNPQRSTUV'

const rings: Ring[] = [
  { id: 'platea-baja', name: 'Platea Baja', firstRow: 1, firstRowRadius: 20.2, rowDepth: 0.8, firstRowFloor: 1.5, rowRise: 6.5 / 17 },
  // La Platea Alta empieza en voladizo sobre las filas Q a T de la Platea Baja
  { id: 'platea-alta', name: 'Platea Alta', firstRow: 1, firstRowRadius: 32.425, rowDepth: 0.85, firstRowFloor: 11.4, rowRise: 8.6 / 19,
    walkwayFloor: 11, overhang: { edge: 31, soffit: 10.2 } },
]

/** Números de una lista de rangos ("93-94,98-99"). */
function parse(ranges: string): number[] {
  return ranges.split(',').flatMap((part) => {
    const [a, b] = part.split('-').map(Number)
    return Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i)
  })
}

/** Filas de un sector por letra; una clave "D-K" vale para todas las filas de D a K. */
function byLetter(spec: Record<string, string>): [number, string][] {
  return Object.entries(spec).flatMap(([key, ranges]) => {
    const [from, to] = key.split('-').map((l) => LETTERS.indexOf(l) + 1)
    return Array.from({ length: (to ?? from) - from + 1 }, (_, i): [number, string] => [from + i, ranges])
  })
}

// Plateas: la numeración crece en el sentido de los ángulos, así que en cada fila baja de izquierda a
// derecha del público. Las filas que empiezan después del primer número del sector dejan vacías
// las posiciones que faltan, del lado del primer número.
function plateaRows(spec: Record<string, string>): RingRow[] {
  const rows = byLetter(spec).map(([row, r]) => ({ row, set: new Set(parse(r)) }))
  const base = Math.min(...rows.flatMap(({ set }) => [...set]))
  return rows.map(({ row, set }) => {
    const numbers: (number | null)[] = []
    for (let n = Math.max(...set); n >= base; n--) numbers.push(set.has(n) ? n : null)
    return { row, seats: set.size, numbers }
  })
}

const slug = (label: string, detail: string) => `${label}-${detail}`.toLowerCase().replaceAll(' ', '-')

const ring = (
  ringId: string,
  label: string,
  detail: string,
  [fromDeg, toDeg]: [number, number],
  rows: RingRow[],
): RingSector => ({ kind: 'ring', id: slug(label, detail), label, detail, ring: ringId, fromDeg, toDeg, rows, estimated: false })

const plateaBaja: RingSector[] = [
  ring('platea-baja', 'Platea Baja Diamante', 'Sector 1', [46.7, 61.2], plateaRows({
    C: '104-108', D: '103-108', E: '103-108', F: '102-108', G: '102-108', H: '102-108', J: '101-108', K: '101-108', L: '93-108', M: '93-109',
    N: '93-109', P: '93-110', Q: '93-110', R: '93-111', S: '93-111', T: '93-94,98-99,102-104,107-109,111',
  })),
  ring('platea-baja', 'Platea Baja Diamante', 'Sector 2', [60.1, 85.4], plateaRows({
    A: '123-135', B: '111-135', C: '111-135', D: '111-136', E: '111-136', F: '111-136', G: '111-137', H: '111-137', J: '111-137',
    K: '111-138', L: '111-138', M: '111-138', N: '111-139', P: '111-139', Q: '111-139', R: '112-140', S: '112-141',
    T: '112-113,116-119,123-126,129-133,136-140',
  })),
  ring('platea-baja', 'Platea Baja Golden', 'Sector 1', [88.6, 117.6], plateaRows({
    A: '141-148', 'B-F': '141-148,164-175', 'G-K': '141-148,163-175', L: '141-175', M: '141-175', N: '141-176', P: '141-176', Q: '141-176',
    R: '141-177', S: '142-178', T: '142,146-149,152-156,159-163,165-168,172-175,178',
  })),
  ring('platea-baja', 'Platea Baja Silver', 'Sector 1', [116, 132.7], plateaRows({
    C: '178-184', D: '178-189', E: '178-191', F: '178-192', G: '178-192', H: '178-193', J: '178-193', K: '178-194', L: '178-194',
    M: '178-195', N: '178-195', P: '178-196', Q: '178-196', R: '178-197', S: '179-199', T: '179-180,183-185,187-189,192-193,197-198',
  })),
  ring('platea-baja', 'Platea Baja Silver', 'Sector 2', [132.9, 151.7], plateaRows({
    F: '199-217', G: '199-218', H: '199-219', J: '199-220', K: '199-220', L: '199-221', M: '199-222', N: '199-223', P: '199-224',
    Q: '199-225', R: '199-226', S: '200-226', T: '200-203,206-208,210-212,215-216,220-221,223-226',
  })),
  ring('platea-baja', 'Platea Baja Silver', 'Sector 3', [-153.8, -133.1], plateaRows({
    F: '306-323', G: '306-324', H: '306-325', J: '306-326', K: '306-327', L: '306-328', M: '306-328', N: '306-330', P: '306-330',
    Q: '306-331', R: '306-332', S: '306-332', T: '306-309,312-313,317-318,320-322,325-327,329-332',
  })),
  ring('platea-baja', 'Platea Baja Silver', 'Sector 4', [-133.2, -116], plateaRows({
    C: '343-348', D: '338-348', E: '333-347', 'F-J': '333-348', K: '333-349', L: '333-349', M: '333-350', N: '333-350', P: '333-351',
    Q: '333-351', R: '333-352', S: '334-354', T: '335-336,341-342,344-346,349-351,353-354',
  })),
  ring('platea-baja', 'Platea Baja Golden', 'Sector 2', [-117.9, -102.9], plateaRows({
    'B-F': '354-366', 'G-L': '354-367', 'M-R': '354-368', S: '355-370', T: '355,358-361,365-368',
  })),
  ring('platea-baja', 'Platea Baja Golden', 'Sector 3', [-102.5, -85.4], plateaRows({
    'A-L': '369-376', 'M-R': '369-390', S: '371-390', T: '371-379,381-385,388-390',
  })),
  ring('platea-baja', 'Platea Baja Diamante', 'Sector 3', [-86, -77.5], plateaRows({
    'A-K': '391-398', L: '391-399', M: '391-398', N: '391-399', P: '391-399', Q: '391-399', R: '391-400', S: '391-402', T: '391-392,394-402',
  })),
  ring('platea-baja', 'Platea Baja Diamante', 'Sector 4', [-76.2, -58.7], plateaRows({
    A: '403-407', B: '403-416', 'C-L': '403-417', 'M-R': '403-418', S: '403-419', T: '404-407,412-415,418-419',
  })),
  ring('platea-baja', 'Platea Baja Diamante', 'Sector 5', [-61.4, -47], plateaRows({
    C: '419-423', D: '419-424', E: '419-424', F: '419-425', G: '419-425', H: '419-425', J: '419-426', K: '419-433', L: '419-434',
    M: '419-435', N: '419-435', P: '419-436', Q: '419-436', R: '419-437', S: '420-438', T: '420,422-424,427-429,431-432,436-437',
  })),
]

// Platea Alta: primer y último número de cada fila
const plateaAlta: RingSector[] = [
  [[54.6, 72.2], { 'A-D': '73-94', E: '73-95', F: '73-97', 'G-H': '73-98', J: '77-93', 'K-L': '76-94', 'M-P': '76-96', Q: '76-97', R: '87-97', S: '97', T: '80-97' }],
  [[73, 89], { A: '99-120', 'B-H': '99-121', J: '108-120', 'K-N': '106-120', 'P-Q': '99-129', 'R-S': '99-130', T: '99-131', U: '106-130', V: '99-132' }],
  [[88.5, 106.5], { A: '133-154', 'B-H': '133-155', J: '134-146', 'K-N': '133-147', 'P-Q': '133-155', 'R-T': '133-156', U: '133-148', V: '133-159' }],
  [[107.1, 125.8], { 'A-D': '161-182', E: '161-183', F: '161-185', 'G-H': '161-186', J: '162-178', 'K-L': '161-179', 'M-P': '161-181', Q: '161-186', R: '161-171', S: '161-178', T: '161-165' }],
  [[127.2, 143.6], { 'A-D': '189-208', 'E-F': '189-210', 'G-H': '189-212', J: '189-204', 'K-L': '189-206', M: '189-205', N: '189-198', P: '182-192' }],
  [[145.1, 160.6], { 'A-C': '213-232', D: '213-233', 'E-F': '213-234', 'G-H': '213-236', J: '217-236', 'K-L': '216-219' }],
  [[163.3, 179], { 'A-C': '237-256', 'D-E': '237-258', 'F-H': '237-260', J: '237-258' }],
  [[-179.2, -163.4], { 'A-B': '261-280', C: '261-281', 'D-E': '261-282', 'F-H': '261-284', J: '261-282' }],
  [[-161.2, -145.6], { 'A-C': '285-304', D: '285-305', 'E-F': '285-306', 'G-H': '285-308', J: '285-304', 'K-L': '301-304' }],
  [[-144.1, -127.8], { 'A-D': '309-328', 'E-F': '309-330', 'G-H': '309-332', J: '313-328', 'K-L': '312-329', M: '313-329', N: '321-329', P: '326-332' }],
  [[-126.7, -108.5], { 'A-D': '333-354', E: '333-355', F: '333-357', 'G-H': '333-358', J: '334-350', 'K-L': '333-351', 'M-P': '333-353', Q: '329-354', R: '344-354', S: '354', T: '336-354' }],
  [[-107.9, -91.5], { A: '359-380', 'B-H': '359-381', 'J-N': '359-371', 'P-Q': '359-381', 'R-T': '359-382', U: '367-382', V: '358-384' }],
  [[-92.2, -73.4], { A: '386-407', 'B-H': '386-408', J: '402-414', 'K-N': '400-414', 'P-Q': '386-416', 'R-S': '386-417', T: '386-418', U: '386-410', V: '385-418' }],
  [[-72.5, -53.3], { 'A-D': '419-440', E: '419-441', F: '419-443', 'G-H': '419-444', J: '419-435', 'K-L': '419-437', 'M-P': '419-439', Q: '419-440', R: '419-429', S: '419', T: '419-436' }],
].map(([deg, spec], i) => ring('platea-alta', 'Platea Alta', `Sector ${i + 1}`, deg as [number, number], plateaRows(spec as Record<string, string>)))

// Tribuna: dos filas de 40 butacas en bloques de 8, numeradas de izquierda a derecha del público,
// detrás de la última fila de la Platea Alta en su parte del mapa
function tribunaRows(first: number, rows: [number, number]): RingRow[] {
  const numbers: (number | null)[] = []
  for (let n = first; n < first + 40; n++) {
    if (n > first && (n - first) % 8 === 0) numbers.push(null)
    numbers.push(n)
  }
  return rows.map((row, i) => ({ row, seats: 40, numbers, label: 'AB'[i] }))
}

const tribuna: RingSector[] = [
  { ...ring('platea-alta', 'Tribuna', 'Sector 1', [-144.6, -114.5], tribunaRows(1, [19, 20])), group: 'Tribuna' },
  { ...ring('platea-alta', 'Tribuna', 'Sector 2', [-178.6, -145.2], tribunaRows(41, [12, 13])), group: 'Tribuna' },
]

// Cancha: cuatro grupos de filas desde el escenario, con pasillos entre ellos. Los números crecen de
// izquierda a derecha del público.
const ROW = 0.9
const BLOCK_GAP = 1.6
const POP_ROCK_Z = -27.6
const DIAMANTE_Z = POP_ROCK_Z + 10 * ROW + BLOCK_GAP
const PLATINUM_Z = DIAMANTE_Z + 16 * ROW + BLOCK_GAP
const GOLDEN_Z = PLATINUM_Z + 15 * ROW + BLOCK_GAP

function block(label: string, detail: string, firstRowZ: number, spec: Record<string, string>): BlockSector {
  return {
    kind: 'block',
    id: slug(label, detail),
    label,
    detail,
    firstRowZ,
    rows: byLetter(spec).map(([row, r]) => ({ row, numbers: parse(r) })),
    estimated: false,
  }
}

const cancha: BlockSector[] = [
  block('Pop Rock Primeras Filas', 'Sector 1', POP_ROCK_Z, { A: '13-24', B: '11-24', C: '9-24', 'D-K': '7-24' }),
  block('Pop Rock Primeras Filas', 'Sector 2', POP_ROCK_Z, { 'A-K': '25-42' }),
  block('Pop Rock Primeras Filas', 'Sector 3', POP_ROCK_Z, { A: '43-54', B: '43-56', C: '43-58', 'D-K': '43-60' }),
  block('Diamante Lateral', 'Sector 1', DIAMANTE_Z, { 'A-Q': '1-6' }),
  block('Diamante', 'Sector 1', DIAMANTE_Z, { 'A-R': '7-24' }),
  block('Diamante', 'Sector 2', DIAMANTE_Z, { 'A-R': '25-42' }),
  block('Diamante', 'Sector 3', DIAMANTE_Z, { 'A-R': '43-60' }),
  block('Diamante Lateral', 'Sector 2', DIAMANTE_Z, { 'A-R': '61-66' }),
  block('Platinum Lateral', 'Sector 1', PLATINUM_Z, { 'C-P': '1-6' }),
  block('Platinum', 'Sector 1', PLATINUM_Z, { 'A-Q': '7-24' }),
  block('Platinum', 'Sector 2', PLATINUM_Z, { 'A-Q': '25-42' }),
  block('Platinum', 'Sector 3', PLATINUM_Z, { 'A-Q': '43-60' }),
  block('Platinum Lateral', 'Sector 2', PLATINUM_Z, { 'A-D': '61-66', 'K-P': '61-66' }),
  block('Golden', 'Sector 1', GOLDEN_Z, { 'A-M': '1-6', N: '3-6', P: '3-6', Q: '5-6' }),
  block('Golden', 'Sector 2', GOLDEN_Z, { 'A-T': '7-24' }),
  block('Golden', 'Sector 3', GOLDEN_Z, { 'A-T': '43-60' }),
  block('Golden', 'Sector 4', GOLDEN_Z, { 'A-M': '61-66', N: '61-64', P: '61-64', Q: '61-62' }),
]

/** Pasillos de un anillo: a medio camino entre sectores vecinos del mapa. */
function aislesOf(sectors: RingSector[]) {
  return [1, -1].flatMap((sign) => {
    const side = sectors.filter((s) => Math.sign(s.fromDeg) === sign).sort((a, b) => a.fromDeg - b.fromDeg)
    return side.slice(1).map((s, k) => (side[k].toDeg + s.fromDeg) / 2)
  })
}

const STAGE_FRONT = -30.3

export const santanderArena: Venue = {
  id: 'santander-arena',
  name: 'Santander Arena (ex Movistar Arena)',
  zones: {
    'Pop Rock Primeras Filas': '#ecb200',
    Diamante: '#da6200',
    'Diamante Lateral': '#f39766',
    Platinum: '#cf1885',
    'Platinum Lateral': '#de6da7',
    Golden: '#d50043',
    'Platea Baja Diamante': '#91cbc7',
    'Platea Baja Golden': '#44a594',
    'Platea Baja Silver': '#2ec6ef',
    'Platea Alta': '#1052b2',
    Tribuna: '#5e1bc1',
  },
  seatPitch: PITCH,
  aisleWidth: 1.0,
  ringLayout: 'mapped',
  rings,
  rowLetters: LETTERS,
  oval: { straight: STRAIGHT },
  // La platea baja no tiene gradas detrás del escenario; las demás gradas dan la vuelta completa
  ringArcs: {
    'platea-baja': [{ fromDeg: -180, toDeg: -28 }, { fromDeg: 28, toDeg: 180 }],
    'platea-alta': [{ fromDeg: -180, toDeg: 0 }, { fromDeg: 0, toDeg: 180 }],
  },
  aisles: {
    'platea-baja': aislesOf(plateaBaja),
    'platea-alta': aislesOf(plateaAlta),
  },
  pista: {
    radius: 19.8,
    frontZ: STAGE_FRONT,
    firstRowZ: POP_ROCK_Z,
    rowDepth: ROW,
    centerAisle: 1.0,
    outline: ovalOutline(STRAIGHT, 19.8),
    columns: [
      { first: 1, last: 6, x: -18.25 },
      { first: 7, last: 24, x: -14.25 },
      { first: 25, last: 42, x: -4.25 },
      { first: 43, last: 60, x: 5.75 },
      { first: 61, last: 66, x: 15.75 },
    ],
  },
  wallRadius: 52.5,
  wallSides: 0,
  wallHeight: 24,
  roof: { kind: 'dome', top: 51.5 },
  overview: { pos: [0, 34, 50], look: [0, 0, -8] },
  colors: { tier: '#5a5560', wall: '#4a4650', band: '#3a3640' },
  exits: [],
  // Escenario del mapa de venta: 27 m de ancho y 12 m de fondo
  stage: { frontZ: STAGE_FRONT, backZ: STAGE_FRONT - 12, frontWidth: 27, backWidth: 27, height: 1.8 },
  sectors: [...cancha, ...plateaBaja, ...plateaAlta, ...tribuna],
}

// Cancha de pie con el escenario en el extremo, según el mapa de venta de esa configuración:
// Cancha VIP frente al escenario y Cancha detrás de una valla. Las plateas son las mismas butacas, con
// los nombres de sector de la configuración con butacas.
export const santanderArenaPie: Venue = {
  ...santanderArena,
  zones: { ...santanderArena.zones, 'Cancha VIP': '#df9a00', Cancha: '#c33d3d' },
  sectors: [
    { kind: 'floor', id: 'cancha-vip', label: 'Cancha VIP', spacing: 1, zFrom: STAGE_FRONT + 1.2, zTo: -9.5, estimated: true },
    { kind: 'floor', id: 'cancha', label: 'Cancha', spacing: 1, zFrom: -7.6, estimated: true },
    ...plateaBaja,
    ...plateaAlta,
    ...tribuna,
  ],
}

/** Sector con otro nombre; con `keep`, solo los números de ese rango, en las mismas posiciones. */
function relabel(s: RingSector, label: string, detail: string, keep?: [number, number]): RingSector {
  const rows = keep
    ? s.rows
        .map((r) => {
          const numbers = (r.numbers ?? []).map((n) => (n !== null && n >= keep[0] && n <= keep[1] ? n : null))
          return { ...r, numbers, seats: numbers.filter((n) => n !== null).length }
        })
        .filter((r) => r.seats > 0)
    : s.rows
  return { ...s, id: slug(label, detail), label, detail, rows }
}

const baja = (label: string, detail: string) => plateaBaja.find((s) => s.label === label && s.detail === detail)!

// Escenario a media cancha mirando al fondo, según el mapa de venta de esa configuración:
// cancha de pie detrás del escenario y solo los sectores del fondo a la venta, con la numeración de
// siempre. El escenario del mapa mide 26 m de ancho y 11 m de fondo.
export const santanderArenaCentro: Venue = {
  ...santanderArena,
  zones: {
    'Platea Baja Golden': '#50b8a7',
    'Platea Baja Silver': '#eb3473',
    Cancha: '#f3a83b',
    'Platea Alta Golden': '#71f94d',
    'Platea Alta Silver': '#86ddfb',
    Tribuna: '#bd33f6',
  },
  ringArcs: {
    'platea-baja': [{ fromDeg: -180, toDeg: 0 }, { fromDeg: 0, toDeg: 180 }],
    'platea-alta': [{ fromDeg: -180, toDeg: 0 }, { fromDeg: 0, toDeg: 180 }],
  },
  stage: { frontZ: 0.6, backZ: -10.5, frontWidth: 26, backWidth: 26, height: 1.8 },
  sectors: [
    { kind: 'floor', id: 'cancha', label: 'Cancha', spacing: 1, zFrom: 3.4, estimated: true },
    relabel(baja('Platea Baja Golden', 'Sector 1'), 'Platea Baja Golden', 'Sector 1', [163, 178]),
    relabel(baja('Platea Baja Silver', 'Sector 1'), 'Platea Baja Golden', 'Sector 2'),
    relabel(baja('Platea Baja Silver', 'Sector 4'), 'Platea Baja Golden', 'Sector 3'),
    relabel(baja('Platea Baja Golden', 'Sector 2'), 'Platea Baja Golden', 'Sector 4'),
    relabel(baja('Platea Baja Silver', 'Sector 2'), 'Platea Baja Silver', 'Sector 1'),
    relabel(baja('Platea Baja Silver', 'Sector 3'), 'Platea Baja Silver', 'Sector 2'),
    ...[3, 4, 9, 10].map((k, i) => relabel(plateaAlta[k], 'Platea Alta Golden', `Sector ${i + 1}`)),
    ...[5, 6, 7, 8].map((k, i) => relabel(plateaAlta[k], 'Platea Alta Silver', `Sector ${i + 1}`)),
    ...tribuna,
  ],
}
