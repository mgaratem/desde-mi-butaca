import { useMemo } from 'react'
import { MeshReflectorMaterial } from '@react-three/drei'
import { BackSide, BufferGeometry, Color, Float32BufferAttribute } from 'three'
import { pistaOutline, ringAisles, rowFloor, rowRadius } from '../venues/layout.ts'
import type { Exit, Ring, Seat, Venue } from '../venues/types.ts'
import { prism, ringBlock } from './geometry.ts'
import { exitSignTexture } from './textures.ts'
import { useVenue } from './VenueContext.ts'

const glow = (hex: string, k: number) => new Color(hex).multiplyScalar(k)
const toRad = (d: number) => (d * Math.PI) / 180
const polar = (deg: number, r: number) => [r * Math.sin(toRad(deg)), -r * Math.cos(toRad(deg))] as const

const lastRow = (venue: Venue, ring: Ring) =>
  Math.max(...venue.sectors.flatMap((s) => (s.kind === 'ring' && s.ring === ring.id ? s.rows.map((r) => r.row) : [])))
const frontOf = (ring: Ring) => rowRadius(ring, ring.firstRow) - ring.rowDepth / 2
const backOf = (venue: Venue, ring: Ring) => rowRadius(ring, lastRow(venue, ring)) + ring.rowDepth / 2
/** Piso del pasillo que da acceso a la primera fila del anillo. */
const walkwayOf = (ring: Ring) => ring.walkwayFloor ?? ring.firstRowFloor - ring.rowRise

/** Arco que ocupan los asientos de un anillo en cada lado, con margen para los extremos de las filas. */
function ringArcs(seats: Seat[], venue: Venue, ring: Ring) {
  const ids = new Set(venue.sectors.filter((s) => s.kind === 'ring' && s.ring === ring.id).map((s) => s.id))
  return [-1, 1].flatMap((sign) => {
    const angles = seats
      .filter((s) => ids.has(s.sectorId) && Math.sign(s.x) === sign)
      .map((s) => (Math.atan2(s.x, -s.z) * 180) / Math.PI)
    return angles.length ? [{ fromDeg: Math.min(...angles) - 1.5, toDeg: Math.max(...angles) + 1.5 }] : []
  })
}

function domeRibs(r: number, c: number, phi: number) {
  const pts: number[] = []
  const push = (ph: number, th: number) => pts.push(r * Math.sin(ph) * Math.cos(th), c + r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th))
  for (let m = 0; m < 32; m++) {
    const th = (m / 32) * Math.PI * 2
    for (let i = 0; i < 24; i++) for (const k of [i, i + 1]) push((k / 24) * phi, th)
  }
  for (const f of [0.35, 0.65, 0.92]) {
    for (let i = 0; i < 96; i++) for (const k of [i, i + 1]) push(f * phi, (k / 96) * Math.PI * 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pts, 3))
  return g
}

/** Reticulado del techo plano: vigas paralelas en ambas direcciones. */
function roofGrid(size: number, y: number, step: number) {
  const pts: number[] = []
  for (let v = -size; v <= size; v += step) pts.push(v, y, -size, v, y, size, -size, y, v, size, y, v)
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pts, 3))
  return g
}

/** Escalones de un pasillo radial: medio escalón sobre la parte trasera de cada fila. */
function aisleSteps(venue: Venue, ring: Ring, aisleDeg: number) {
  const steps: BufferGeometry[] = []
  const last = lastRow(venue, ring)
  for (let row = ring.firstRow; row <= last; row++) {
    const r = rowRadius(ring, row)
    const half = (venue.aisleWidth / 2 / r) * (180 / Math.PI)
    const y = rowFloor(ring, row)
    steps.push(ringBlock(r - ring.rowDepth / 2, r + ring.rowDepth / 2, aisleDeg - half, aisleDeg + half, y + 0.01, y))
    if (row < last) steps.push(ringBlock(r, r + ring.rowDepth / 2, aisleDeg - half, aisleDeg + half, y + ring.rowRise / 2, y))
  }
  return steps
}

