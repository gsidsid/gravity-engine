import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { mapRoofs } from '../urban/daylight/relief'
import type { Study } from '../urban/daylight/roofs'
import { addressModel } from '../urban/models'

/** Everything needed to draw one shared city building. Placements, the
 * live daylight map and the camera stay with the scene. */
export type StreetModel = {
  theme: PortTheme
  family: number
  variant: number
  level: number
  roof?: Study
}

export function drawStreet(g: Works, { theme, family, variant, level, roof }: StreetModel) {
  addressModel(g, theme, family, variant, level)
  if (roof) mapRoofs(g, roof, level)
}
