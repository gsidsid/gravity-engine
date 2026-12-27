// Requested only by a port flight. The exact roof maps can arrive while
// platform, guideway and street geometry are still being prepared.
import { portTheme } from '../berths/reserve'
import { regionalTransit as transit } from '../metropolis'
import { neighbourhoods as streets } from '../urban'
import { primeElevations } from './elevations'
export { primeElevations }

export function regionalTransit(...input: Parameters<typeof transit>) {
  primeElevations(portTheme(input[2].theme))
  return transit(...input)
}

export function neighbourhoods(...input: Parameters<typeof streets>) {
  primeElevations(input[3])
  return streets(...input)
}
