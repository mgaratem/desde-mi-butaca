import type { PistaRow, RingRow, RingSector, Sector, Venue } from './types.ts'

// Teatro La Cúpula, Parque O'Higgins, Santiago.
// Fuentes:
// - Ángulos de los sectores: mapa de ubicaciones del evento (mapa referencial de la ticketera).
// - Filas y asientos de Platea Alta y pista: selector de asientos de la ticketera (evento nov. 2026).
// - Platea Baja: calculada por geometría con el ancho de asiento y los ángulos del mapa.
//   Suma 322 asientos; la configuración oficial "mixta" del teatro declara 324 sillas de ruedo.
// - Escenario: 155 m² según teatrolacupula.cl/servicios.
// - Cabina de control y salida de emergencia al fondo, al centro: foto tomada desde el escenario.
//   Por eso los sectores de fondo de Platea Alta terminan en ±174,3° en vez de ±177,8° (mapa).
// Medidas supuestas: 0,52 m por asiento, 0,90 m por fila y pasillos de 1,1 m entre sectores.
// Con la fila 5 a 19,2 m los sectores de Platea Alta caben en el arco de cada lado sin tocar la cabina.
// El mapa fija el orden de los sectores y el arco total de cada lado; los pasillos van en líneas radiales.

const r = (row: number, seats: number): RingRow => ({ row, seats })
const p = (row: number, from: number, to: number, estimated = false): PistaRow =>
  estimated ? { row, from, to, estimated } : { row, from, to }

// Lado derecho del público. El lado izquierdo es el espejo (ángulos negativos, sufijo "B").
const rightRing: Omit<RingSector, 'id' | 'label'>[] = [
  { kind: 'ring', ring: 'platea-alta', fromDeg: 74.7, toDeg: 101.5, estimated: false,
    rows: [r(5, 15), r(6, 17), r(7, 18), r(8, 19), r(9, 20)] },
  { kind: 'ring', ring: 'platea-alta', fromDeg: 103.0, toDeg: 140.3, estimated: false,
    rows: [r(5, 23), r(6, 24), r(7, 26), r(8, 28), r(9, 29)] },
  { kind: 'ring', ring: 'platea-alta', fromDeg: 142.0, toDeg: 174.3, estimated: false,
    rows: [r(5, 19), r(6, 20), r(7, 21), r(8, 23), r(9, 23)] },
  { kind: 'ring', ring: 'platea-baja', fromDeg: 69.5, toDeg: 101.7, estimated: true,
    rows: [r(1, 11), r(2, 12), r(3, 13), r(4, 14)] },
  { kind: 'ring', ring: 'platea-baja', fromDeg: 104.2, toDeg: 141.6, estimated: true,
    rows: [r(1, 13), r(2, 15), r(3, 16), r(4, 17)] },
  { kind: 'ring', ring: 'platea-baja', fromDeg: 144.2, toDeg: 176.5, estimated: true,
    rows: [r(1, 11), r(2, 12), r(3, 13), r(4, 14)] },
]

const ringNames: Record<string, string> = { 'platea-alta': 'Platea Alta', 'platea-baja': 'Platea Baja' }
const position = ['lateral', 'media', 'fondo']
// Los sectores de un mismo lado comparten nombre en la ticketera; la posición los distingue en el selector
const detail: Record<string, string> = { lateral: 'lateral', media: 'centro', fondo: 'fondo' }

const ringSectors: RingSector[] = rightRing.flatMap((s, i) => {
  const name = ringNames[s.ring]
  const pos = position[i % 3]
  return [
    { ...s, id: `${s.ring}-der-${pos}`, label: name, detail: detail[pos] },
    { ...s, id: `${s.ring}-izq-${pos}`, label: `${name} B`, detail: detail[pos], fromDeg: -s.toDeg, toDeg: -s.fromDeg },
  ]
})

