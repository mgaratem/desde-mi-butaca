import { useEffect, useState } from 'react'
import type { Seat } from './venues/types.ts'
import { venues, withLayout } from './venues/index.ts'
import type { CrowdMode } from './venues/crowd.ts'
import { VenueScene } from './scene/VenueScene.tsx'
import { Donate } from './ui/Donate.tsx'
import { NavBar } from './ui/NavBar.tsx'
import { VenueContext } from './scene/VenueContext.ts'
import { walkInput } from './scene/walk.ts'
import { Footer } from './ui/Footer.tsx'
import { SeatPicker } from './ui/SeatPicker.tsx'
import { VenueMenu } from './ui/VenueMenu.tsx'

const seatName = (s: Seat) =>
  s.standing
    ? `${s.label} · De pie, fila ${s.row} · Posición ${s.number}`
    : s.bench
      ? `${s.label} · Grada ${s.row} · Posición ${s.number}`
      : `${s.label} · Fila ${s.rowLabel ?? s.row} · Asiento ${s.number}`

// Link directo: ?lugar=<id>&cancha=<id>&luz=dia&publico=<gente|celulares>&sector=<id>&fila=<n>&asiento=<n>
const CROWD_PARAM = { gente: 'people', celulares: 'phones' } as const

function readUrl() {
  const q = new URLSearchParams(location.search)
  const entry = venues.find((v) => v.id === q.get('lugar'))
  const layoutId = entry?.layouts?.some((l) => l.id === q.get('cancha')) ? q.get('cancha') : null
  const seat =
    (entry ? withLayout(entry, layoutId) : null)?.seats.find(
      (s) => s.sectorId === q.get('sector') && s.row === Number(q.get('fila')) && s.number === Number(q.get('asiento')),
    ) ?? null
  const crowd: CrowdMode = (entry?.crowd && CROWD_PARAM[q.get('publico') as keyof typeof CROWD_PARAM]) || 'off'
  return { venueId: entry?.id ?? null, layoutId, day: q.get('luz') === 'dia', crowd, seat }
}

function writeUrl(venueId: string | null, layoutId: string | null, day: boolean, crowd: CrowdMode, seat: Seat | null) {
  const q = new URLSearchParams()
  if (venueId) q.set('lugar', venueId)
  if (venueId && layoutId) q.set('cancha', layoutId)
  if (venueId && day) q.set('luz', 'dia')
  if (venueId && crowd !== 'off') q.set('publico', crowd === 'phones' ? 'celulares' : 'gente')
  if (seat) {
    q.set('sector', seat.sectorId)
    q.set('fila', String(seat.row))
    q.set('asiento', String(seat.number))
  }
  const search = q.toString()
  history.replaceState(null, '', search ? `?${search}` : location.pathname)
}

const SITE = 'Desde Mi Butaca'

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

/** Estaturas para elegir, en centímetros. */
const HEIGHTS = Array.from({ length: 81 }, (_, i) => 130 + i)

