import { useMemo } from 'react'
import { MeshReflectorMaterial } from '@react-three/drei'
import { BackSide, BufferGeometry, Color, Float32BufferAttribute } from 'three'
import { ringAisles, rowFloor, rowRadius } from '../venues/layout.ts'
import type { Exit, Ring } from '../venues/types.ts'
import { prism, ringBlock } from './geometry.ts'
import { exitSignTexture } from './textures.ts'
import { ringArcs, venue } from './venueData.ts'

const WALL_R = venue.wallRadius
const WALL_H = 9.2
const DOME_TOP = 20
// Esfera que pasa por el borde superior del muro y por la cima de la cúpula
const DOME_C = (DOME_TOP ** 2 - WALL_R ** 2 - WALL_H ** 2) / (2 * (DOME_TOP - WALL_H))
const DOME_R = DOME_TOP - DOME_C
const DOME_PHI = Math.acos((WALL_H - DOME_C) / DOME_R)

const glow = (hex: string, k: number) => new Color(hex).multiplyScalar(k)
const toRad = (d: number) => (d * Math.PI) / 180
const polar = (deg: number, r: number) => [r * Math.sin(toRad(deg)), -r * Math.cos(toRad(deg))] as const

const baja = venue.rings.find((r) => r.id === 'platea-baja')!
const alta = venue.rings.find((r) => r.id === 'platea-alta')!
const lastRow = (ring: Ring) =>
  Math.max(...venue.sectors.flatMap((s) => (s.kind === 'ring' && s.ring === ring.id ? s.rows.map((r) => r.row) : [])))
const frontOf = (ring: Ring) => rowRadius(ring, ring.firstRow) - ring.rowDepth / 2
const backOf = (ring: Ring) => rowRadius(ring, lastRow(ring)) + ring.rowDepth / 2
const WALKWAY_Y = alta.firstRowFloor - alta.rowRise
const CONCOURSE_Y = rowFloor(alta, lastRow(alta)) + alta.rowRise

function domeRibs() {
  const pts: number[] = []
  const push = (ph: number, th: number) =>
    pts.push(DOME_R * Math.sin(ph) * Math.cos(th), DOME_C + DOME_R * Math.cos(ph), DOME_R * Math.sin(ph) * Math.sin(th))
  for (let m = 0; m < 32; m++) {
    const th = (m / 32) * Math.PI * 2
    for (let i = 0; i < 24; i++) for (const k of [i, i + 1]) push((k / 24) * DOME_PHI, th)
  }
  for (const f of [0.35, 0.65, 0.92]) {
    for (let i = 0; i < 96; i++) for (const k of [i, i + 1]) push(f * DOME_PHI, (k / 96) * Math.PI * 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pts, 3))
  return g
}

/** Escalones de un pasillo radial: medio escalón sobre la parte trasera de cada fila. */
function aisleSteps(ring: Ring, aisleDeg: number) {
  const steps: BufferGeometry[] = []
  for (let row = ring.firstRow; row <= lastRow(ring); row++) {
    const r = rowRadius(ring, row)
    const half = (venue.aisleWidth / 2 / r) * (180 / Math.PI)
    const y = rowFloor(ring, row)
    steps.push(ringBlock(r - ring.rowDepth / 2, r + ring.rowDepth / 2, aisleDeg - half, aisleDeg + half, y + 0.01, y))
    if (row < lastRow(ring)) {
      steps.push(ringBlock(r, r + ring.rowDepth / 2, aisleDeg - half, aisleDeg + half, y + ring.rowRise / 2, y))
    }
  }
  return steps
}

