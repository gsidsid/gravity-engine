import { primeElevations } from './elevations'
import { primeStreets } from './streetQueue'

// This entry may start fetching the roof atlas and building the street
// library before any city models have been parsed on the main thread.
export function prepareCity(theme: Parameters<typeof primeElevations>[0], preparing = false) {
  primeElevations(theme)
  primeStreets(theme, preparing)
}
