import { useState } from 'react'
import type { Seat } from './venues/types.ts'
import { VenueScene } from './scene/VenueScene.tsx'
import { venue } from './scene/venueData.ts'

const seatName = (s: Seat) => `${s.label} · Fila ${s.row} · Asiento ${s.number}`

function App() {
  const [selected, setSelected] = useState<Seat | null>(null)
  const [hovered, setHovered] = useState<Seat | null>(null)
  const [view, setView] = useState<'overview' | 'seat'>('overview')

  const select = (seat: Seat) => {
    setSelected(seat)
    setHovered(null)
    setView('seat')
  }

  return (
    <main className={hovered && view === 'overview' ? 'app pointing' : 'app'}>
      <VenueScene selected={selected} hovered={hovered} view={view} onHover={setHovered} onSelect={select} />

      <header className="panel brand">
        <h1>¿Se ve desde mi butaca?</h1>
        <p>{venue.name} · Parque O'Higgins, Santiago</p>
      </header>

      <section className="panel info">
        {view === 'overview' ? (
          <>
            <p className="seat">{hovered ? seatName(hovered) : 'Elige un asiento'}</p>
            <p className="hint">Haz click en un asiento para ver el escenario desde ahí. Arrastra para girar y usa la rueda para acercarte.</p>
            {selected && (
              <button onClick={() => setView('seat')}>Volver a {seatName(selected)}</button>
            )}
          </>
        ) : (
          selected && (
            <>
              <p className="seat">{seatName(selected)}</p>
              {selected.estimated && <p className="warn">Ubicación estimada: este sector no tiene datos de la ticketera.</p>}
              <p className="hint">Arrastra para mirar alrededor.</p>
              <button onClick={() => setView('overview')}>Vista general</button>
            </>
          )
        )}
      </section>
    </main>
  )
}

export default App
