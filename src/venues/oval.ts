import type { BufferGeometry } from 'three'

// Recinto ovalado: cada fila de un anillo es la curva a distancia `r` de un rectángulo centrado, de
// 2·W en x por 2·L en z (`straightX` y `straight`). Con W = 0 el rectángulo es un segmento sobre el eje
// z: lados rectos y extremos semicirculares. Con W > 0 los cuatro lados son rectos y las esquinas,
// cuartos de círculo.
//
// Las filas se describen con el mismo ángulo de los anillos circulares (grados desde el escenario,
// positivos hacia +x), repartido a lo largo de la curva en proporción a la distancia recorrida desde
// el eje −z: un grado mide lo mismo en todo el contorno.

const toRad = (d: number) => (d * Math.PI) / 180
const toDeg = (r: number) => (r * 180) / Math.PI

/** Mitad del largo (z) y del ancho (x) del rectángulo, o solo el largo si es un número. */
export type OvalShape = number | { straight: number; straightX?: number }

const dims = (o: OvalShape): [number, number] => (typeof o === 'number' ? [o, 0] : [o.straight, o.straightX ?? 0])

/** Metros de contorno por grado a distancia `r`. */
export const metersPerDeg = (o: OvalShape, r: number) => {
  const [L, W] = dims(o)
  return (2 * W + 2 * L + Math.PI * r) / 180
}

/** Punto del contorno a distancia `r` y ángulo `deg`, con la dirección (grados) de la normal hacia afuera. */
export function ovalPoint(o: OvalShape, deg: number, r: number) {
  const [L, W] = dims(o)
  const d = deg > 180 ? deg - 360 : deg < -180 ? deg + 360 : deg
  const sign = d < 0 ? -1 : 1
  // Distancia recorrida desde el eje −z, por tramos: lado del escenario, esquina, lado largo, esquina, fondo
  let s = Math.abs(d) * metersPerDeg(o, r)
  const quarter = (Math.PI * r) / 2
  let x: number, z: number, normal: number
  if (s <= W) {
    normal = 0
    x = s
    z = -L - r
  } else if ((s -= W) <= quarter) {
    const t = r > 0 ? s / r : 0
    normal = (t * 180) / Math.PI
    x = W + r * Math.sin(t)
    z = -L - r * Math.cos(t)
  } else if ((s -= quarter) <= 2 * L) {
    normal = 90
    x = W + r
    z = -L + s
  } else if ((s -= 2 * L) <= quarter) {
    const t = Math.PI / 2 + (r > 0 ? s / r : 0)
    normal = (t * 180) / Math.PI
    x = W + r * Math.sin(t)
    z = L - r * Math.cos(t)
  } else {
    s -= quarter
    normal = 180
    x = Math.max(0, W - s)
    z = L + r
  }
  return { x: sign * x, z, normal: sign * normal }
}

/**
 * Ángulo a distancia `r` del punto que queda sobre la misma normal que el punto de ángulo `deg` a
 * distancia `r0`: una línea perpendicular a las filas, como una escalera o un túnel.
 */
export function normalDeg(o: OvalShape, deg: number, r0: number, r: number) {
  const p = ovalPoint(o, deg, r0)
  const n = toRad(p.normal)
  const cx = p.x - r0 * Math.sin(n), cz = p.z + r0 * Math.cos(n)
  return ovalDeg(o, cx + r * Math.sin(n), cz - r * Math.cos(n))
}

/** Contorno completo a distancia `r`, en (x, z). */
export function ovalOutline(o: OvalShape, r: number, steps = 192): [number, number][] {
  return Array.from({ length: steps }, (_, i) => {
    const p = ovalPoint(o, -180 + (360 * i) / steps, r)
    return [p.x, p.z]
  })
}

/** Ángulo (grados) de un punto (x, z), en la convención de `ovalPoint`. */
export function ovalDeg(o: OvalShape, x: number, z: number) {
  const [L, W] = dims(o)
  const ax = Math.abs(x)
  const dx = Math.max(0, ax - W), dz = Math.max(0, Math.abs(z) - L)
  const r = Math.hypot(dx, dz)
  const quarter = (Math.PI * r) / 2
  let s: number
  if (z < -L && ax <= W) s = ax
  else if (z < -L) s = W + r * Math.atan2(ax - W, -(z + L))
  else if (z <= L) s = W + quarter + (z + L)
  else if (ax > W) s = W + quarter + 2 * L + r * (Math.atan2(ax - W, -(z - L)) - Math.PI / 2)
  else s = W + 2 * quarter + 2 * L + (W - ax)
  const a = s / metersPerDeg(o, r)
  return x < 0 ? -a : a
}

/**
 * Lleva una geometría dibujada para un recinto circular al óvalo: cada vértice conserva su altura,
 * su distancia al centro pasa a ser la distancia al eje y su ángulo, el ángulo de `ovalPoint`.
 */
export function warpGeometry<G extends BufferGeometry>(g: G, o: OvalShape) {
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    const q = ovalPoint(o, toDeg(Math.atan2(x, -z)), Math.hypot(x, z))
    p.setXYZ(i, q.x, p.getY(i), q.z)
  }
  p.needsUpdate = true
  const n = g.getAttribute('normal')
  if (n) {
    g.computeVertexNormals()
    // Los triángulos de área nula quedan con normal de largo cero, que da NaN en el sombreado
    for (let i = 0; i < n.count; i++) if (!n.getX(i) && !n.getY(i) && !n.getZ(i)) n.setXYZ(i, 0, 1, 0)
  }
  return g
}
