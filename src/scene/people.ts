import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, OctahedronGeometry, SphereGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SEAT_HEIGHT } from '../venues/crowd.ts'

/** Estatura de las figuras; cada persona se escala desde ella. */
export const BASE_HEIGHT = 1.7
/** Distancia de la cadera al suelo en la figura de pie. */
const HIP = 0.86

// Blanco marca la ropa: el material la reemplaza por el color de cada persona
const CLOTHES = [1, 1, 1]
const HAIR = [0.035, 0.022, 0.016]
const SKIN = [0.42, 0.23, 0.15]

type Point = [number, number, number]

function paint(g: BufferGeometry, color: number[] | ((x: number, y: number, z: number) => number[])) {
  const flat = g.index ? g.toNonIndexed() : g
  const p = flat.getAttribute('position')
  const colors: number[] = []
  for (let i = 0; i < p.count; i++) colors.push(...(typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i)) : color))
  flat.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return flat
}

/** Tubo de `a` a `b`, para brazos y piernas. */
function limb(a: Point, b: Point, ra: number, rb: number, sides: number, color = CLOTHES) {
  const from = new Vector3(...a), to = new Vector3(...b)
  const g = new CylinderGeometry(rb, ra, from.distanceTo(to), sides, 1)
  g.translate(0, from.distanceTo(to) / 2, 0).rotateX(Math.PI / 2)
  const dir = to.clone().sub(from).normalize()
  g.rotateX(-Math.asin(dir.y)).rotateY(Math.atan2(dir.x, dir.z)).translate(...a)
  return paint(g, color)
}

/** Persona mirando hacia -z, de pie o sentada, con los brazos abajo o sosteniendo el celular en alto. */
export function personGeometry(seated: boolean, phone: boolean, detailed: boolean) {
  const lift = seated ? SEAT_HEIGHT + 0.03 - HIP : 0
  const y = (v: number) => v + lift
  const parts: BufferGeometry[] = []

  const skull = detailed ? new SphereGeometry(0.1, 12, 9) : new IcosahedronGeometry(0.1, 0)
  skull.scale(0.8, 1.2, 0.95).translate(0, y(1.58), 0)
  parts.push(paint(skull, (_, vy, vz) => (vz < -0.03 && vy < y(1.63) ? SKIN : HAIR)))

  if (!detailed) {
    // De lejos: torso y piernas en un solo volumen
    const bottom = seated ? HIP - 0.02 : 0
    parts.push(paint(new CylinderGeometry(0.2, 0.15, 1.45 - bottom, 5, 1).scale(1, 1, 0.6).translate(0, y((1.45 + bottom) / 2), 0), CLOTHES))
    if (seated) parts.push(paint(new BoxGeometry(0.34, 0.14, 0.45).translate(0, y(HIP + 0.06), -0.22), CLOTHES))
    if (phone) parts.push(limb([0, y(1.36), -0.05], [0, y(1.8), -0.3], 0.09, 0.05, 3))
    return mergeGeometries(parts)
  }

  parts.push(limb([0, y(1.4), 0], [0, y(1.52), 0], 0.055, 0.05, 8, SKIN))
  // Hombros y torso
  parts.push(paint(new SphereGeometry(0.21, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 0.56).translate(0, y(1.36), 0), CLOTHES))
  parts.push(paint(new CylinderGeometry(0.21, 0.165, 1.36 - HIP, 12, 1).scale(1, 1, 0.56).translate(0, y((1.36 + HIP) / 2), 0), CLOTHES))
  for (const s of [-1, 1]) {
    if (seated) {
      parts.push(limb([s * 0.09, y(HIP + 0.06), 0], [s * 0.11, y(HIP + 0.05), -0.45], 0.085, 0.065, 8))
      parts.push(limb([s * 0.11, y(HIP + 0.05), -0.45], [s * 0.11, 0, -0.42], 0.062, 0.045, 8))
    } else {
      parts.push(limb([s * 0.09, HIP + 0.04, 0], [s * 0.1, 0, 0], 0.085, 0.05, 8))
    }
    if (phone) {
      parts.push(limb([s * 0.2, y(1.36), 0], [s * 0.21, y(1.45), -0.27], 0.05, 0.042, 7))
      parts.push(limb([s * 0.21, y(1.45), -0.27], [s * 0.05, y(1.76), -0.32], 0.04, 0.03, 7))
      parts.push(paint(new SphereGeometry(0.042, 6, 5).translate(s * 0.05, y(1.79), -0.32), SKIN))
    } else {
      const hand: Point = seated ? [s * 0.12, y(HIP + 0.17), -0.3] : [s * 0.24, y(0.8), -0.06]
      const elbow: Point = [s * 0.25, y(1.08), 0.02]
      parts.push(limb([s * 0.2, y(1.36), 0], elbow, 0.05, 0.042, 7))
      parts.push(limb(elbow, hand, 0.04, 0.03, 7))
    }
  }
  return mergeGeometries(parts)
}

/** Silueta de 16 triángulos para la gente lejana: cuerpo y cabeza. */
export function farGeometry(seated: boolean) {
  const bottom = seated ? SEAT_HEIGHT : 0
  const top = 1.46 + (seated ? SEAT_HEIGHT + 0.03 - HIP : 0)
  const body = new CylinderGeometry(0.21, 0.17, top - bottom, 4, 1, true).rotateY(Math.PI / 4).scale(1.2, 1, 0.8)
  const head = new OctahedronGeometry(0.13, 0).scale(0.85, 1, 0.95)
  return mergeGeometries([paint(body.translate(0, (top + bottom) / 2, 0), CLOTHES), paint(head.translate(0, top + 0.11, 0), HAIR)])
}

/** Celular vertical sobre las manos de la figura con los brazos en alto, con la pantalla hacia atrás (+z). */
export function phoneGeometry(seated: boolean) {
  const lift = seated ? SEAT_HEIGHT + 0.03 - HIP : 0
  return new BoxGeometry(0.075, 0.155, 0.01).translate(0, 1.86 + lift, -0.32)
}
