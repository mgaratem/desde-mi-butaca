import { useEffect, useRef, useState, type ReactNode } from 'react'

interface Props {
  view: 'overview' | 'seat'
  /** Hay un asiento elegido al que volver. */
  hasSeat: boolean
  /** La configuración actual tiene cancha de pie. */
  canWalk: boolean
  walking: boolean
  layouts?: { id: string; label: string }[]
  layoutId: string | null
  day: boolean
  /** Recinto techado: el botón enciende las luces de la sala en vez de cambiar a día. */
  roofed: boolean
  onSeat: () => void
  onOverview: () => void
  onWalk: () => void
  onLayout: (id: string) => void
  onDay: () => void
}

const icon = (path: ReactNode) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {path}
  </svg>
)

const ICONS = {
  seat: icon(
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-4.5-4.5" />
    </>,
  ),
  overview: icon(
    <>
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>,
  ),
  walk: icon(
    <>
      <circle cx="13" cy="4" r="1.8" />
      <path d="m9.5 21 2.5-6.5 2.5 2V21M7 12l2.5-4.5 3.5.5 2 3.5 2.5 1M12 8l-.5 6.5" />
    </>,
  ),
  layout: icon(
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M8 4v4h8V4M3 12h18" />
    </>,
  ),
  moon: icon(<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />),
  sun: icon(
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>,
  ),
  bulb: icon(
    <>
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z" />
    </>,
  ),
}

/** Barra vertical en el borde derecho con las vistas y opciones del recinto. */
export function NavBar(p: Props) {
  const [menu, setMenu] = useState(false)
  const ref = useRef<HTMLElement>(null)

  // El menú de cancha se cierra al tocar fuera de la barra
  useEffect(() => {
    if (!menu) return
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setMenu(false)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [menu])

  const current = p.layouts?.find((l) => l.id === p.layoutId) ?? p.layouts?.[0]
  const item = (key: string, label: string, ic: ReactNode, onClick: () => void, opts: { active?: boolean; disabled?: boolean; title?: string } = {}) => (
    <button
      key={key}
      className={opts.active ? 'nav-item active' : 'nav-item'}
      onClick={onClick}
      disabled={opts.disabled}
      title={opts.title}
      aria-pressed={opts.active}
    >
      {ic}
      <span className="nav-label">{label}</span>
    </button>
  )

  return (
    <nav className="navbar" ref={ref} aria-label="Vistas y opciones">
      {item('seat', 'Mi asiento', ICONS.seat, p.onSeat, {
        active: p.view === 'seat' && !p.walking,
        disabled: !p.hasSeat,
        title: p.hasSeat ? undefined : 'Elige un asiento primero',
      })}
      {item('overview', 'Vista general', ICONS.overview, p.onOverview, { active: p.view === 'overview' })}
      {item('walk', 'Caminar', ICONS.walk, p.onWalk, {
        active: p.walking,
        disabled: !p.canWalk,
        title: p.canWalk ? 'Bajar a la cancha y caminar' : 'Disponible con cancha de pie',
      })}
      <hr className="nav-sep" />
      {p.layouts && current && (
        <div className="nav-menu">
          {item('layout', 'Cancha', ICONS.layout, () => setMenu((m) => !m), { active: menu, title: current.label })}
          {menu && (
            <ul role="menu">
              {p.layouts.map((l) => (
                <li key={l.id}>
                  <button
                    role="menuitemradio"
                    aria-checked={l.id === current.id}
                    className={l.id === current.id ? 'checked' : undefined}
                    onClick={() => {
                      setMenu(false)
                      if (l.id !== current.id) p.onLayout(l.id)
                    }}
                  >
                    {l.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {p.roofed
        ? item('day', 'Luces', ICONS.bulb, p.onDay, { active: p.day, title: p.day ? 'Apagar luces de la sala' : 'Encender luces de la sala' })
        : item('day', p.day ? 'Noche' : 'Día', p.day ? ICONS.moon : ICONS.sun, p.onDay)}
    </nav>
  )
}
