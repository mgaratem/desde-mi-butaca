import { useEffect, useLayoutEffect, useRef, type ComponentRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Sky } from '@react-three/drei'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { PerspectiveCamera, Vector3 } from 'three'
import { walkable } from '../venues/layout.ts'
import type { OpenAir, Seat, Venue } from '../venues/types.ts'
import type { CrowdMode } from '../venues/crowd.ts'
import { Building } from './Building.tsx'
import { Crowd } from './Crowd.tsx'
import { Seats } from './Seats.tsx'
import { Stage } from './Stage.tsx'
import { useVenue } from './VenueContext.ts'
import { walkInput } from './walk.ts'

/** Altura de los ojos sobre el piso de una persona de estatura `height`: de pie, con zapatos, o sentada. */
function eyeHeight(seat: Seat, height: number) {
  if (seat.standing) return height - 0.1
  const k = height / 1.7
  // En la grada, la grada es el asiento; en la butaca, el asiento está a 0,45 m
  return seat.bench ? 0.8 * k : 0.45 + 0.7 * k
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
  const fov = 45 + 20 * narrow
  if (venue.overview) {
    const look = new Vector3(...venue.overview.look)
    const pos = new Vector3(...venue.overview.pos).sub(look).multiplyScalar(1 + 0.3 * narrow).add(look)
    return { pos, look, fov }
  }
  const k = (venue.wallRadius / 24.6) * (1 + 0.3 * narrow)
  return { pos: new Vector3(0, 34 * k, 40 * k), look: new Vector3(0, 1.5, -3), fov }
}

// De pie en la cancha se mira el escenario a la altura de siempre; `focusHeight` aplica a las butacas
function stageFocus(venue: Venue, seat: Seat) {
  const h = seat.standing ? 2.5 : (venue.focusHeight ?? 2.5)
  return new Vector3(0, venue.stage.height + h, (venue.stage.frontZ + venue.stage.backZ) / 2)
}
const DURATION = 1.6 // segundos de la transición de cámara
const WALK_SPEED = 4 // metros por segundo
const SUN: [number, number, number] = [-80, 110, 60] // posición del sol de día al aire libre

// Teclas de la caminata: [adelante, derecha]
const WALK_KEYS: Record<string, [number, number]> = {
  ArrowUp: [1, 0], KeyW: [1, 0], ArrowDown: [-1, 0], KeyS: [-1, 0],
  ArrowRight: [0, 1], KeyD: [0, 1], ArrowLeft: [0, -1], KeyA: [0, -1],
}

/** Lleva las teclas de caminata a `walkInput` mientras `active`; no las toma dentro de un menú o campo. */
function useWalkKeys(active: boolean) {
  useEffect(() => {
    if (!active) return
    const down = new Set<string>()
    const update = () => {
      walkInput.forward = Math.sign([...down].reduce((s, k) => s + WALK_KEYS[k][0], 0))
      walkInput.right = Math.sign([...down].reduce((s, k) => s + WALK_KEYS[k][1], 0))
    }
    const onDown = (e: KeyboardEvent) => {
      if (!(e.code in WALK_KEYS) || (e.target instanceof HTMLElement && e.target.closest('select, input, textarea'))) return
      e.preventDefault()
      down.add(e.code)
      update()
    }
    const onUp = (e: KeyboardEvent) => {
      down.delete(e.code)
      update()
    }
    const clear = () => {
      down.clear()
      update()
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', clear)
      clear()
    }
  }, [active])
}
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

function seatPose(venue: Venue, seat: Seat, height: number): Pose {
  return { pos: new Vector3(seat.x, seat.floorY + eyeHeight(seat, height), seat.z), look: stageFocus(venue, seat), fov: 60 }
}

/** Ajusta los controles al modo: órbita libre en la vista general, mirar alrededor desde el asiento. */
function applyMode(c: OrbitControlsImpl, mode: 'overview' | 'seat' | 'moving', azimuth = 0, far = 75) {
  c.enabled = mode !== 'moving'
  c.enableDamping = mode !== 'moving'
  c.enableZoom = mode === 'overview'
  c.enablePan = mode === 'overview'
  c.zoomToCursor = mode === 'overview'
  c.rotateSpeed = mode === 'seat' ? -0.35 : 1
  c.minDistance = mode === 'overview' ? 6 : 0
  c.maxDistance = mode === 'overview' ? far : Infinity
  c.minPolarAngle = mode === 'seat' ? Math.PI * 0.2 : 0
  c.maxPolarAngle = mode === 'overview' ? Math.PI * 0.47 : mode === 'seat' ? Math.PI * 0.75 : Math.PI
  c.minAzimuthAngle = mode === 'seat' ? azimuth - 1.9 : -Infinity
  c.maxAzimuthAngle = mode === 'seat' ? azimuth + 1.9 : Infinity
}

