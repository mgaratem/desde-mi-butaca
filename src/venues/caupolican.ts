import type { Ring, RingRow, RingSector, Venue } from './types.ts'

// Teatro Caupolicán, San Diego 850, Santiago.
// Fuentes:
// - Sectores y su forma: mapa de venta (Cancha, Palcos B–E, Platea Baja, Platea Alta).
// - Alturas y cantidad de filas: fotos de la sala y del tour 360 de teatrocaupolican.cl. Las graderías
//   son empinadas: unos 33° en Platea Baja y 39° en Platea Alta.
// - Planta de 12 lados: plano de arquitectura del primer nivel publicado en Bibliocad.
// Las entradas se venden por sector, sin fila ni asiento; todas las filas y butacas son estimadas.
// Medidas supuestas: 0,50 m por asiento, 0,85 m por fila; cada sector ocupa el ángulo que muestra el mapa.
// Asignación supuesta de palcos: B y C a la izquierda del público, D y E a la derecha.

const rings: Ring[] = [
  { id: 'palcos', name: 'Palcos', firstRow: 1, firstRowRadius: 10.8, rowDepth: 1.0, firstRowFloor: 0.9, rowRise: 0.4 },
  { id: 'platea-baja', name: 'Platea Baja', firstRow: 1, firstRowRadius: 12.8, rowDepth: 0.85, firstRowFloor: 2.6, rowRise: 0.55 },
  { id: 'platea-alta', name: 'Platea Alta', firstRow: 1, firstRowRadius: 22.6, rowDepth: 0.85, firstRowFloor: 10.6, rowRise: 0.7,
    walkwayFloor: 8.1 },
]
const PITCH = 0.5

/** Filas de un sector: en cada fila caben las butacas que entran en su arco, menos un margen. */
function rowsFor(ringId: string, arcDeg: number, count: number): RingRow[] {
  const ring = rings.find((r) => r.id === ringId)!
  return Array.from({ length: count }, (_, i) => {
    const radius = ring.firstRowRadius + i * ring.rowDepth
    const seats = Math.floor(((arcDeg * Math.PI) / 180) * radius / PITCH) - 1
    return { row: ring.firstRow + i, seats }
  })
}

type Block = { ring: string; label: string; detail: string; from: number; to: number; rows: number; key: string }

// Lado derecho del público; el izquierdo es su espejo.
const rightBlocks: Block[] = [
  { ring: 'platea-baja', label: 'Platea Baja', key: '1', detail: 'junto al escenario', from: 46, to: 66, rows: 10 },
  { ring: 'platea-baja', label: 'Platea Baja', key: '2', detail: 'lateral', from: 70, to: 104, rows: 10 },
  { ring: 'platea-baja', label: 'Platea Baja', key: '3', detail: 'diagonal', from: 108, to: 125, rows: 10 },
  { ring: 'platea-baja', label: 'Platea Baja', key: '4', detail: 'diagonal fondo', from: 129, to: 138, rows: 10 },
  { ring: 'platea-baja', label: 'Platea Baja', key: '5', detail: 'fondo', from: 142, to: 176, rows: 10 },
  { ring: 'platea-alta', label: 'Platea Alta', key: '1', detail: 'junto al escenario', from: 44, to: 62, rows: 10 },
  { ring: 'platea-alta', label: 'Platea Alta', key: '2', detail: 'lateral alto', from: 65, to: 84, rows: 10 },
  { ring: 'platea-alta', label: 'Platea Alta', key: '3', detail: 'lateral', from: 87, to: 106, rows: 10 },
  { ring: 'platea-alta', label: 'Platea Alta', key: '4', detail: 'lateral bajo', from: 109, to: 127, rows: 10 },
  { ring: 'platea-alta', label: 'Platea Alta', key: '5', detail: 'diagonal', from: 130, to: 148, rows: 10 },
  { ring: 'platea-alta', label: 'Platea Alta', key: '6', detail: 'fondo', from: 151, to: 169, rows: 10 },
  // Bloque central del fondo, partido en dos mitades sin pasillo entre ellas
  { ring: 'platea-alta', label: 'Platea Alta', key: '7', detail: 'fondo centro', from: 172, to: 179.5, rows: 10 },
]

const palcos: Block[] = [
  { ring: 'palcos', label: 'Palco E', key: 'e', detail: 'lateral', from: 64, to: 108, rows: 2 },
  { ring: 'palcos', label: 'Palco D', key: 'd', detail: 'diagonal', from: 116, to: 150, rows: 2 },
  { ring: 'palcos', label: 'Palco B', key: 'b', detail: 'lateral', from: -108, to: -64, rows: 2 },
  { ring: 'palcos', label: 'Palco C', key: 'c', detail: 'diagonal', from: -150, to: -116, rows: 2 },
]

