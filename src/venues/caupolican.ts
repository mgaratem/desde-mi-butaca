import { BOX_STEP_RUN } from './layout.ts'
import type { BoxSector, Exit, Ring, RingRow, RingSector, Venue } from './types.ts'

// Teatro Caupolicán, San Diego 850, Santiago.
// Fuentes:
// - Sectores y su forma: mapa de venta (Cancha, Palcos B–E, Platea Baja, Platea Alta).
// - Alturas y cantidad de filas: fotos de la sala y del tour 360 de teatrocaupolican.cl. Las graderías
//   son empinadas: unos 33° en Platea Baja y 39° en Platea Alta.
// - Planta de 12 lados: plano de arquitectura del primer nivel publicado en Bibliocad.
// Las entradas se venden por sector, sin fila ni asiento; todas las filas y butacas son estimadas.
// Medidas supuestas: 0,50 m por asiento, 0,85 m por fila; cada sector ocupa el ángulo que muestra el mapa.
// Planta baja según las fotos desde el escenario: alrededor de la cancha octogonal hay palcos de tres
// filas sobre una plataforma con escalones negros al frente, cerrados por paredes de media altura. En cada esquina del octágono una escalera
// gris sube desde la cancha a una salida del muro de madera que sostiene la Platea Baja.
// Asignación supuesta de palcos: B y C a la izquierda del público, D y E a la derecha; el palco frente
// al escenario no aparece en el mapa de la ticketera.

const rings: Ring[] = [
  { id: 'platea-baja', name: 'Platea Baja', firstRow: 1, firstRowRadius: 14.4, rowDepth: 0.85, firstRowFloor: 4.4, rowRise: 0.55 },
  { id: 'platea-alta', name: 'Platea Alta', firstRow: 1, firstRowRadius: 24.0, rowDepth: 0.85, firstRowFloor: 12.4, rowRise: 0.7,
    walkwayFloor: 9.9 },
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
  ...rightBlocks.flatMap((b) => [sector(b, 'der'), sector({ ...b, from: -b.to, to: -b.from }, 'izq')]),
]

// Octágono regular de la cancha: caras cada 45°, la cara 0° da al escenario.
const CANCHA = 8.5 // apotema de la cancha
const WALL = 12.9 // apotema del muro de madera bajo la Platea Baja
const CHAMFER = 1.3 // recorte del muro en cada esquina, donde está la salida
const tan = Math.tan(Math.PI / 8)
const toRad = (d: number) => (d * Math.PI) / 180
/** Punto a distancia `d` del centro sobre la normal `deg`, desplazado `t` a lo largo de la cara. */
const facePoint = (deg: number, d: number, t: number): [number, number] => [
  d * Math.sin(toRad(deg)) + t * Math.cos(toRad(deg)),
  -d * Math.cos(toRad(deg)) + t * Math.sin(toRad(deg)),
]

const octagon = Array.from({ length: 8 }, (_, k): [number, number] => {
  const r = CANCHA / Math.cos(Math.PI / 8)
  const a = toRad(22.5 + 45 * k)
  return [r * Math.sin(a), -r * Math.cos(a)]
})

const box = (label: string, id: string, detail: string, deg: number): BoxSector => ({
  kind: 'box',
  id,
  label,
  detail,
  deg,
  front: CANCHA,
  back: WALL,
  width: 2 * (CANCHA + 3 * BOX_STEP_RUN) * tan - 2.8,
  steps: 3,
  ceiling: 4.4,
  rows: 3,
  rowDepth: 0.9,
  firstRowFloor: 0.9,
  rowRise: 0.3,
  estimated: true,
})

const boxes: BoxSector[] = [
  box('Palco B', 'palco-b', 'izquierda, lateral', -90),
  box('Palco C', 'palco-c', 'izquierda, diagonal', -135),
  box('Palco central', 'palco-central', 'frente al escenario', 180),
  box('Palco D', 'palco-d', 'derecha, diagonal', 135),
  box('Palco E', 'palco-e', 'derecha, lateral', 90),
]

// Muro de madera en las siete caras sin escenario, recortado en las esquinas
const half = WALL * tan
const faces = [45, 90, 135, 180, 225, 270, 315]
const floorWalls: NonNullable<Venue['floorWalls']> = faces.flatMap((deg, i) => {
  const from = i === 0 ? -half : -half + CHAMFER
  const to = i === faces.length - 1 ? half : half - CHAMFER
  // 2 cm bajo la primera fila de Platea Baja, que se apoya sobre este muro, para no compartir plano
  const wall = { from: facePoint(deg, WALL, from), to: facePoint(deg, WALL, to), height: 4.38, thickness: 1.3 }
  if (i === faces.length - 1) return [wall]
  const corner = { from: facePoint(deg, WALL, half - CHAMFER), to: facePoint(deg + 45, WALL, -half + CHAMFER), height: 4.38, thickness: 1.3 }
  return [wall, corner]
})