function App() {
  const [venueId, setVenueId] = useState<string | null>(initial.venueId)
  const [selected, setSelected] = useState<Seat | null>(initial.seat)
  const [hovered, setHovered] = useState<Seat | null>(null)
  const [view, setView] = useState<'overview' | 'seat'>(initial.seat ? 'seat' : 'overview')
  const [reset, setReset] = useState(0)
  const [layoutId, setLayoutId] = useState<string | null>(initial.layoutId)
  const [day, setDay] = useState(initial.day)
  const [crowd, setCrowd] = useState<CrowdMode>(initial.crowd)
  const [heightCm, setHeightCm] = useState(170)
  // Escena que ya dibujó sus primeros cuadros; mientras no coincida con la actual se muestra la pantalla de carga
  const [readyKey, setReadyKey] = useState<string | null>(null)

  useEffect(() => {
    writeUrl(venueId, layoutId, day, crowd, selected)
    updateHead(venueId, selected)
  }, [venueId, layoutId, day, crowd, selected])

  const select = (seat: Seat) => {
    setSelected(seat)
    setHovered(null)
    setView('seat')
  }

  const leave = () => {
    setVenueId(null)
    setLayoutId(null)
    setCrowd('off')
    setSelected(null)
    setHovered(null)
    setView('overview')
  }

  // Otra configuración de cancha cambia las butacas: se vuelve a la vista general
  const pickLayout = (id: string) => {
    setLayoutId(id)
    setSelected(null)
    setHovered(null)
    setView('overview')
  }

  if (!venueId) return <VenueMenu onPick={setVenueId} />
  const base = venues.find((v) => v.id === venueId)!
  const entry = withLayout(base, layoutId)
  const roofed = entry.venue.roof.kind !== 'open'
  const floorIds = new Set(entry.venue.sectors.filter((s) => s.kind === 'floor').map((s) => s.id))
  const walking = view === 'seat' && !!selected && floorIds.has(selected.sectorId)

  // Caminar: desde la posición de pie elegida o, si no hay, desde el centro de la última zona de pie
  const walk = () => {
    if (selected && floorIds.has(selected.sectorId)) return setView('seat')
    const lastFloor = [...floorIds].at(-1)
    const spots = entry.seats.filter((s) => s.sectorId === lastFloor)
    if (!spots.length) return
    const midZ = (Math.min(...spots.map((s) => s.z)) + Math.max(...spots.map((s) => s.z))) / 2
    const near = (s: Seat) => s.x ** 2 + (s.z - midZ) ** 2
    select(spots.reduce((a, b) => (near(b) < near(a) ? b : a)))
  }

  // Restablecer: vuelve a la vista general inicial, sin asiento elegido
  const resetView = () => {
    setSelected(null)
    setHovered(null)
    setView('overview')
    setReset((n) => n + 1)
  }
  // Botón de caminata en pantalla: mueve mientras se mantiene presionado
  const walkButton = (label: string, text: string, forward: number, right: number) => (
    <button
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        Object.assign(walkInput, { forward, right })
      }}
      onPointerUp={() => Object.assign(walkInput, { forward: 0, right: 0 })}
      onPointerCancel={() => Object.assign(walkInput, { forward: 0, right: 0 })}
    >
      {text}
    </button>
  )

  const sceneKey = `${entry.id}/${layoutId ?? ''}`
  const layoutLabel = base.layouts?.find((l) => l.id === layoutId)?.label ?? base.layouts?.[0].label

  return (
    <VenueContext.Provider value={entry}>
      <main className={hovered && view === 'overview' ? 'app pointing' : 'app'}>
        <VenueScene
          key={sceneKey}
          selected={selected}
          hovered={hovered}
          view={view}
          onHover={setHovered}
          onSelect={select}
          reset={reset}
          day={day}
          crowd={crowd}
          height={heightCm / 100}
          onReady={() => setReadyKey(sceneKey)}
        />
        <div className={readyKey === sceneKey ? 'loading done' : 'loading'} aria-hidden={readyKey === sceneKey}>
          <p className="loading-kicker">Cargando recinto</p>
          <h2>{entry.name}</h2>
          {layoutLabel && <p className="loading-layout">{layoutLabel}</p>}
          <div className="loading-bar" />
        </div>

        <div className="topbar">
          <header className="panel brand">
            <h1>Desde Mi Butaca</h1>
            <p>
              {entry.name} · {entry.location}
            </p>
            {entry.note && <p className="note">{entry.note}</p>}
            <button className="link tip-below" data-tip="Vuelve a la lista de recintos" onClick={leave}>
              ← Cambiar recinto
            </button>
          </header>
          <Donate />
        </div>

        <section className="panel info">
          <div className="info-row">
            {crowd !== 'off' && <p className="warn">Público simulado</p>}
            {view === 'seat' && (
              <label className="height">
                Tu estatura
                <select value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))}>
                  {HEIGHTS.map((cm) => (
                    <option key={cm} value={cm}>
                      {(cm / 100).toFixed(2).replace('.', ',')} m
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {view === 'overview' ? (
            <>
              <p className="seat">{hovered ? seatName(hovered) : 'Elige un asiento'}</p>
              <p className="hint">
                <span className="pointer-only">Usa los menús o haz click en un asiento del modelo. Arrastra para girar y usa la rueda para acercarte al punto bajo el cursor.</span>
                <span className="touch-only">Usa los menús o toca un asiento. Arrastra para girar y pellizca para acercarte.</span>
              </p>
              <SeatPicker selected={selected} onSelect={select} />
              <button className="link" data-tip="Vuelve a la vista inicial y quita el asiento elegido" onClick={resetView}>
                Restablecer vista
              </button>
            </>
          ) : (
            selected && (
              <>
                <p className="seat">{seatName(selected)}</p>
                {selected.estimated && <p className="warn">Ubicación estimada: este sector no tiene filas ni asientos numerados.</p>}
                <p className="hint">
                  Arrastra para mirar alrededor.
                  {walking && (
                    <>
                      <span className="pointer-only"> Usa las flechas o W, A, S, D para caminar por la cancha.</span>
                      <span className="touch-only"> Mantén presionadas las flechas para caminar por la cancha.</span>
                    </>
                  )}
                </p>
                {walking && (
                  <div className="walk touch-only">
                    {walkButton('Caminar hacia la izquierda', '←', 0, -1)}
                    {walkButton('Caminar hacia adelante', '↑', 1, 0)}
                    {walkButton('Caminar hacia atrás', '↓', -1, 0)}
                    {walkButton('Caminar hacia la derecha', '→', 0, 1)}
                  </div>
                )}
                <SeatPicker selected={selected} onSelect={select} />
              </>
            )
          )}
        </section>

        <NavBar
          view={view}
          hasSeat={!!selected}
          canWalk={floorIds.size > 0}
          walking={walking}
          layouts={base.layouts}
          layoutId={layoutId}
          crowd={entry.crowd ? crowd : undefined}
          day={day}
          roofed={roofed}
          onSeat={() => setView('seat')}
          onOverview={() => setView('overview')}
          onWalk={walk}
          onLayout={pickLayout}
          onCrowd={setCrowd}
          onDay={() => setDay((d) => !d)}
        />

        <Footer className="overlay" />
      </main>
    </VenueContext.Provider>
  )
}

export default App
