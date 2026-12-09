import { useMemo } from 'react'
import type { Seat } from '../venues/types.ts'
import { seats, venue } from '../scene/venueData.ts'

const positions: Record<string, string> = { lateral: 'lateral', media: 'centro', fondo: 'fondo' }
// Los sectores de anillo de un mismo lado comparten nombre; la posición los distingue en el menú
const optionLabel = (id: string, label: string) => {
  const pos = positions[id.split('-').at(-1)!]
  return pos ? `${label} · ${pos}` : label
}

const groupOf = (sectorKind: 'ring' | 'pista', ring?: string) =>
  sectorKind === 'pista' ? 'Pista' : (venue.rings.find((r) => r.id === ring)?.name ?? '')

interface Props {
  selected: Seat | null
  onSelect: (seat: Seat) => void
}

/** Sector → Fila → Asiento, en el orden en que la ticketera muestra la ubicación. */
export function SeatPicker({ selected, onSelect }: Props) {
  const groups = useMemo(() => {
    const map = new Map<string, { id: string; label: string }[]>()
    for (const s of venue.sectors) {
      const g = groupOf(s.kind, s.kind === 'ring' ? s.ring : undefined)
      map.set(g, [...(map.get(g) ?? []), { id: s.id, label: optionLabel(s.id, s.label) }])
    }
    return [...map]
  }, [])

  const sectorId = selected?.sectorId ?? ''
  const inSector = useMemo(() => seats.filter((s) => s.sectorId === sectorId), [sectorId])
  const rows = [...new Set(inSector.map((s) => s.row))].sort((a, b) => a - b)
  const numbers = inSector
    .filter((s) => s.row === selected?.row)
    .map((s) => s.number)
    .sort((a, b) => a - b)

  const pick = (sector: string, row?: number, number?: number) => {
    const candidates = seats.filter((s) => s.sectorId === sector)
    const r = row ?? Math.min(...candidates.map((s) => s.row))
    const inRow = candidates.filter((s) => s.row === r)
    const seat = inRow.find((s) => s.number === number) ?? inRow.find((s) => s.number === Math.ceil(inRow.length / 2))!
    onSelect(seat)
  }

  return (
    <div className="picker">
      <label>
        Sector
        <select value={sectorId} onChange={(e) => pick(e.target.value)}>
          {!selected && <option value="">Elegir…</option>}
          {groups.map(([g, list]) => (
            <optgroup key={g} label={g}>
              {list.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label>
        Fila
        <select value={selected?.row ?? ''} disabled={!selected} onChange={(e) => pick(sectorId, Number(e.target.value), selected?.number)}>
          {rows.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </label>
      <label>
        Asiento
        <select value={selected?.number ?? ''} disabled={!selected} onChange={(e) => pick(sectorId, selected!.row, Number(e.target.value))}>
          {numbers.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