/** Escalera central del fondo: sube desde la pista hasta la salida de emergencia. */
function centralStair() {
  const steps: BufferGeometry[] = []
  const from = frontOf(baja) - 0.2
  const to = venue.controlBooth.frontRadius
  const n = Math.round(WALKWAY_Y / 0.2)
  const half = 0.75
  for (let k = 0; k < n; k++) {
    const r0 = from + ((to - from) * k) / n
    const a = (half / r0) * (180 / Math.PI)
    steps.push(ringBlock(r0, to, 180 - a, 180 + a, ((k + 1) * WALKWAY_Y) / n))
  }
  return steps
}

function ExitDoor({ exit, sign }: { exit: Exit; sign: ReturnType<typeof exitSignTexture> }) {
  const [x, z] = polar(exit.deg, exit.radius - 0.03)
  const yaw = Math.atan2(-x, -z)
  const { width: w, height: h } = exit
  return (
    <group position={[x, exit.floorY, z]} rotation-y={yaw}>
      <mesh position-y={h / 2}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color="#020104" />
      </mesh>
      {[
        [0, h + 0.06, w + 0.24, 0.12],
        [-w / 2 - 0.06, h / 2, 0.12, h],
        [w / 2 + 0.06, h / 2, 0.12, h],
      ].map(([fx, fy, fw, fh], i) => (
        <mesh key={i} position={[fx, fy, 0.02]}>
          <boxGeometry args={[fw, fh, 0.06]} />
          <meshStandardMaterial color="#8d8794" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, h + 0.38, 0.05]}>
        <planeGeometry args={[0.75, 0.28]} />
        <meshBasicMaterial map={sign} color={new Color(2.2, 2.2, 2.2)} toneMapped={false} />
      </mesh>
    </group>
  )
}

export function Building() {
  const parts = useMemo(() => {
    const tiers: BufferGeometry[] = []
    const walls: BufferGeometry[] = []
    const strips: BufferGeometry[] = []
    const wood: BufferGeometry[] = []

    for (const arc of ringArcs()) {
      const ring = arc.ring === baja.id ? baja : alta
      for (let row = ring.firstRow; row <= lastRow(ring); row++) {
        const r = rowRadius(ring, row)
        tiers.push(ringBlock(r - ring.rowDepth / 2, r + ring.rowDepth / 2, arc.fromDeg, arc.toDeg, rowFloor(ring, row)))
      }
      if (ring === baja) {
        // Baranda frontal con franja de luz; muro claro con pasamanos de madera detrás de la última fila
        const front = frontOf(baja)
        const top = rowFloor(baja, baja.firstRow) + 0.55
        walls.push(ringBlock(front - 0.18, front, arc.fromDeg, arc.toDeg, top))
        strips.push(ringBlock(front - 0.2, front - 0.18, arc.fromDeg, arc.toDeg, top - 0.08, top - 0.32))
        const back = backOf(baja)
        walls.push(ringBlock(back, back + 0.2, arc.fromDeg, arc.toDeg, WALKWAY_Y + 0.95))
        wood.push(ringBlock(back - 0.03, back + 0.23, arc.fromDeg, arc.toDeg, WALKWAY_Y + 1.02, WALKWAY_Y + 0.95))
      } else {
        // Pasillo entre anillos (oculto tras el muro) y pasillo superior hasta el muro perimetral
        tiers.push(ringBlock(backOf(baja), frontOf(alta), arc.fromDeg, arc.toDeg, WALKWAY_Y))
        strips.push(ringBlock(frontOf(alta) - 0.02, frontOf(alta), arc.fromDeg, arc.toDeg, alta.firstRowFloor - 0.05, alta.firstRowFloor - 0.1))
        tiers.push(ringBlock(backOf(alta), WALL_R, arc.fromDeg, arc.toDeg, CONCOURSE_Y))
      }
    }
    for (const { ring, aisles } of ringAisles(venue)) {
      for (const a of aisles) wood.push(...aisleSteps(ring === baja.id ? baja : alta, a))
    }
    wood.push(...centralStair())

    const p = venue.pista
    const pista: [number, number][] = [[-p.radius, p.frontZ], [p.radius, p.frontZ]]
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI
      pista.push([p.radius * Math.cos(a), p.radius * Math.sin(a)])
    }
    return { tiers, walls, strips, wood, pista: prism(pista, 0.03), ribs: domeRibs() }
  }, [])

  const sign = useMemo(() => exitSignTexture(), [])
  const booth = venue.controlBooth
  const boothDepth = WALL_R - booth.frontRadius
  const balconyLights = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2)

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[WALL_R, 96]} />
        <MeshReflectorMaterial
          resolution={1024}
          blur={[300, 80]}
          mixBlur={1}
          mixStrength={6}
          roughness={0.85}
          depthScale={0.6}
          color="#0d0a14"
          metalness={0.4}
          mirror={0}
        />
      </mesh>
      <mesh geometry={parts.pista}>
        <meshStandardMaterial color="#2a1e34" roughness={0.6} metalness={0.2} />
      </mesh>
      {parts.tiers.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#2a2433" roughness={0.9} />
        </mesh>
      ))}
      {parts.walls.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#6f6878" roughness={0.8} />
        </mesh>
      ))}
      {parts.wood.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#6b4a30" roughness={0.7} />
        </mesh>
      ))}
      {parts.strips.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshBasicMaterial color={glow('#ff5fa8', 2.2)} toneMapped={false} />
        </mesh>
      ))}

      {/* Muro perimetral claro, franja beige y baranda del balcón técnico */}
      <mesh position-y={WALL_H / 2}>
        <cylinderGeometry args={[WALL_R, WALL_R, WALL_H, 96, 1, true]} />
        <meshStandardMaterial color="#6a6572" roughness={0.95} side={BackSide} />
      </mesh>
      <mesh position-y={7.7}>
        <cylinderGeometry args={[WALL_R - 1.2, WALL_R - 1.2, 1.4, 96, 1, true]} />
        <meshStandardMaterial color="#8a7f6a" roughness={0.9} side={BackSide} />
      </mesh>
      <mesh position-y={8.8}>
        <cylinderGeometry args={[WALL_R - 1.3, WALL_R - 1.3, 0.8, 96, 1, true]} />
        <meshStandardMaterial color="#141019" metalness={0.6} roughness={0.5} transparent opacity={0.7} side={BackSide} />
      </mesh>
      {balconyLights.map((a) => (
        <mesh key={a} position={[(WALL_R - 1.35) * Math.cos(a), 9.0, (WALL_R - 1.35) * Math.sin(a)]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshBasicMaterial color={glow('#7fb8ff', 4)} toneMapped={false} />
        </mesh>
      ))}

      {/* Cabina de control sobre la salida de emergencia del fondo */}
      <group rotation-y={Math.PI - toRad(booth.deg)}>
        <mesh position={[0, booth.height / 2, booth.frontRadius + boothDepth / 2]}>
          <boxGeometry args={[booth.width, booth.height, boothDepth]} />
          <meshStandardMaterial color="#3a2c26" roughness={0.8} />
        </mesh>
        <mesh position={[0, booth.height - 1.1, booth.frontRadius - 0.01]} rotation-y={Math.PI}>
          <planeGeometry args={[booth.width * 0.7, 0.7]} />
          <meshBasicMaterial color={glow('#ffcf8a', 1.4)} toneMapped={false} />
        </mesh>
      </group>
      {venue.exits.map((e) => (
        <ExitDoor key={e.id} exit={e} sign={sign} />
      ))}

      <mesh position-y={DOME_C}>
        <sphereGeometry args={[DOME_R, 96, 32, 0, Math.PI * 2, 0, DOME_PHI]} />
        <meshStandardMaterial color="#0e0a16" roughness={1} side={BackSide} />
      </mesh>
      <lineSegments geometry={parts.ribs}>
        <lineBasicMaterial color="#3b2d58" transparent opacity={0.6} />
      </lineSegments>
    </group>
  )
}
