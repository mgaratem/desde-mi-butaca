import { useLayoutEffect, useMemo, useRef } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { Color, InstancedMesh, Object3D } from 'three'
import type { Seat } from '../venues/types.ts'
import { chairGeometry } from './geometry.ts'
import { seats, zoneColors, zoneOf } from './venueData.ts'

const geometry = chairGeometry()
const SELECTED = new Color('#ffffff').multiplyScalar(3)
const HOVER = new Color('#ffe27a').multiplyScalar(2)

/** Orientación de cada asiento: la pista mira al escenario; los anillos miran al centro. */
function yaw(s: Seat) {
  return s.floorY === 0 ? 0 : Math.atan2(s.x, s.z)
}

interface Props {
  selectedId: string | null
  hoveredId: string | null
  interactive: boolean
  onHover: (seat: Seat | null) => void
  onSelect: (seat: Seat) => void
}

export function Seats({ selectedId, hoveredId, interactive, onHover, onSelect }: Props) {
  const ref = useRef<InstancedMesh>(null)
  const base = useMemo(() => seats.map((s) => new Color(zoneColors[zoneOf(s)]).multiplyScalar(s.estimated ? 0.45 : 0.75)), [])

  useLayoutEffect(() => {
    const mesh = ref.current!
    const o = new Object3D()
    seats.forEach((s, i) => {
      o.position.set(s.x, s.floorY, s.z)
      o.rotation.set(0, yaw(s), 0)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [])

  useLayoutEffect(() => {
    const mesh = ref.current!
    seats.forEach((s, i) => {
      mesh.setColorAt(i, s.id === selectedId ? SELECTED : s.id === hoveredId ? HOVER : base[i])
    })
    mesh.instanceColor!.needsUpdate = true
  }, [selectedId, hoveredId, base])

  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.instanceId === undefined ? null : seats[e.instanceId])

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, undefined, seats.length]}
      onPointerMove={interactive ? (e) => { e.stopPropagation(); onHover(pick(e)) } : undefined}
      onPointerOut={interactive ? () => onHover(null) : undefined}
      onClick={interactive ? (e) => { e.stopPropagation(); const s = pick(e); if (s) onSelect(s) } : undefined}
    >
      <meshStandardMaterial roughness={0.6} toneMapped={false} />
    </instancedMesh>
  )
}
