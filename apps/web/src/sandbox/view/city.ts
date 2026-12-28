// Requested only by a port flight. The exact roof maps can arrive while
// platform, guideway and street geometry are still being prepared.
import { portTheme } from '../berths/reserve'
import { regionalTransit as transit } from '../metropolis'
import { neighbourhoods as streets } from '../urban'
import { primeElevations as survey } from './elevations'
import { primeStreets } from './streetQueue'
import { primePaths } from '../urban/paths'
export { primeArrival } from './streetQueue'

export function primeElevations(theme: Parameters<typeof survey>[0]) {
  survey(theme)
  primeStreets(theme)
}

export function regionalTransit(...input: Parameters<typeof transit>) {
  primeElevations(portTheme(input[2].theme))
  primePaths(input[1], input[3], portTheme(input[2].theme))
  return transit(...input)
}

export function neighbourhoods(...input: Parameters<typeof streets>) {
  primeElevations(input[3])
  return streets(...input)
}
