import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PerspectiveCamera, Vector3, type Material } from 'three'
import { crowdOf, SEAT_HEIGHT, type Person } from '../venues/crowd.ts'
import { BASE_HEIGHT, farGeometry, personGeometry, phoneGeometry } from './people.ts'
import { useVenue } from './VenueContext.ts'

/** Distancia a la cámara, en metros, hasta la que las personas se dibujan con brazos y piernas. */
const NEAR = 12
/** Máximo de figuras con brazos y piernas: el resto de las cercanas pasa al detalle medio. */
const NEAR_MAX = 1500
/** Distancia hasta la que las siluetas levantan el brazo; más allá se ve solo el celular. */
const MID = 40
// La gente se reparte de nuevo cuando la cámara se mueve o gira más que esto. El movimiento crece con la
// distancia a la persona más cercana, y `MARGIN` cubre lo que alcanza a entrar en pantalla entre repartos.
const REFRESH_MOVE = 1.5
const REFRESH_TURN = (10 * Math.PI) / 180
const MARGIN = (18 * Math.PI) / 180
/** Radio alrededor de la cámara sin gente: es el lugar de quien mira. */
const SELF_RADIUS = 0.42

const CLOTHES = ['#15151b', '#1d2130', '#2b2b33', '#33231f', '#20303f', '#4a4a55', '#5b2230', '#2c4a3c', '#7b7b86', '#b9b4ad'].map((c) => new Color(c))

/** Oculta las figuras que quedan en el lugar de la cámara y, con `clothes`, pinta la ropa de cada persona. */
function crowdMaterial<T extends Material>(material: T, clothes: boolean): T {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      if (distance((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz, cameraPosition.xz) < ${SELF_RADIUS}) transformed = vec3(0.0);`,
    )
    if (clothes) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        vColor.rgb = color.r > 0.99 ? instanceColor.rgb : color.rgb;`,
      )
    }
  }
  return material
}

/** Matriz de cada persona, con su estatura. */
function matricesOf(people: Person[]) {
  const out = new Float32Array(people.length * 16)
  const o = new Object3D()
  people.forEach((p, i) => {
    const k = p.height / BASE_HEIGHT
    // Sentada, la estatura crece desde el asiento
    o.position.set(p.x, p.y + (p.seated ? SEAT_HEIGHT * (1 - k) : 0), p.z)
    o.rotation.set(0, p.yaw, 0)
    o.scale.setScalar(k)
    o.updateMatrix()
    o.matrix.toArray(out, i * 16)
  })
  return out
}

/** Mallas del público por postura: figuras cercanas y medias, con los brazos abajo o el celular en alto, y lejanas. */
function buildParts(people: Person[], phones: boolean) {
  const body = crowdMaterial(new MeshLambertMaterial({ vertexColors: true }), true)
  const screen = crowdMaterial(new MeshBasicMaterial({ color: '#b4c8f0' }), false)
  const mesh = (geometry: ReturnType<typeof personGeometry>, material: Material, capacity: number, colored: boolean) => {
    const m = new InstancedMesh(geometry, material, Math.max(1, capacity))
    m.count = 0
    m.frustumCulled = false
    m.instanceMatrix.setUsage(DynamicDrawUsage)
    if (colored) {
      m.setColorAt(0, CLOTHES[0])
      m.instanceColor!.setUsage(DynamicDrawUsage)
    }
    return m
  }
  const groups = [false, true].map((seated) => {
    const total = people.filter((p) => p.seated === seated).length
    const raised = phones ? people.filter((p) => p.seated === seated && p.phone).length : 0
    const pose = (phone: boolean, count: number) => ({
      near: mesh(personGeometry(seated, phone, true), body, Math.min(count, NEAR_MAX), true),
      mid: mesh(personGeometry(seated, phone, false), body, count, true),
    })
    return {
      down: pose(false, total - raised),
      up: pose(true, raised),
      far: mesh(farGeometry(seated), body, total, true),
      phone: mesh(phoneGeometry(seated), screen, raised, false),
    }
  })
  const meshes = groups.flatMap((g) => [g.down.near, g.down.mid, g.up.near, g.up.mid, g.far, g.phone])
  return { phones, groups, meshes, materials: [body, screen] }
}

/** Ángulo entre el centro de la pantalla y su esquina. */
function screenAngle(camera: PerspectiveCamera) {
  return Math.atan(Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect))
}

