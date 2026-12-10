import { upcoming, venues } from '../venues/index.ts'
import { Donate } from './Donate.tsx'
import { Footer } from './Footer.tsx'

export function VenueMenu({ onPick }: { onPick: (id: string) => void }) {
  return (
    <main className="menu">
      <header>
        <div className="menu-title">
          <img className="logo" src="/favicon.svg" alt="" width={64} height={64} />
          <h1>Desde Mi Butaca</h1>
        </div>
        <p>¿No sabes cómo se verá el escenario desde tu asiento? Elige el recinto, busca tu fila y míralo en 3D antes de comprar la entrada.</p>
        <Donate />
      </header>
      <ul className="venues">
        {venues.map((v) => (
          <li key={v.id}>
            <button className="venue-card" onClick={() => onPick(v.id)}>
              <span className="kind">{v.kind}</span>
              <span className="name">{v.name}</span>
              <span className="where">{v.location}</span>
              <span className="count">{v.seatCount.toLocaleString('es-CL')} asientos</span>
            </button>
          </li>
        ))}
        {upcoming.map((v) => (
          <li key={v.name}>
            <div className="venue-card soon" aria-disabled="true">
              <span className="kind">{v.kind}</span>
              <span className="name">{v.name}</span>
              <span className="count">Próximamente</span>
            </div>
          </li>
        ))}
      </ul>
      <p className="disclaimer">
        Simulación referencial: las medidas, alturas y posiciones de los asientos son estimadas y pueden no coincidir
        con el recinto real. Este sitio no tiene relación con los recintos, las ticketeras ni las productoras de los
        eventos, ni con ninguna otra empresa; los nombres de recintos y sectores se usan solo para identificarlos.
        Los nombres y la distribución de los sectores corresponden a conciertos ya realizados en cada recinto y pueden
        variar de un concierto a otro.
      </p>
      <Footer />
    </main>
  )
}
