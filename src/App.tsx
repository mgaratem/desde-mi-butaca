import { useEffect, useState } from 'react'
import type { Seat } from './venues/types.ts'
import { venues } from './venues/index.ts'
import { VenueScene } from './scene/VenueScene.tsx'
import { seats, venue } from './scene/venueData.ts'
import { Footer } from './ui/Footer.tsx'
import { SeatPicker } from './ui/SeatPicker.tsx'
import { VenueMenu } from './ui/VenueMenu.tsx'

const seatName = (s: Seat) => `${s.label} · Fila ${s.row} · Asiento ${s.number}`

// Link directo: ?lugar=<id>&sector=<id>&fila=<n>&asiento=<n>
function readUrl() {
  const q = new URLSearchParams(location.search)
  const venueId = venues.some((v) => v.id === q.get('lugar')) ? q.get('lugar') : null
  const seat =
    venueId === venue.id
      ? (seats.find(
          (s) => s.sectorId === q.get('sector') && s.row === Number(q.get('fila')) && s.number === Number(q.get('asiento')),
        ) ?? null)
      : null
  return { venueId, seat }
}

function writeUrl(venueId: string | null, seat: Seat | null) {
  const q = new URLSearchParams()
  if (venueId) q.set('lugar', venueId)
  if (seat) {
    q.set('sector', seat.sectorId)
    q.set('fila', String(seat.row))
    q.set('asiento', String(seat.number))
  }
  const search = q.toString()
  history.replaceState(null, '', search ? `?${search}` : location.pathname)
}

const SITE = '¿Se ve desde mi butaca?'

// Título y URL canónica según el lugar y el asiento elegidos
function updateHead(venueId: string | null, seat: Seat | null) {
  const entry = venues.find((v) => v.id === venueId)
  document.title = seat
    ? `${seatName(seat)} · ${entry?.name} | ${SITE}`
    : entry
      ? `${entry.name} en 3D: elige tu asiento | ${SITE}`
      : `${SITE} · Mira el escenario en 3D desde tu asiento`
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (canonical) canonical.href = `${location.origin}/${entry ? `?lugar=${entry.id}` : ''}`
}

const initial = readUrl()

function App() {
  const [venueId, setVenueId] = useState<string | null>(initial.venueId)
  const [selected, setSelected] = useState<Seat | null>(initial.seat)
  const [hovered, setHovered] = useState<Seat | null>(null)
  const [view, setView] = useState<'overview' | 'seat'>(initial.seat ? 'seat' : 'overview')

  useEffect(() => {
    writeUrl(venueId, selected)
    updateHead(venueId, selected)
  }, [venueId, selected])

  const select = (seat: Seat) => {
    setSelected(seat)
    setHovered(null)
    setView('seat')
  }

  const leave = () => {
    setVenueId(null)
    setSelected(null)
    setHovered(null)
    setView('overview')
  }

  if (!venueId) return <VenueMenu onPick={setVenueId} />
  const entry = venues.find((v) => v.id === venueId)!

  return (
    <main className={hovered && view === 'overview' ? 'app pointing' : 'app'}>
      <VenueScene selected={selected} hovered={hovered} view={view} onHover={setHovered} onSelect={select} />

      <header className="panel brand">
        <h1>¿Se ve desde mi butaca?</h1>
        <p>
          {entry.name} · {entry.location}
        </p>
        <button className="link" onClick={leave}>
          ← Cambiar lugar
        </button>
      </header>

      <section className="panel info">
        {view === 'overview' ? (
          <>
            <p className="seat">{hovered ? seatName(hovered) : 'Elige un asiento'}</p>
            <p className="hint">Usa los menús o haz click en un asiento del modelo. Arrastra para girar y usa la rueda para acercarte.</p>
            <SeatPicker selected={selected} onSelect={select} />
            {selected && <button onClick={() => setView('seat')}>Volver a {seatName(selected)}</button>}
          </>
        ) : (
          selected && (
            <>
              <p className="seat">{seatName(selected)}</p>
              {selected.estimated && <p className="warn">Ubicación estimada: este sector no tiene datos de la ticketera.</p>}
              <p className="hint">Arrastra para mirar alrededor.</p>
              <SeatPicker selected={selected} onSelect={select} />
              <button onClick={() => setView('overview')}>Vista general</button>
            </>
          )
        )}
      </section>

      <Footer className="overlay" />
    </main>
  )
}

export default App
