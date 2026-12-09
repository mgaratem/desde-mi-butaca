import type { BufferGeometry } from 'three'

// Recinto ovalado: cada fila de un anillo es la curva a distancia `r` de un segmento sobre el eje z,
// de largo 2·L. Los lados son rectos y los extremos, semicírculos; las filas son paralelas.
//
// Las filas se describen con el mismo ángulo de los anillos circulares (grados desde el escenario,
// positivos hacia +x), repartido a lo largo de la curva: el semicírculo del escenario va de 0° a
// 90° − s, el lado recto de 90° − s a 90° + s y el semicírculo del fondo de 90° + s a 180°.
// `s` se elige en cada radio para que un grado mida lo mismo en todo el contorno.

const toRad = (d: number) => (d * Math.PI) / 180
const toDeg = (r: number) => (r * 180) / Math.PI

/** Mitad del ángulo que ocupa cada lado recto a distancia `r`. */
const sideDeg = (L: number, r: number) => (90 * L) / (L + (r * Math.PI) / 2)

/** Metros de contorno por grado a distancia `r`. */
export const metersPerDeg = (L: number, r: number) => toRad(r) * (90 / (90 - sideDeg(L, r)))

/** Punto del contorno a distancia `r` y ángulo `deg`, con la dirección (grados) de la normal hacia afuera. */
export function ovalPoint(L: number, deg: number, r: number) {
  const s = sideDeg(L, r)
  const k = 90 / (90 - s)
  const a = Math.abs(deg)
  const sign = deg < 0 ? -1 : 1
  let x: number, z: number, normal: number
  if (a < 90 - s) {
    normal = a * k
    x = r * Math.sin(toRad(normal))
    z = -L - r * Math.cos(toRad(normal))
  } else if (a <= 90 + s) {
    normal = 90
    x = r
    z = -L + ((a - (90 - s)) / (2 * s)) * 2 * L
  } else {
    normal = 90 + (a - 90 - s) * k
    x = r * Math.sin(toRad(normal))
    z = L - r * Math.cos(toRad(normal))
  }
  return { x: sign * x, z, normal: sign * normal }
}

/**
 * Ángulo a distancia `r` del punto que queda sobre la misma normal que el punto de ángulo `deg` a
 * distancia `r0`: una línea perpendicular a las filas, como una escalera o un túnel.
 */
export function normalDeg(L: number, deg: number, r0: number, r: number) {
  const p = ovalPoint(L, deg, r0)
  const n = toRad(p.normal)
  const cx = p.x - r0 * Math.sin(n), cz = p.z + r0 * Math.cos(n)
  return ovalDeg(L, cx + r * Math.sin(n), cz - r * Math.cos(n))
}

/** Contorno completo a distancia `r`, en (x, z). */
export function ovalOutline(L: number, r: number, steps = 192): [number, number][] {
  return Array.from({ length: steps }, (_, i) => {
    const p = ovalPoint(L, -180 + (360 * i) / steps, r)
    return [p.x, p.z]
  })
}

/** Ángulo (grados) de un punto (x, z), en la convención de `ovalPoint`. */
export function ovalDeg(L: number, x: number, z: number) {
  const r = Math.hypot(x, Math.max(0, Math.abs(z) - L))
  const s = sideDeg(L, r)
  const k = 90 / (90 - s)
  let a: number
  if (Math.abs(z) <= L) a = 90 - s + ((z + L) / (2 * L)) * 2 * s
  else if (z < -L) a = toDeg(Math.atan2(Math.abs(x), -(z + L))) / k
  else a = 90 + s + (toDeg(Math.atan2(Math.abs(x), -(z - L))) - 90) / k
  return x < 0 ? -a : a
}

/**
 * Lleva una geometría dibujada para un recinto circular al óvalo: cada vértice conserva su altura,
 * su distancia al centro pasa a ser la distancia al eje y su ángulo, el ángulo de `ovalPoint`.
 */
export function warpGeometry<G extends BufferGeometry>(g: G, L: number) {
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    const q = ovalPoint(L, toDeg(Math.atan2(x, -z)), Math.hypot(x, z))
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
