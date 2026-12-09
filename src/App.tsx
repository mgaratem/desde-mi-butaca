import { useEffect, useState } from 'react'
import type { Seat } from './venues/types.ts'
import { venues } from './venues/index.ts'
import { VenueScene } from './scene/VenueScene.tsx'
import { VenueContext } from './scene/VenueContext.ts'
import { Footer } from './ui/Footer.tsx'
import { SeatPicker } from './ui/SeatPicker.tsx'
import { VenueMenu } from './ui/VenueMenu.tsx'

const seatName = (s: Seat) =>
  s.standing
    ? `${s.label} · De pie, fila ${s.row} · Posición ${s.number}`
    : s.bench
      ? `${s.label} · Grada ${s.row} · Posición ${s.number}`
      : `${s.label} · Fila ${s.row} · Asiento ${s.number}`

// Link directo: ?lugar=<id>&sector=<id>&fila=<n>&asiento=<n>
function readUrl() {
  const q = new URLSearchParams(location.search)
  const entry = venues.find((v) => v.id === q.get('lugar'))
  const seat =
    entry?.seats.find(
      (s) => s.sectorId === q.get('sector') && s.row === Number(q.get('fila')) && s.number === Number(q.get('asiento')),
    ) ?? null
  return { venueId: entry?.id ?? null, seat }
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
  const [reset, setReset] = useState(0)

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
    <VenueContext.Provider value={entry}>
      <main className={hovered && view === 'overview' ? 'app pointing' : 'app'}>
        <VenueScene key={entry.id} selected={selected} hovered={hovered} view={view} onHover={setHovered} onSelect={select} reset={reset} />

        <header className="panel brand">
          <h1>¿Se ve desde mi butaca?</h1>
          <p>
            {entry.name} · {entry.location}
          </p>
          {entry.note && <p className="note">{entry.note}</p>}
          <button className="link" onClick={leave}>
            ← Cambiar lugar
          </button>
        </header>

        <section className="panel info">
          {view === 'overview' ? (
            <>
              <p className="seat">{hovered ? seatName(hovered) : 'Elige un asiento'}</p>
              <p className="hint">
                <span className="pointer-only">Usa los menús o haz click en un asiento del modelo. Arrastra para girar y usa la rueda para acercarte al punto bajo el cursor.</span>
                <span className="touch-only">Usa los menús o toca un asiento. Arrastra para girar y pellizca para acercarte.</span>
              </p>
              <SeatPicker selected={selected} onSelect={select} />
              {selected && <button onClick={() => setView('seat')}>Volver a {seatName(selected)}</button>}
              <button className="link" onClick={() => setReset((n) => n + 1)}>
                Restablecer vista
              </button>
            </>
          ) : (
            selected && (
              <>
                <p className="seat">{seatName(selected)}</p>
                {selected.estimated && <p className="warn">Ubicación estimada: la ticketera no publica filas ni asientos de este sector.</p>}
                <p className="hint">Arrastra para mirar alrededor.</p>
                <SeatPicker selected={selected} onSelect={select} />
                <button onClick={() => setView('overview')}>Vista general</button>
              </>
            )
          )}
        </section>

        <Footer className="overlay" />
      </main>
    </VenueContext.Provider>
  )
}

export default App