/** Escalera central del fondo: sube desde la pista hasta la salida bajo la cabina. */
function centralStair(first: Ring, to: number, height: number) {
  const steps: BufferGeometry[] = []
  const from = frontOf(first) - 0.2
  const n = Math.round(height / 0.2)
  for (let k = 0; k < n; k++) {
    const r0 = from + ((to - from) * k) / n
    const a = (0.75 / r0) * (180 / Math.PI)
    steps.push(ringBlock(r0, to, 180 - a, 180 + a, ((k + 1) * height) / n))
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
  const { venue, seats } = useVenue()
  const WALL_R = venue.wallRadius
  const WALL_H = venue.wallHeight
  // Muro poligonal: el radio del cilindro es el de las esquinas, así las caras quedan a WALL_R
  const sides = venue.wallSides || 96
  const cornerR = venue.wallSides ? WALL_R / Math.cos(Math.PI / sides) : WALL_R
  const thetaStart = venue.wallSides ? Math.PI / sides : 0

  const parts = useMemo(() => {
    const tiers: BufferGeometry[] = []
    const walls: BufferGeometry[] = []
    const strips: BufferGeometry[] = []
    const wood: BufferGeometry[] = []
    const rings = [...venue.rings].sort((a, b) => a.firstRowRadius - b.firstRowRadius)

    rings.forEach((ring, i) => {
      const last = lastRow(venue, ring)
      const next = rings[i + 1]
      for (const arc of ringArcs(seats, venue, ring)) {
        for (let row = ring.firstRow; row <= last; row++) {
          const r = rowRadius(ring, row)
          tiers.push(ringBlock(r - ring.rowDepth / 2, r + ring.rowDepth / 2, arc.fromDeg, arc.toDeg, rowFloor(ring, row)))
        }
        const front = frontOf(ring)
        if (i === 0) {
          // Baranda frontal con franja de luz
          const top = ring.firstRowFloor + 0.55
          walls.push(ringBlock(front - 0.18, front, arc.fromDeg, arc.toDeg, top))
          strips.push(ringBlock(front - 0.2, front - 0.18, arc.fromDeg, arc.toDeg, top - 0.08, top - 0.32))
        } else {
          // Pasillo de acceso desde el anillo anterior y borde iluminado
          tiers.push(ringBlock(backOf(venue, rings[i - 1]), front, arc.fromDeg, arc.toDeg, walkwayOf(ring)))
          strips.push(ringBlock(front - 0.02, front, arc.fromDeg, arc.toDeg, ring.firstRowFloor - 0.05, ring.firstRowFloor - 0.1))
        }
        const back = backOf(venue, ring)
        if (next) {
          // Muro claro con pasamanos de madera detrás de la última fila
          const top = walkwayOf(next) + 0.95
          walls.push(ringBlock(back, back + 0.2, arc.fromDeg, arc.toDeg, top))
          wood.push(ringBlock(back - 0.03, back + 0.23, arc.fromDeg, arc.toDeg, top + 0.07, top))
        } else {
          // Pasillo superior hasta el muro perimetral
          tiers.push(ringBlock(back, cornerR, arc.fromDeg, arc.toDeg, rowFloor(ring, last) + ring.rowRise))
        }
      }
    })
    for (const { ring, aisles } of ringAisles(venue)) {
      for (const a of aisles) wood.push(...aisleSteps(venue, venue.rings.find((r) => r.id === ring)!, a))
    }
    if (venue.controlBooth) wood.push(...centralStair(rings[0], venue.controlBooth.frontRadius, walkwayOf(rings[1] ?? rings[0])))

    let roof: { kind: 'dome'; ribs: BufferGeometry; r: number; c: number; phi: number } | { kind: 'flat'; grid: BufferGeometry; y: number }
    if (venue.roof.kind === 'dome') {
      const top = venue.roof.top
      // Esfera que pasa por el borde superior del muro y por la cima de la cúpula
      const c = (top ** 2 - WALL_R ** 2 - WALL_H ** 2) / (2 * (top - WALL_H))
      const r = top - c
      const phi = Math.acos((WALL_H - c) / r)
      roof = { kind: 'dome', ribs: domeRibs(r, c, phi), r, c, phi }
    } else {
      roof = { kind: 'flat', grid: roofGrid(cornerR, venue.roof.height - 0.05, 3), y: venue.roof.height }
    }
    return { tiers, walls, strips, wood, pista: prism(pistaOutline(venue), 0.03), roof }
  }, [venue, seats, WALL_R, WALL_H, cornerR])

  const sign = useMemo(() => exitSignTexture(), [])
  const booth = venue.controlBooth
  const balconyLights = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2)
  const { roof } = parts

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[cornerR, sides, thetaStart]} />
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
          <meshStandardMaterial color={venue.colors.tier} roughness={0.9} />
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

      {/* Muro perimetral, franja superior y baranda del balcón técnico */}
      <mesh position-y={WALL_H / 2}>
        <cylinderGeometry args={[cornerR, cornerR, WALL_H, sides, 1, true, thetaStart]} />
        <meshStandardMaterial color={venue.colors.wall} roughness={0.95} side={BackSide} />
      </mesh>
      <mesh position-y={WALL_H - 1.5}>
        <cylinderGeometry args={[cornerR - 1.2, cornerR - 1.2, 1.4, sides, 1, true, thetaStart]} />
        <meshStandardMaterial color={venue.colors.band} roughness={0.9} side={BackSide} />
      </mesh>
      <mesh position-y={WALL_H - 0.4}>
        <cylinderGeometry args={[cornerR - 1.3, cornerR - 1.3, 0.8, sides, 1, true, thetaStart]} />
        <meshStandardMaterial color="#141019" metalness={0.6} roughness={0.5} transparent opacity={0.7} side={BackSide} />
      </mesh>
      {balconyLights.map((a) => (
        <mesh key={a} position={[(WALL_R - 1.35) * Math.cos(a), WALL_H - 0.2, (WALL_R - 1.35) * Math.sin(a)]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshBasicMaterial color={glow('#7fb8ff', 4)} toneMapped={false} />
        </mesh>
      ))}

      {/* Cabina de control sobre la salida de emergencia del fondo */}
      {booth && (
        <group rotation-y={Math.PI - toRad(booth.deg)}>
          <mesh position={[0, booth.height / 2, booth.frontRadius + (WALL_R - booth.frontRadius) / 2]}>
            <boxGeometry args={[booth.width, booth.height, WALL_R - booth.frontRadius]} />
            <meshStandardMaterial color="#3a2c26" roughness={0.8} />
          </mesh>
          <mesh position={[0, booth.height - 1.1, booth.frontRadius - 0.01]} rotation-y={Math.PI}>
            <planeGeometry args={[booth.width * 0.7, 0.7]} />
            <meshBasicMaterial color={glow('#ffcf8a', 1.4)} toneMapped={false} />
          </mesh>
        </group>
      )}
      {venue.exits.map((e) => (
        <ExitDoor key={e.id} exit={e} sign={sign} />
      ))}

      {roof.kind === 'dome' ? (
        <>
          <mesh position-y={roof.c}>
            <sphereGeometry args={[roof.r, 96, 32, 0, Math.PI * 2, 0, roof.phi]} />
            <meshStandardMaterial color="#0e0a16" roughness={1} side={BackSide} />
          </mesh>
          <lineSegments geometry={roof.ribs}>
            <lineBasicMaterial color="#3b2d58" transparent opacity={0.6} />
          </lineSegments>
        </>
      ) : (
        <>
          {/* Techo plano oscuro con reticulado de vigas; el muro sube hasta el techo */}
          <mesh position-y={roof.y} rotation-x={Math.PI / 2}>
            <circleGeometry args={[cornerR, sides, thetaStart]} />
            <meshStandardMaterial color="#0b0810" roughness={1} />
          </mesh>
          <mesh position-y={(WALL_H + roof.y) / 2}>
            <cylinderGeometry args={[cornerR, cornerR, roof.y - WALL_H, sides, 1, true, thetaStart]} />
            <meshStandardMaterial color="#120c18" roughness={1} side={BackSide} />
          </mesh>
          <lineSegments geometry={roof.grid}>
            <lineBasicMaterial color="#3b2d58" transparent opacity={0.25} />
          </lineSegments>
        </>
      )}
    </group>
  )
}
