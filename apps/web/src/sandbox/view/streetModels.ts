import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import type { Ward } from '../urban/chart'
import { mapRoofs } from '../urban/daylight/relief'
import type { Study } from '../urban/daylight/roofs'
import { matchCover } from '../urban/roofline/outlines'
import { addressModel } from '../urban/models'

/** Everything needed to draw one shared city building. Placements, the
 * live daylight map and the camera stay with the scene. */
export type StreetModel = {
  theme: PortTheme
  family: number
  variant: number
  level: number
  roof?: Study
  alternate?: boolean
}

/** The alternate building has the same footprint, eave line and station
 * of every window. Advance the high bit by the golden angle per lease.
 * Adjacent street contracts then alternate in groups of one or two. */
export function secondHouse(ward: Ward, index: number) {
  const start = Math.imul(ward[11] ^ ward[8], 0x85ebca6b)
  return ((start + Math.imul(index - ward[8], 0x61c88647)) | 0) < 0
}

export function drawStreet(g: Works, { theme, family, variant, level, roof, alternate }: StreetModel) {
  addressModel(g, theme, family, variant, level, alternate)
  if (roof) {
    mapRoofs(g, roof, level)
    if (!level && alternate && family < 3) matchCover(g)
  }
}
