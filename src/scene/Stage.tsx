import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, ConeGeometry, DoubleSide, Group, MeshStandardMaterial, MeshBasicMaterial, SpotLight } from 'three'
import { prism, trussGeometry } from './geometry.ts'
import { screenTexture, skirtTexture } from './textures.ts'
import type { Venue } from '../venues/types.ts'
import { useVenue } from './VenueContext.ts'

const BEAM_COLORS = ['#8f5bff', '#35c8ff', '#ff4fb0']
const beamGeometry = new ConeGeometry(1.1, 14, 32, 1, true).translate(0, -7, 0)
const trussMat = new MeshStandardMaterial({ color: '#2a2a33', metalness: 0.8, roughness: 0.35 })
const fixtureMat = new MeshStandardMaterial({ color: '#111116', metalness: 0.6, roughness: 0.4 })

function Truss({ length, position, rotation = [0, 0, 0] }: { length: number; position: [number, number, number]; rotation?: [number, number, number] }) {
  const geometry = useMemo(() => trussGeometry(length), [length])
  return <mesh geometry={geometry} material={trussMat} position={position} rotation={rotation} />
}

function Screen({ width, height, position, rotationY = 0, seed }: { width: number; height: number; position: [number, number, number]; rotationY?: number; seed: number }) {
  const map = useMemo(() => screenTexture(seed), [seed])
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh position-z={-0.06}>
        <boxGeometry args={[width + 0.2, height + 0.2, 0.1]} />
        <meshStandardMaterial color="#0a0a0f" />
      </mesh>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={map} color={new Color(1.5, 1.5, 1.5)} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Cabeza móvil con haz de luz; `down` cuelga del truss, si no apunta hacia arriba desde el piso. */
function MovingHead({ position, color, phase, down }: { position: [number, number, number]; color: string; phase: number; down: boolean }) {
  const beam = useRef<Group>(null)
  const material = useMemo(
    () => new MeshBasicMaterial({ color, transparent: true, opacity: 0.07, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }),
    [color],
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.5 + phase
    if (beam.current) {
      beam.current.rotation.x = (down ? 0.55 : Math.PI - 0.35) + Math.sin(t) * 0.35
      beam.current.rotation.z = Math.cos(t * 0.8) * 0.45
    }
  })
  return (
    <group position={position}>
      <mesh material={fixtureMat}>
        <boxGeometry args={[0.35, 0.35, 0.35]} />
      </mesh>
      <group ref={beam}>
        <mesh geometry={beamGeometry} material={material} />
        <mesh position-y={-0.2}>
          <sphereGeometry args={[0.09, 8, 8]} />
          <meshBasicMaterial color={new Color(color).multiplyScalar(5)} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function Spot({ position, target, angle, intensity, color }: { position: [number, number, number]; target: [number, number, number]; angle: number; intensity: number; color: string }) {
  const light = useMemo(() => {
    const l = new SpotLight(color, intensity, 30, angle, 0.6)
    l.position.set(...position)
    l.target.position.set(...target)
    return l
  }, [position, target, angle, intensity, color])
  return (
    <>
      <primitive object={light} />
      <primitive object={light.target} />
    </>
  )
}

/** Estructura de escenario de estadio: techo sobre pilares, telón con pantalla y alas con pantallas verticales. */
function StadiumRig({ s, structure }: { s: Venue['stage']; structure: NonNullable<Venue['stage']['structure']> }) {
  const { roofWidth: w, roofHeight: h, wingWidth, screen } = structure
  const front = s.frontZ - 1
  const depth = front - s.backZ
  const midZ = (front + s.backZ) / 2
  const back = h - s.height
  const wingH = h * 0.85
  const wingX = w / 2 + wingWidth / 2
  const heads = Array.from({ length: 9 }, (_, i) => -w / 2 + 2 + (i * (w - 4)) / 8)
  return (
    <group>
      <mesh position={[0, h - 0.75, midZ]}>
        <boxGeometry args={[w + 2, 1.5, depth]} />
        <meshStandardMaterial color="#1b1b22" metalness={0.5} roughness={0.5} />
      </mesh>
      {[-1, 1].flatMap((side) =>
        [front - 0.6, s.backZ + 0.6].map((z) => (
          <mesh key={`${side}${z}`} position={[side * (w / 2), h / 2, z]}>
            <boxGeometry args={[1.2, h, 1.2]} />
            <meshStandardMaterial color="#26262e" metalness={0.6} roughness={0.4} />
          </mesh>
        )),
      )}
      <mesh position={[0, s.height + back / 2, s.backZ + 0.5]}>
        <boxGeometry args={[w, back, 0.5]} />
        <meshStandardMaterial color="#0b0b10" roughness={0.9} />
      </mesh>
      <Screen width={w * 0.6} height={back * 0.5} position={[0, s.height + back * 0.45, s.backZ + 0.8]} seed={3} />
      {[-1, 1].map((side) => (
        <group key={side}>
          {/* Ala lateral: andamio cerrado en todo el fondo del escenario */}
          <mesh position={[side * wingX, wingH / 2, midZ]}>
            <boxGeometry args={[wingWidth, wingH, depth]} />
            <meshStandardMaterial color="#121218" roughness={0.8} />
          </mesh>
          <Screen width={screen[0]} height={screen[1]} position={[side * wingX, wingH - screen[1] / 2 - 1, front + 0.1]} seed={20 + side} />
          {/* Parlantes colgados del techo, junto a los pilares delanteros */}
          <mesh position={[side * (w / 2 - 2), h - 7, front + 0.5]}>
            <boxGeometry args={[1.4, 9, 1.4]} />
            <meshStandardMaterial color="#0d0d12" roughness={0.6} />
          </mesh>
        </group>
      ))}
      {heads.map((x, i) => (
        <MovingHead key={x} position={[x, h - 2, front + 0.3]} color={BEAM_COLORS[i % 3]} phase={i * 0.9} down />
      ))}
    </group>
  )
}

/** Escenario circular al centro con pasarelas diagonales y techo cuadrado con pantallas en sus cuatro caras. */
function CenterStage({ s, center }: { s: Venue['stage']; center: NonNullable<Venue['stage']['center']> }) {
  const z0 = (s.frontZ + s.backZ) / 2
  const [tx, tz] = center.arm.tip
  const len = Math.hypot(tx, tz)
  const { side, height, screen } = center.roof
  const half = side / 2
  const quadrants: [number, number][] = [[1, 1], [-1, 1], [1, -1], [-1, -1]]
  return (
    <group position-z={z0}>
      <mesh position-y={s.height / 2}>
        <cylinderGeometry args={[center.radius, center.radius, s.height, 64]} />
        <meshStandardMaterial color="#16111f" metalness={0.3} roughness={0.35} />
      </mesh>
      {quadrants.map(([sx, sz]) => {
        const yaw = Math.atan2(sx * tx, sz * tz)
        return (
          <group key={`${sx}${sz}`} rotation-y={yaw}>
            <mesh position={[0, s.height / 2, len / 2]}>
              <boxGeometry args={[center.arm.width, s.height, len]} />
              <meshStandardMaterial color="#16111f" metalness={0.3} roughness={0.35} />
            </mesh>
            <mesh position={[0, s.height / 2, center.arm.cross.at]}>
              <boxGeometry args={[center.arm.cross.width, s.height, center.arm.cross.length]} />
              <meshStandardMaterial color="#16111f" metalness={0.3} roughness={0.35} />
            </mesh>
            <MovingHead position={[0, s.height + 0.2, len - 1]} color={BEAM_COLORS[(sx + sz + 2) % 3]} phase={sx + 2 * sz} down={false} />
          </group>
        )
      })}
      {/* Pilares en las esquinas del techo */}
      {quadrants.map(([sx, sz]) => (
        <mesh key={`p${sx}${sz}`} material={trussMat} position={[sx * half, height / 2, sz * half]}>
          <boxGeometry args={[0.9, height, 0.9]} />
        </mesh>
      ))}
      <mesh material={trussMat} position-y={height + 0.6}>
        <boxGeometry args={[side + 1, 1.2, side + 1]} />
      </mesh>
      {/* Una pantalla hacia afuera en cada cara */}
      {[0, 1, 2, 3].map((i) => {
        const a = (i * Math.PI) / 2
        return (
          <Screen
            key={i}
            width={screen.width}
            height={screen.height}
            position={[Math.sin(a) * (half + 0.4), screen.bottom + screen.height / 2, Math.cos(a) * (half + 0.4)]}
            rotationY={a}
            seed={30 + i}
          />
        )
      })}
      {[-0.6, -0.2, 0.2, 0.6].flatMap((fx, i) =>
        [-0.6, 0.6].map((fz, j) => (
          <MovingHead key={`${i}${j}`} position={[fx * half, height - 0.4, fz * half]} color={BEAM_COLORS[(i + j) % 3]} phase={i * 0.9 + j} down />
        )),
      )}
      <pointLight position={[0, s.height + 6, 0]} intensity={60} color="#7a4dff" distance={30} />
    </group>
  )
}

export function Stage() {
  const s = useVenue().venue.stage
  if (s.center) return <CenterStage s={s} center={s.center} />
  return <EndStage s={s} />
}

function EndStage({ s }: { s: Venue['stage'] }) {
  const zb = s.backZ + 0.9
  const deck = useMemo(() => {
    const hf = s.frontWidth / 2, hb = s.backWidth / 2
    return prism([[-hf, s.frontZ], [hf, s.frontZ], [hb, s.backZ], [-hb, s.backZ]], s.height)
  }, [s])
  const runway = s.runway
  const skirt = useMemo(() => {
    const t = skirtTexture()
    t.repeat.set(0.12, 0.8)
    return t
  }, [])

  // Posiciones proporcionales al ancho del escenario (medidas originales para 18 m)
  const k = s.frontWidth / 18
  const hanging = [-7.5, -5, -2.5, 0, 2.5, 5, 7.5].map((x) => x * k)
  const floorHeads = [-8, -6.8, -5.6, 5.6, 6.8, 8].map((x) => x * k)
  const towerX = s.frontWidth / 2 + 1.2
  const towerZ = (s.frontZ + s.backZ) / 2

  return (
    <group>
      <mesh geometry={deck}>
        <meshStandardMaterial attach="material-0" color="#16111f" metalness={0.3} roughness={0.35} />
        <meshBasicMaterial attach="material-1" map={skirt} color={new Color(1.3, 1.3, 1.3)} toneMapped={false} />
      </mesh>
      {runway && (
        <mesh position={[0, s.height / 2, s.frontZ + runway.length / 2]}>
          <boxGeometry args={[runway.width, s.height, runway.length]} />
          <meshStandardMaterial color="#16111f" metalness={0.3} roughness={0.35} />
        </mesh>
      )}
      {runway?.platform && (
        <mesh position={[0, s.height / 2, s.frontZ + runway.platform.at]}>
          <boxGeometry args={[runway.platform.width, s.height, runway.platform.depth]} />
          <meshStandardMaterial color="#16111f" metalness={0.3} roughness={0.35} />
        </mesh>
      )}
      {/* Escalera central de acceso al escenario */}
      {!runway && [0, 1, 2, 3].map((i) => {
        const h = (s.height * (4 - i)) / 4
        return (
          <mesh key={i} position={[0, h / 2, s.frontZ + 0.3 * (i + 0.5)]}>
            <boxGeometry args={[2.6, h, 0.3]} />
            <meshStandardMaterial color="#2a2236" roughness={0.6} />
          </mesh>
        )
      })}

      {s.structure && <StadiumRig s={s} structure={s.structure} />}
      {!s.structure && (
        <>
      {/* Estructura de fondo: torres, viga superior y pantallas */}
      <Truss length={9.5} position={[-7.4 * k, s.height, zb]} />
      <Truss length={9.5} position={[7.4 * k, s.height, zb]} />
      <Truss length={14.8 * k} position={[-7.4 * k, s.height + 9.5, zb]} rotation={[0, 0, -Math.PI / 2]} />
      <Screen width={10} height={5.6} position={[0, s.height + 4.6, zb + 0.2]} seed={3} />
      <Screen width={0.8} height={5.2} position={[-5.8, s.height + 4.4, zb + 0.25]} seed={9} />
      <Screen width={0.8} height={5.2} position={[5.8, s.height + 4.4, zb + 0.25]} seed={13} />

      {/* Torres laterales con pantallas */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Truss length={7.5} position={[side * towerX, 0, towerZ]} />
          <Screen width={3.4} height={1.9} position={[side * towerX, 5.6, towerZ + 0.3]} rotationY={-side * 0.45} seed={20 + side} />
        </group>
      ))}

      {/* Truss frontal con cabezas móviles colgadas */}
      <Truss length={s.frontWidth} position={[-s.frontWidth / 2, 8.6, s.frontZ - 0.8]} rotation={[0, 0, -Math.PI / 2]} />
      {hanging.map((x, i) => (
        <MovingHead key={x} position={[x, 8.2, s.frontZ - 0.8]} color={BEAM_COLORS[i % 3]} phase={i * 0.9} down />
      ))}
        </>
      )}
      {floorHeads.map((x, i) => (
        <MovingHead key={x} position={[x, s.height + 0.2, s.frontZ - 0.6]} color={BEAM_COLORS[(i + 1) % 3]} phase={i * 1.3} down={false} />
      ))}

      <Spot position={[0, 8.4, s.frontZ - 0.5]} target={[0, s.height, -12]} angle={0.7} intensity={180} color="#b58cff" />
      <Spot position={[-6, 8.4, s.frontZ - 0.5]} target={[-3, s.height, -13]} angle={0.5} intensity={120} color="#4fc3ff" />
      <Spot position={[6, 8.4, s.frontZ - 0.5]} target={[3, s.height, -13]} angle={0.5} intensity={120} color="#ff5fb8" />
      <pointLight position={[0, s.height + 4.5, zb + 2]} intensity={40} color="#7a4dff" distance={18} />
    </group>
  )
}