// Filas de la pista por mitad; ambas mitades son simétricas en el selector.
const pistaGroups: { id: string; label: string; rows: PistaRow[]; estimated: boolean }[] = [
  { id: 'ultimate-vip', label: 'Ultimate VIP', rows: [p(1, 8, 15, true)], estimated: true },
  { id: 'super-vip', label: 'Super VIP', estimated: false,
    rows: [p(2, 8, 15), p(3, 0, 15), p(4, 0, 16), p(5, 0, 16), p(6, 0, 16), p(7, 0, 15)] },
  { id: 'vip', label: 'VIP', estimated: false, rows: [p(8, 0, 14), p(9, 0, 13), p(10, 0, 12)] },
  { id: 'golden', label: 'Golden', estimated: false, rows: [p(11, 0, 10), p(12, 0, 8), p(13, 0, 4)] },
]

const pistaSectors: Sector[] = pistaGroups.flatMap((g) => [
  { kind: 'pista', id: `${g.id}-a`, label: `${g.label} A`, side: 'right', rows: g.rows, estimated: g.estimated },
  { kind: 'pista', id: `${g.id}-b`, label: `${g.label} B`, side: 'left', rows: g.rows, estimated: g.estimated },
])

export const cupula: Venue = {
  id: 'teatro-la-cupula',
  name: 'Teatro La Cúpula',
  zones: {
    'Ultimate VIP': '#8a4dff',
    'Super VIP': '#ff8a3d',
    VIP: '#3fd49a',
    Golden: '#ff4f8b',
    'Platea Baja': '#3aa8ff',
    'Platea Alta': '#5b6cff',
  },
  seatPitch: 0.52,
  aisleWidth: 1.1,
  ringLayout: 'packed',
  rings: [
    { id: 'platea-baja', name: 'Platea Baja', firstRow: 1, firstRowRadius: 12.0, rowDepth: 0.9,
      firstRowFloor: 0.45, rowRise: 0.35 },
    { id: 'platea-alta', name: 'Platea Alta', firstRow: 5, firstRowRadius: 19.2, rowDepth: 0.9,
      firstRowFloor: 2.4, rowRise: 0.42 },
  ],
  pista: { radius: 10.0, frontZ: -8.0, firstRowZ: -4.8, rowDepth: 0.9, centerAisle: 1.2 },
  wallRadius: 24.6,
  wallSides: 0,
  wallHeight: 9.2,
  roof: { kind: 'dome', top: 20 },
  colors: { tier: '#2a2433', wall: '#6a6572', band: '#8a7f6a' },
  controlBooth: { deg: 180, width: 3.2, frontRadius: 18.75, height: 6.8 },
  // Salidas visibles en la foto desde el escenario y en el plano oficial (halls laterales y central):
  // emergencia bajo la cabina, puertas del pasillo superior alineadas con los pasillos de Platea Alta,
  // y accesos a nivel de pista junto al escenario.
  exits: [
    { id: 'emergencia-fondo', deg: 180, radius: 18.75, floorY: 1.98, width: 2.0, height: 2.3 },
    { id: 'superior-izq-fondo', deg: -142.6, radius: 24.6, floorY: 4.5, width: 1.8, height: 2.3 },
    { id: 'superior-izq-media', deg: -101.2, radius: 24.6, floorY: 4.5, width: 1.8, height: 2.3 },
    { id: 'superior-der-media', deg: 101.2, radius: 24.6, floorY: 4.5, width: 1.8, height: 2.3 },
    { id: 'superior-der-fondo', deg: 142.6, radius: 24.6, floorY: 4.5, width: 1.8, height: 2.3 },
    { id: 'pista-izq', deg: -62, radius: 24.6, floorY: 0, width: 2.4, height: 2.6 },
    { id: 'pista-der', deg: 62, radius: 24.6, floorY: 0, width: 2.4, height: 2.6 },
  ],
  stage: { frontZ: -8.0, backZ: -17.0, frontWidth: 18.0, backWidth: 16.0, height: 1.1 },
  sectors: [...pistaSectors, ...ringSectors],
}