/** Indica si el punto (x, z) queda dentro del polígono. */
function insidePolygon(x: number, z: number, poly: [number, number][]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i]
    const [xj, zj] = poly[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

/**
 * En la vista general, la cámara no entra en la caja escénica: sobre su planta (con los muros y 1 m de
 * margen) se mantiene por encima del techo. Adentro de la caja o de sus muros, la pantalla quedaría
 * cubierta por el hormigón o por el interior oscuro.
 */
function keepAboveStageHouse(pos: Vector3, o: OpenAir) {
  const h = o.stageHouse
  const m = h.thickness + 1
  // Cada punto se aleja `m` del centro de la planta; el de la boca solo hacia el lado, para no tocar el escenario
  const cz = h.outline.reduce((s, [, z]) => s + z, 0) / h.outline.length
  const side = h.outline.map(([x, z], i): [number, number] => {
    if (i === h.outline.length - 1) return [x + m, z]
    const d = Math.hypot(x, z - cz)
    return [x + (m * x) / d, z + (m * (z - cz)) / d]
  })
  const outline = [...side, ...[...side].reverse().map(([x, z]): [number, number] => [-x, z])]
  if (pos.y < h.height + 1 && insidePolygon(pos.x, pos.z, outline)) pos.y = h.height + 1
}

/** Cámara con transición suave entre la vista general y los ojos del espectador. */
function CameraRig({ mode, seat, height, reset }: { mode: 'overview' | 'seat'; seat: Seat | null; height: number; reset: number }) {
  const get = useThree((s) => s.get)
  const { venue } = useVenue()
  const aspect = useThree((s) => s.size.width / s.size.height)
  const OVERVIEW = overviewOf(venue, aspect)
  const far = OVERVIEW.pos.length() * 1.4
  const controls = useRef<OrbitControlsImpl>(null)
  const anim = useRef<{ from: Pose; to: Pose; t: number } | null>(null)
  const current = useRef<'overview' | 'seat' | null>(null)
  // Zona de pie de la posición elegida: ahí se puede caminar
  const area = seat?.standing ? venue.sectors.find((s) => s.id === seat.sectorId) : undefined
  const floorArea = area?.kind === 'floor' ? area : null
  useWalkKeys(mode === 'seat' && !!floorArea)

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
    const dir = c.target.clone().sub(camera.position).normalize()
    const from: Pose = { pos: camera.position.clone(), look: camera.position.clone().addScaledVector(dir, 20), fov: camera.fov }
    const to = mode === 'seat' && seat ? seatPose(venue, seat, height) : OVERVIEW
    anim.current = { from, to, t: 0 }
    current.current = mode
    applyMode(c, 'moving')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [get, mode, seat, reset])

  // Otra estatura sube o baja los ojos en el lugar, sin mover a la persona
  const lastHeight = useRef(height)
  useLayoutEffect(() => {
    const from = lastHeight.current
    lastHeight.current = height
    if (from === height || mode !== 'seat' || !seat) return
    const dy = eyeHeight(seat, height) - eyeHeight(seat, from)
    if (anim.current) anim.current.to.pos.y += dy
    else {
      get().camera.position.y += dy
      controls.current!.target.y += dy
    }
  }, [get, mode, seat, height])

  useFrame(({ camera }, dt) => {
    const a = anim.current
    const c = controls.current
    if (!c) return
    if (!a && current.current === 'overview' && venue.openAir) keepAboveStageHouse(camera.position, venue.openAir)
    if (!a && current.current === 'seat' && floorArea && (walkInput.forward || walkInput.right)) {
      // Caminar por la zona de pie: en el plano, hacia donde se mira, sin salir de la zona
      const f = c.target.clone().sub(camera.position).setY(0).normalize()
      const step = new Vector3(walkInput.forward * f.x - walkInput.right * f.z, 0, walkInput.forward * f.z + walkInput.right * f.x)
      step.normalize().multiplyScalar(WALK_SPEED * Math.min(dt, 0.1))
      const x = camera.position.x + step.x, z = camera.position.z + step.z
      if (walkable(venue, floorArea, x, z)) {
        camera.position.add(step)
        c.target.add(step)
      }
    }
    if (!a) return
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
  /** Cambia para volver a la vista general inicial. */
  reset: number
  /** De día al aire libre; en un recinto techado, con las luces de la sala encendidas. */
  day: boolean
  crowd: CrowdMode
  /** Estatura de quien mira, en metros. */
  height: number
  /** Se llama cuando la escena ya dibujó sus primeros cuadros, con los shaders compilados. */
  onReady: () => void
}

/** Avisa con `onReady` después de los primeros cuadros dibujados. */
function ReadySignal({ onReady }: { onReady: () => void }) {
  const frames = useRef(0)
  useFrame(() => {
    if (++frames.current === 3) onReady()
  })
  return null
}

export function VenueScene({ selected, hovered, view, onHover, onSelect, reset, day, crowd, height, onReady }: Props) {
  const { venue } = useVenue()
  const outdoor = venue.roof.kind === 'open'
  // Medio ancho del recinto: el radio del muro, más el medio ancho del rectángulo en un recinto ovalado
  const span = venue.wallRadius + (venue.oval?.straightX ?? 0)
  return (
    <Canvas dpr={[1, 2]} gl={{ antialias: true, logarithmicDepthBuffer: true }} camera={{ near: 0.05, far: outdoor ? 450 : 250 }}>
      <color attach="background" args={[day ? (outdoor ? '#8fc3ef' : '#2a2730') : '#07040d']} />
      <fogExp2
        attach="fog"
        args={[day ? (outdoor ? '#cfe2f3' : '#45414d') : '#0b0614', ((day && outdoor ? 0.003 : 0.012) * 24.6) / span]}
      />
      {day ? (
        outdoor ? (
          <>
            {/* Día al aire libre: cielo con sol de la tarde */}
            <Sky distance={400} sunPosition={SUN} turbidity={4} rayleigh={0.8} mieCoefficient={0.004} mieDirectionalG={0.8} />
            <ambientLight intensity={0.5} color="#ffffff" />
            <hemisphereLight args={['#cfe6ff', '#7a6f5c', 1.4]} />
            <directionalLight position={SUN} intensity={3.2} color="#fff1dc" />
          </>
        ) : (
          <>
            {/* Luces de la sala encendidas: luz blanca pareja desde el techo */}
            <ambientLight intensity={0.4} color="#ffffff" />
            <hemisphereLight args={['#fffaf0', '#4a4650', 0.6]} />
            {[-1, 1].flatMap((sx) =>
              [-1, 1].map((sz) => (
                <pointLight
                  key={`${sx}${sz}`}
                  position={[sx * span * 0.45, venue.wallHeight + 4, sz * span * 0.45]}
                  intensity={14 * span}
                  distance={span * 3}
                  decay={1.5}
                  color="#fff6e6"
                />
              )),
            )}
          </>
        )
      ) : (
        <>
          <ambientLight intensity={0.35} color="#8a7bb0" />
          <hemisphereLight args={['#6d5bd0', '#120a1c', 0.5]} />
          {outdoor && (
            <>
              {/* Noche en estadio: luz de luna y torres de iluminación a media potencia */}
              <hemisphereLight args={['#8f9cd8', '#2a2238', 0.9]} />
              <directionalLight position={[-60, 120, 80]} intensity={0.7} color="#aab8ff" />
              {[-1, 1].flatMap((sx) =>
                [-1, 1].map((sz) => (
                  <pointLight
                    key={`${sx}${sz}`}
                    position={[sx * span * 0.75, venue.wallHeight + 30, sz * span * 1.1]}
                    intensity={4 * span}
                    distance={span * 3}
                    decay={1}
                    color="#ffe9c9"
                  />
                )),
              )}
            </>
          )}
        </>
      )}
      <pointLight position={[0, 15, 6]} intensity={120} color="#c9b8ff" distance={40} />
      {venue.openAir && !day && (
        <>
          {/* Noche al aire libre: luz de luna y focos bajo el techo anular */}
          <directionalLight position={[-40, 80, 60]} intensity={0.6} color="#9fb0ff" />
          {[-60, -30, 0, 30, 60].map((d) => (
            <pointLight
              key={d}
              position={[38 * Math.sin((d * Math.PI) / 180), 25, venue.openAir!.wallCenterZ + 38 * Math.cos((d * Math.PI) / 180)]}
              intensity={900}
              distance={70}
              color="#ffe2b8"
            />
          ))}
        </>
      )}

      <Building day={day} />
      <Stage />
      <Seats
        selectedId={selected?.id ?? null}
        hoveredId={hovered?.id ?? null}
        interactive={view === 'overview'}
        onHover={onHover}
        onSelect={onSelect}
      />

      {crowd !== 'off' && <Crowd phones={crowd === 'phones'} />}

      <CameraRig mode={view} seat={selected} height={height} reset={reset} />

      <EffectComposer>
        <Bloom mipmapBlur intensity={day ? 0.5 : 1.1} luminanceThreshold={day ? 0.95 : 0.75} luminanceSmoothing={0.2} />
      </EffectComposer>
      <ReadySignal onReady={onReady} />
    </Canvas>
  )
}