/**
 * Reparte entre las mallas, según su distancia, a la gente que está en pantalla o cerca de la cámara.
 * Devuelve la distancia a la persona más cercana.
 */
function distribute(parts: ReturnType<typeof buildParts>, people: Person[], matrices: Float32Array, at: Vector3, dir: Vector3, angle: number) {
  const minCos = Math.cos(Math.min(Math.PI, angle + MARGIN))
  for (const m of parts.meshes) m.count = 0
  const add = (m: InstancedMesh, i: number, color?: Color) => {
    const k = m.count++
    const to = m.instanceMatrix.array
    for (let j = 0; j < 16; j++) to[k * 16 + j] = matrices[i * 16 + j]
    if (color) color.toArray(m.instanceColor!.array, k * 3)
  }
  let nearest = Infinity
  people.forEach((p, i) => {
    const dx = p.x - at.x, dy = p.y - at.y, dz = p.z - at.z
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
    if (d < nearest) nearest = d
    if (d > NEAR && dx * dir.x + dy * dir.y + dz * dir.z < minCos * d) return
    const g = parts.groups[p.seated ? 1 : 0]
    const raised = parts.phones && p.phone
    const pose = raised ? g.up : g.down
    const near = d < NEAR && pose.near.count < pose.near.instanceMatrix.count
    add(near ? pose.near : d < MID ? pose.mid : g.far, i, CLOTHES[Math.floor(p.tint * CLOTHES.length)])
    if (raised) add(g.phone, i)
  })
  // Sube a la GPU solo la parte ocupada de cada malla
  for (const m of parts.meshes) {
    m.visible = m.count > 0
    if (!m.visible) continue
    for (const attribute of [m.instanceMatrix, m.instanceColor]) {
      if (!attribute) continue
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, m.count * attribute.itemSize)
      attribute.needsUpdate = true
    }
  }
  return nearest
}

/** Público del recinto: cerca de la cámara, figuras completas; lejos, siluetas cada vez más simples. */
export function Crowd({ phones }: { phones: boolean }) {
  const { venue, seats } = useVenue()
  const people = useMemo(() => crowdOf(venue, seats), [venue, seats])
  const matrices = useMemo(() => matricesOf(people), [people])

  const parts = useMemo(() => buildParts(people, phones), [people, phones])

  useEffect(
    () => () => {
      for (const m of parts.meshes) {
        m.geometry.dispose()
        m.dispose()
      }
      for (const m of parts.materials) m.dispose()
    },
    [parts],
  )

  const last = useRef<{ parts: typeof parts; at: Vector3; dir: Vector3; angle: number; reach: number } | null>(null)
  const dir = useRef(new Vector3())
  useFrame(({ camera }) => {
    const angle = screenAngle(camera as PerspectiveCamera)
    camera.getWorldDirection(dir.current)
    const l = last.current
    if (
      l?.parts === parts &&
      l.at.distanceTo(camera.position) < l.reach &&
      l.dir.angleTo(dir.current) < REFRESH_TURN &&
      Math.abs(l.angle - angle) < 0.02
    )
      return
    const nearest = distribute(parts, people, matrices, camera.position, dir.current, angle)
    last.current = { parts, at: camera.position.clone(), dir: dir.current.clone(), angle, reach: Math.max(REFRESH_MOVE, nearest * 0.1) }
  })

  return (
    <>
      {parts.meshes.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
      <Performer />
    </>
  )
}

/** Artista de 1,70 m a 2 m del borde del escenario, o en el medio de un escenario al centro: referencia de cuánto tapa el público. */
function Performer() {
  const { stage } = useVenue().venue
  const mesh = useMemo(() => {
    const m = new InstancedMesh(
      personGeometry(false, false, true),
      crowdMaterial(new MeshLambertMaterial({ vertexColors: true, emissive: '#3a3034' }), true),
      1,
    )
    m.setColorAt(0, new Color('#f2ece4'))
    m.setMatrixAt(0, new Object3D().matrix)
    m.frustumCulled = false
    return m
  }, [])
  const z = stage.center ? (stage.frontZ + stage.backZ) / 2 : stage.frontZ - 2
  return <primitive object={mesh} position={[0, stage.height, z]} rotation-y={Math.PI} />
}
