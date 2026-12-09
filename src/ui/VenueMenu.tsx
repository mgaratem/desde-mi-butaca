import { venues } from '../venues/index.ts'
import { Footer } from './Footer.tsx'

export function VenueMenu({ onPick }: { onPick: (id: string) => void }) {
  return (
    <main className="menu">
      <header>
        <h1>¿Se ve desde mi butaca?</h1>
        <p>Elige el lugar del concierto y mira el escenario desde tu asiento antes de comprar la entrada.</p>
      </header>
      <ul className="venues">
        {venues.map((v) => (
          <li key={v.id}>
            <button className="venue-card" onClick={() => onPick(v.id)}>
              <span className="kind">{v.kind}</span>
              <span className="name">{v.name}</span>
              <span className="where">{v.location}</span>
              <span className="count">{v.seatCount.toLocaleString('es-CL')} asientos</span>
              {v.note && <span className="where">{v.note}</span>}
            </button>
          </li>
        ))}
      </ul>
      <Footer />
    </main>
  )
}
