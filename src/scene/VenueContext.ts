import { createContext, useContext } from 'react'
import type { VenueEntry } from '../venues/index.ts'

export const VenueContext = createContext<VenueEntry | null>(null)

/** Lugar que se está mostrando; disponible dentro de la escena y del panel. */
export function useVenue() {
  const v = useContext(VenueContext)
  if (!v) throw new Error('useVenue fuera de VenueContext')
  return v
}