const sector = (b: Block, side: 'der' | 'izq' | ''): RingSector => ({
  kind: 'ring',
  id: side ? `${b.ring}-${side}-${b.key}` : `${b.ring}-${b.key}`,
  label: b.label,
  detail: side ? `${side === 'der' ? 'derecha' : 'izquierda'}, ${b.detail}` : b.detail,
  ring: b.ring,
  fromDeg: b.from,
  toDeg: b.to,
  rows: rowsFor(b.ring, b.to - b.from, b.rows),
  estimated: true,
})

const ringSectors: RingSector[] = [
  ...palcos.map((b) => sector(b, '')),
  ...rightBlocks.flatMap((b) => [sector(b, 'der'), sector({ ...b, from: -b.to, to: -b.from }, 'izq')]),
]

export const caupolican: Venue = {
  id: 'teatro-caupolican',
  name: 'Teatro Caupolicán',
  zones: {
    Cancha: '#ff9a1f',
    'Palco B': '#ff3b4f',
    'Palco C': '#ff3b4f',
    'Palco D': '#ff3b4f',
    'Palco E': '#ff3b4f',
    'Platea Baja': '#3fd0ff',
    'Platea Alta': '#8a4dff',
  },
  seatPitch: PITCH,
  aisleWidth: 1.1,
  ringLayout: 'mapped',
  rings,
  // Cancha octogonal frente al escenario
  pista: {
    radius: 9,
    frontZ: -7.5,
    firstRowZ: -6.5,
    rowDepth: 1.5,
    centerAisle: 0,
    outline: [[-6, -7.5], [6, -7.5], [9, -4.5], [9, 4.5], [6, 7.5], [-6, 7.5], [-9, 4.5], [-9, -4.5]],
  },
  wallRadius: 31.2,
  wallSides: 12,
  wallHeight: 20,
  roof: { kind: 'flat', height: 22.5 },
  // Las fotos desde las plateas miran hacia la cancha, bajo el nivel del escenario
  focusHeight: 0,
  colors: { tier: '#3a1c22', wall: '#5e2a2e', band: '#7a3b36' },
  // Salidas según las fotos de la sala: puertas a nivel de cancha en el muro bajo la Platea Baja,
  // accesos bajo la Platea Alta desde el pasillo entre plateas y puertas del pasillo superior.
  exits: [
    { id: 'cancha-izq-escenario', deg: -56, radius: 12.37, floorY: 0, width: 2.0, height: 2.2 },
    { id: 'cancha-der-escenario', deg: 56, radius: 12.37, floorY: 0, width: 2.0, height: 2.2 },
    { id: 'cancha-izq-fondo', deg: -158, radius: 12.37, floorY: 0, width: 2.0, height: 2.2 },
    { id: 'cancha-der-fondo', deg: 158, radius: 12.37, floorY: 0, width: 2.0, height: 2.2 },
    { id: 'cancha-izq-centro', deg: -170, radius: 12.37, floorY: 0, width: 2.0, height: 2.2 },
    { id: 'cancha-der-centro', deg: 170, radius: 12.37, floorY: 0, width: 2.0, height: 2.2 },
    { id: 'pasillo-izq-lateral', deg: -75, radius: 22.17, floorY: 8.1, width: 1.8, height: 1.95 },
    { id: 'pasillo-der-lateral', deg: 75, radius: 22.17, floorY: 8.1, width: 1.8, height: 1.95 },
    { id: 'pasillo-izq-diagonal', deg: -118, radius: 22.17, floorY: 8.1, width: 1.8, height: 1.95 },
    { id: 'pasillo-der-diagonal', deg: 118, radius: 22.17, floorY: 8.1, width: 1.8, height: 1.95 },
    { id: 'pasillo-izq-fondo', deg: -160, radius: 22.17, floorY: 8.1, width: 1.8, height: 1.95 },
    { id: 'pasillo-der-fondo', deg: 160, radius: 22.17, floorY: 8.1, width: 1.8, height: 1.95 },
    { id: 'superior-izq-fondo', deg: -150, radius: 31.2, floorY: 17.6, width: 1.8, height: 2.3 },
    { id: 'superior-izq-lateral', deg: -90, radius: 31.2, floorY: 17.6, width: 1.8, height: 2.3 },
    { id: 'superior-der-lateral', deg: 90, radius: 31.2, floorY: 17.6, width: 1.8, height: 2.3 },
    { id: 'superior-der-fondo', deg: 150, radius: 31.2, floorY: 17.6, width: 1.8, height: 2.3 },
  ],
  stage: { frontZ: -7.6, backZ: -16, frontWidth: 15, backWidth: 13, height: 1.5 },
  sectors: [{ kind: 'floor', id: 'cancha', label: 'Cancha', spacing: 1.5, estimated: true }, ...ringSectors],
}
