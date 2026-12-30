import { useLayoutEffect, useMemo, useRef } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { BoxGeometry, CylinderGeometry, Color, InstancedMesh, Object3D } from 'three'
import type { Seat } from '../venues/types.ts'
import { chairGeometry } from './geometry.ts'
import { useVenue } from './VenueContext.ts'

const chair = chairGeometry()
// Marca en el piso para las posiciones de pie
const spot = new CylinderGeometry(0.28, 0.28, 0.04, 10).translate(0, 0.03, 0)
// Marca sobre la grada de hormigón para cada posición estimada
const mark = new BoxGeometry(0.4, 0.03, 0.3).translate(0, 0.015, 0.1)
const SELECTED = new Color('#ffffff').multiplyScalar(3)
const HOVER = new Color('#ffe27a').multiplyScalar(2)

interface Props {
  selectedId: string | null
  hoveredId: string | null
  interactive: boolean
  onHover: (seat: Seat | null) => void
  onSelect: (seat: Seat) => void
}

function Group({ list, geometry, selectedId, hoveredId, interactive, onHover, onSelect }: Props & { list: Seat[]; geometry: typeof chair }) {
  const { venue } = useVenue()
  const ref = useRef<InstancedMesh>(null)
  const base = useMemo(
    () => list.map((s) => new Color(venue.zones[s.zone] ?? '#888888').multiplyScalar(s.estimated ? 0.45 : 0.75)),
    [list, venue],
  )

  useLayoutEffect(() => {
    const mesh = ref.current!
    const o = new Object3D()
    list.forEach((s, i) => {
      o.position.set(s.x, s.floorY, s.z)
      o.rotation.set(0, s.yaw, 0)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [list])

  useLayoutEffect(() => {
    const mesh = ref.current!
    list.forEach((s, i) => {
      mesh.setColorAt(i, s.id === selectedId ? SELECTED : s.id === hoveredId ? HOVER : base[i])
    })
    mesh.instanceColor!.needsUpdate = true
  }, [list, selectedId, hoveredId, base])

  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.instanceId === undefined ? null : list[e.instanceId])

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, list.length]}
      onPointerMove={interactive ? (e) => { e.stopPropagation(); onHover(pick(e)) } : undefined}
      onPointerOut={interactive ? () => onHover(null) : undefined}
      onClick={interactive ? (e) => { e.stopPropagation(); const s = pick(e); if (s) onSelect(s) } : undefined}
    >
      <meshStandardMaterial roughness={0.6} toneMapped={false} />
    </instancedMesh>
  )
}

/** Butacas, posiciones de pie y posiciones en gradas del lugar, cada grupo en una malla instanciada. */
export function Seats(props: Props) {
  const { seats } = useVenue()
  const chairs = useMemo(() => seats.filter((s) => !s.standing && !s.bench), [seats])
  const standing = useMemo(() => seats.filter((s) => s.standing), [seats])
  const benches = useMemo(() => seats.filter((s) => s.bench), [seats])
  return (
    <>
      {chairs.length > 0 && <Group {...props} list={chairs} geometry={chair} />}
      {standing.length > 0 && <Group {...props} list={standing} geometry={spot} />}
      {benches.length > 0 && <Group {...props} list={benches} geometry={mark} />}
    </>
  )
}
