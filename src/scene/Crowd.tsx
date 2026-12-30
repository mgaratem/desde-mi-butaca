import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Vector3, type Material } from 'three'
import { crowdOf, type Person } from '../venues/crowd.ts'
import { BASE_HEIGHT, personGeometry, phoneGeometry, SEAT_HEIGHT } from './people.ts'
import { useVenue } from './VenueContext.ts'

/** Distancia a la cámara, en metros, hasta la que las personas se dibujan con brazos y piernas. */
const NEAR = 12
/** Movimiento de la cámara que obliga a repartir de nuevo las figuras cercanas y lejanas. */
const REFRESH = 1.5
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

/** Mallas del público: por postura, figuras lejanas y cercanas con los brazos abajo o el celular en alto. */
function buildParts(people: Person[], phones: boolean) {
  const body = crowdMaterial(new MeshLambertMaterial({ vertexColors: true }), true)
  const screen = crowdMaterial(new MeshBasicMaterial({ color: '#b4c8f0' }), false)
  const mesh = (geometry: ReturnType<typeof personGeometry>, material: Material, count: number, colored: boolean) => {
    const m = new InstancedMesh(geometry, material, Math.max(1, count))
    m.count = 0
    m.frustumCulled = false
    if (colored) m.setColorAt(0, CLOTHES[0])
    return m
  }
  const groups = [false, true].map((seated) => {
    const total = people.filter((p) => p.seated === seated).length
    const raised = phones ? people.filter((p) => p.seated === seated && p.phone).length : 0
    return {
      // [lejos, cerca] para los brazos abajo y para el celular en alto
      down: [false, true].map((detailed) => mesh(personGeometry(seated, false, detailed), body, total - raised, true)),
      up: [false, true].map((detailed) => mesh(personGeometry(seated, true, detailed), body, raised, true)),
      phone: mesh(phoneGeometry(seated), screen, raised, false),
    }
  })
  return { phones, groups, meshes: groups.flatMap((g) => [...g.down, ...g.up, g.phone]), materials: [body, screen] }
}

/** Reparte a la gente entre las mallas cercanas y lejanas según su distancia a la cámara. */
function distribute(parts: ReturnType<typeof buildParts>, people: Person[], matrices: Float32Array, at: Vector3) {
  const { x, y, z } = at
  for (const m of parts.meshes) m.count = 0
  const add = (m: InstancedMesh, i: number, color?: Color) => {
    const k = m.count++
    const to = m.instanceMatrix.array
    for (let j = 0; j < 16; j++) to[k * 16 + j] = matrices[i * 16 + j]
    if (color) m.setColorAt(k, color)
  }
  people.forEach((p, i) => {
    const near = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 < NEAR * NEAR ? 1 : 0
    const g = parts.groups[p.seated ? 1 : 0]
    const raised = parts.phones && p.phone
    add((raised ? g.up : g.down)[near], i, CLOTHES[Math.floor(p.tint * CLOTHES.length)])
    if (raised) add(g.phone, i)
  })
  for (const m of parts.meshes) {
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }
}

/** Público del recinto: cerca de la cámara, figuras completas; lejos, siluetas simples. */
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

  const last = useRef<{ parts: typeof parts; at: Vector3 } | null>(null)
  useFrame(({ camera }) => {
    if (last.current?.parts === parts && last.current.at.distanceTo(camera.position) < REFRESH) return
    last.current = { parts, at: camera.position.clone() }
    distribute(parts, people, matrices, camera.position)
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

/** Artista de 1,70 m a 2 m del borde del escenario: referencia de cuánto tapa el público. */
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
  return <primitive object={mesh} position={[0, stage.height, stage.frontZ - 2]} rotation-y={Math.PI} />
}
