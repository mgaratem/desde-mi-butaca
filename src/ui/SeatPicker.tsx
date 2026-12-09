import { useMemo } from 'react'
import type { Seat } from '../venues/types.ts'
import type { Sector, Venue } from '../venues/types.ts'
import { useVenue } from '../scene/VenueContext.ts'

// Los sectores de anillo con el mismo nombre se distinguen por su posición
const optionLabel = (s: Sector) => ((s.kind === 'ring' || s.kind === 'box' || s.kind === 'block') && s.detail ? `${s.label} · ${s.detail}` : s.label)

const groupOf = (venue: Venue, s: Sector) =>
  s.kind === 'ring' ? (s.group ?? venue.rings.find((r) => r.id === s.ring)?.name ?? '') : s.kind === 'box' ? 'Palcos' : 'Pista'

interface Props {
  selected: Seat | null
  onSelect: (seat: Seat) => void
}

/** Sector → Fila → Asiento, en el orden en que la ticketera muestra la ubicación. */
export function SeatPicker({ selected, onSelect }: Props) {
  const { venue, seats } = useVenue()
  const groups = useMemo(() => {
    const map = new Map<string, { id: string; label: string }[]>()
    for (const s of venue.sectors) {
      const g = groupOf(venue, s)
      map.set(g, [...(map.get(g) ?? []), { id: s.id, label: optionLabel(s) }])
    }
    return [...map]
  }, [venue])

  const sectorId = selected?.sectorId ?? ''
  const inSector = useMemo(() => seats.filter((s) => s.sectorId === sectorId), [seats, sectorId])
  const rows = [...new Set(inSector.map((s) => s.row))].sort((a, b) => a - b)
  const numbers = inSector
    .filter((s) => s.row === selected?.row)
    .map((s) => s.number)
    .sort((a, b) => a - b)

  const pick = (sector: string, row?: number, number?: number) => {
    const candidates = seats.filter((s) => s.sectorId === sector)
    const r = row ?? Math.min(...candidates.map((s) => s.row))
    const inRow = candidates.filter((s) => s.row === r)
    const seat = inRow.find((s) => s.number === number) ?? inRow[Math.floor(inRow.length / 2)]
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
              {inSector.find((s) => s.row === r)?.rowLabel ?? r}
            </option>
          ))}
        </select>
      </label>
      <label>
        {selected?.standing || selected?.bench ? 'Posición' : 'Asiento'}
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
