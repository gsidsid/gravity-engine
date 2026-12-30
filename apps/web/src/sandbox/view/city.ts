import { portTheme } from '../berths/reserve'
import { regionalTransit as transit } from '../metropolis'
import { neighbourhoods as streets } from '../urban'
import { prepareCity } from './cityEntry'
import { primePaths } from '../urban/paths'

export function regionalTransit(...input: Parameters<typeof transit>) {
  prepareCity(portTheme(input[2].theme))
  primePaths(input[1], input[3], portTheme(input[2].theme))
  return transit(...input)
}

export function neighbourhoods(...input: Parameters<typeof streets>) {
  prepareCity(input[3])
  return streets(...input)
}