// Salida y escalera en cada esquina recortada: el centro del recorte queda en la bisectriz de la esquina
const cornerRadius = WALL / Math.cos(Math.PI / 8) - CHAMFER * Math.cos((67.5 * Math.PI) / 180)
const corners = [67.5, 112.5, 157.5, -157.5, -112.5, -67.5]
const sideName = (deg: number) => (deg > 0 ? 'der' : 'izq')
const cornerExits: Exit[] = corners.map((deg) => ({
  id: `esquina-${sideName(deg)}-${Math.abs(deg)}`,
  deg,
  radius: cornerRadius,
  floorY: 1.8,
  width: 1.8,
  height: 2.1,
}))
// Desde la esquina de la cancha hasta la puerta, a la altura del fondo de los palcos
const cornerStart = CANCHA / Math.cos(Math.PI / 8) + 0.2
const stairs = corners.map((deg) => ({ deg, radius: cornerRadius, width: 2.2, steps: 6, rise: 0.3, run: (cornerRadius - cornerStart) / 6 }))

export const caupolican: Venue = {
  id: 'teatro-caupolican',
  name: 'Teatro Caupolicán',
  zones: {
    Cancha: '#ff9a1f',
    'Palco central': '#ff3b4f',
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
    radius: CANCHA,
    frontZ: -CANCHA,
    firstRowZ: -CANCHA + 1,
    rowDepth: 1.5,
    centerAisle: 0,
    outline: octagon,
  },
  wallRadius: 33.0,
  wallSides: 12,
  wallHeight: 22,
  roof: { kind: 'flat', height: 24.5 },
  // Las fotos desde las plateas miran hacia la cancha, bajo el nivel del escenario
  focusHeight: 0,
  colors: { tier: '#3a1c22', wall: '#5e2a2e', band: '#7a3b36' },
  // Puertas según las fotos de la sala: en las esquinas de la cancha (sobre las escaleras entre palcos),
  // en las caras junto al escenario y en el pasillo superior.
  exits: [
    ...cornerExits,
    { id: 'cancha-izq-escenario', deg: -45, radius: WALL, floorY: 0, width: 2.0, height: 2.4 },
    { id: 'cancha-der-escenario', deg: 45, radius: WALL, floorY: 0, width: 2.0, height: 2.4 },
    { id: 'superior-izq-fondo', deg: -150, radius: 33.0, floorY: 19.4, width: 1.8, height: 2.3 },
    { id: 'superior-izq-lateral', deg: -90, radius: 33.0, floorY: 19.4, width: 1.8, height: 2.3 },
    { id: 'superior-der-lateral', deg: 90, radius: 33.0, floorY: 19.4, width: 1.8, height: 2.3 },
    { id: 'superior-der-fondo', deg: 150, radius: 33.0, floorY: 19.4, width: 1.8, height: 2.3 },
  ],
  // Vomitorios según el tour 360 del teatro: en Platea Baja el pozo ocupa las filas de arriba y el
  // túnel pasa bajo el pasillo; en Platea Alta ocupa las primeras filas y sale al pasillo entre plateas.
  // En ambos casos hay una escalera a cada lado del pozo. Ubicación angular según las muescas del mapa.
  vomitories: [
    { ring: 'platea-baja', deg: 180, width: 2.4, rows: 4, at: 'back' },
    { ring: 'platea-baja', deg: 127, width: 2.4, rows: 4, at: 'back' },
    { ring: 'platea-baja', deg: -127, width: 2.4, rows: 4, at: 'back' },
    { ring: 'platea-baja', deg: 106, width: 2.4, rows: 4, at: 'back' },
    { ring: 'platea-baja', deg: -106, width: 2.4, rows: 4, at: 'back' },
    { ring: 'platea-alta', deg: 75, width: 2.4, rows: 3, at: 'front' },
    { ring: 'platea-alta', deg: -75, width: 2.4, rows: 3, at: 'front' },
    { ring: 'platea-alta', deg: 118, width: 2.4, rows: 3, at: 'front' },
    { ring: 'platea-alta', deg: -118, width: 2.4, rows: 3, at: 'front' },
    { ring: 'platea-alta', deg: 160, width: 2.4, rows: 3, at: 'front' },
    { ring: 'platea-alta', deg: -160, width: 2.4, rows: 3, at: 'front' },
  ],
  floorWalls,
  stairs,
  stage: { frontZ: -CANCHA - 0.1, backZ: -17, frontWidth: 14, backWidth: 12, height: 1.5 },
  sectors: [{ kind: 'floor', id: 'cancha', label: 'Cancha', spacing: 1.5, estimated: true }, ...boxes, ...ringSectors],
}
