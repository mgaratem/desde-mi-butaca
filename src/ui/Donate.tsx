import { useRef } from 'react'

/** Medios de aporte, en el orden en que se muestran. */
const METHODS = [{ id: 'mercadopago', label: 'Mercado Pago', href: 'https://link.mercadopago.cl/desdemibutaca' }]

const heart = (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
    <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2 0 3.5 1.1 5.1 3 1.6-1.9 3.1-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z" />
  </svg>
)

/** Botón "Apoya este proyecto" con un diálogo para elegir el medio de aporte. */
export function Donate() {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button className="donate tip-below tip-end" data-tip="Elige cómo hacer un aporte" onClick={() => dialog.current?.showModal()}>
        {heart}
        Apoya este proyecto
      </button>
      <dialog
        ref={dialog}
        className="donate-dialog"
        aria-labelledby="donate-title"
        // Un click en el fondo, fuera del contenido, cierra el diálogo
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className="donate-body">
          <button className="donate-close" aria-label="Cerrar" onClick={() => dialog.current?.close()}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <h2 id="donate-title">Apoya este proyecto</h2>
          <p>Desde Mi Butaca es gratuito. Si te sirvió para elegir tu asiento, puedes apoyar su desarrollo con un aporte.</p>
          <ul>
            {METHODS.map((m) => (
              <li key={m.id}>
                <a href={m.href} target="_blank" rel="noopener noreferrer">
                  {m.label}
                  <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  )
}
