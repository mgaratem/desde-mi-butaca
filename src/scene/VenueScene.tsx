import { useLayoutEffect, useRef, type ComponentRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { PerspectiveCamera, Vector3 } from 'three'
import type { Seat, Venue } from '../venues/types.ts'
import { Building } from './Building.tsx'
import { Seats } from './Seats.tsx'
import { Stage } from './Stage.tsx'
import { useVenue } from './VenueContext.ts'

// Altura de los ojos sobre el piso: persona sentada o de pie
const EYE_SEATED = 1.15
const EYE_STANDING = 1.6

function eyeOf(seat: Seat) {
  return new Vector3(seat.x, seat.floorY + (seat.standing ? EYE_STANDING : EYE_SEATED), seat.z)
}

type OrbitControlsImpl = ComponentRef<typeof OrbitControls>

interface Pose {
  pos: Vector3
  look: Vector3
  fov: number
}

/**
 * Vista general proporcional al tamaño del recinto (34 y 40 m para un muro de 24,6 m de radio).
 * En pantallas verticales la cámara abre el ángulo y se aleja un poco para que quepa el ancho del recinto.
 */
function overviewOf(venue: Venue, aspect: number): Pose {
  const narrow = Math.min(1, Math.max(0, (1.1 - aspect) / 0.65))
  const k = (venue.wallRadius / 24.6) * (1 + 0.3 * narrow)
  return { pos: new Vector3(0, 34 * k, 40 * k), look: new Vector3(0, 1.5, -3), fov: 45 + 20 * narrow }
}

// De pie en la cancha se mira el escenario a la altura de siempre; `focusHeight` aplica a las butacas
function stageFocus(venue: Venue, seat: Seat) {
  const h = seat.standing ? 2.5 : (venue.focusHeight ?? 2.5)
  return new Vector3(0, venue.stage.height + h, (venue.stage.frontZ + venue.stage.backZ) / 2)
}
const DURATION = 1.6 // segundos de la transición de cámara
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

function seatPose(venue: Venue, seat: Seat): Pose {
  return { pos: eyeOf(seat), look: stageFocus(venue, seat), fov: 60 }
}

/** Ajusta los controles al modo: órbita libre en la vista general, mirar alrededor desde el asiento. */
function applyMode(c: OrbitControlsImpl, mode: 'overview' | 'seat' | 'moving', azimuth = 0, far = 75) {
  c.enabled = mode !== 'moving'
  c.enableDamping = mode !== 'moving'
  c.enableZoom = mode === 'overview'
  c.enablePan = mode === 'overview'
  c.rotateSpeed = mode === 'seat' ? -0.35 : 1
  c.minDistance = mode === 'overview' ? 6 : 0
  c.maxDistance = mode === 'overview' ? far : Infinity
  c.minPolarAngle = mode === 'seat' ? Math.PI * 0.2 : 0
  c.maxPolarAngle = mode === 'overview' ? Math.PI * 0.47 : mode === 'seat' ? Math.PI * 0.75 : Math.PI
  c.minAzimuthAngle = mode === 'seat' ? azimuth - 1.9 : -Infinity
  c.maxAzimuthAngle = mode === 'seat' ? azimuth + 1.9 : Infinity
}

/** Cámara con transición suave entre la vista general y los ojos del espectador. */
function CameraRig({ mode, seat }: { mode: 'overview' | 'seat'; seat: Seat | null }) {
  const get = useThree((s) => s.get)
  const { venue } = useVenue()
  const aspect = useThree((s) => s.size.width / s.size.height)
  const OVERVIEW = overviewOf(venue, aspect)
  const far = OVERVIEW.pos.length() * 1.4
  const controls = useRef<OrbitControlsImpl>(null)
  const anim = useRef<{ from: Pose; to: Pose; t: number } | null>(null)
  const savedOverview = useRef<Pose>(OVERVIEW)
  const current = useRef<'overview' | 'seat' | null>(null)

  useLayoutEffect(() => {
    const camera = get().camera as PerspectiveCamera
    const c = controls.current!
    if (current.current === null) {
      camera.position.copy(OVERVIEW.pos)
      camera.fov = OVERVIEW.fov
      camera.updateProjectionMatrix()
      c.target.copy(OVERVIEW.look)
      applyMode(c, 'overview', 0, far)
      current.current = 'overview'
      // Con un asiento en el link, la cámara parte en la vista general y se acerca a él
      if (mode === 'overview') return
    }
    if (current.current === 'overview' && !anim.current) {
      savedOverview.current = { pos: camera.position.clone(), look: c.target.clone(), fov: camera.fov }
    }
    const dir = c.target.clone().sub(camera.position).normalize()
    const from: Pose = { pos: camera.position.clone(), look: camera.position.clone().addScaledVector(dir, 20), fov: camera.fov }
    const to = mode === 'seat' && seat ? seatPose(venue, seat) : savedOverview.current
    anim.current = { from, to, t: 0 }
    current.current = mode
    applyMode(c, 'moving')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [get, mode, seat])

  useFrame(({ camera }, dt) => {
    const a = anim.current
    const c = controls.current
    if (!a || !c) return
    a.t = Math.min(1, a.t + dt / DURATION)
    const k = ease(a.t)
    const cam = camera as PerspectiveCamera
    cam.position.lerpVectors(a.from.pos, a.to.pos, k)
    const look = a.from.look.clone().lerp(a.to.look, k)
    c.target.copy(look)
    cam.lookAt(look)
    cam.fov = a.from.fov + (a.to.fov - a.from.fov) * k
    cam.updateProjectionMatrix()
    if (a.t >= 1) {
      anim.current = null
      if (current.current === 'seat') {
        const dir = a.to.look.clone().sub(a.to.pos).normalize()
        c.target.copy(a.to.pos).addScaledVector(dir, 0.05)
        applyMode(c, 'seat', Math.atan2(-dir.x, -dir.z))
      } else {
        applyMode(c, 'overview', 0, far)
      }
    }
  })

  return <OrbitControls ref={controls} makeDefault />
}

interface Props {
  selected: Seat | null
  hovered: Seat | null
  view: 'overview' | 'seat'
  onHover: (seat: Seat | null) => void
  onSelect: (seat: Seat) => void
}

export function VenueScene({ selected, hovered, view, onHover, onSelect }: Props) {
  const { venue } = useVenue()
  return (
    <Canvas dpr={[1, 2]} gl={{ antialias: true, logarithmicDepthBuffer: true }} camera={{ near: 0.05, far: 250 }}>
      <color attach="background" args={['#07040d']} />
      <fogExp2 attach="fog" args={['#0b0614', (0.012 * 24.6) / venue.wallRadius]} />
      <ambientLight intensity={0.35} color="#8a7bb0" />
      <hemisphereLight args={['#6d5bd0', '#120a1c', 0.5]} />
      <pointLight position={[0, 15, 6]} intensity={120} color="#c9b8ff" distance={40} />

      <Building />
      <Stage />
      <Seats
        selectedId={selected?.id ?? null}
        hoveredId={hovered?.id ?? null}
        interactive={view === 'overview'}
        onHover={onHover}
        onSelect={onSelect}
      />

      <CameraRig mode={view} seat={selected} />

      <EffectComposer>
        <Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.75} luminanceSmoothing={0.2} />
      </EffectComposer>
    </Canvas>
  )
}
