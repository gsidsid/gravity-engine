import { shares } from '../simulation/stations.ts'
import type { Place } from '../simulation/worlds.ts'
import { lattice } from './field.ts'

/** The slow pattern of groves and clearings, about 0 to 1. It is measured from
 * the stations around a place, so it stays put when a flight changes its chart. */
export function groves(seed: number, place?: Place) {
  const noise = lattice(seed)
  const over = (pattern: (x: number, z: number) => number) => (x: number, z: number) => {
    let sum = 0
    for (const [weight, east, south] of shares(place, x, z)) sum += weight * pattern(east, south)
    return sum
  }
  return {
    band: over((x, z) => {
      const warp = 184 * noise(x / 289, z / 390)
      return (
        0.43 * noise((x + warp) / 682, (z - x * 0.33) / 273) +
        0.287 * noise((x + 0.55 * warp) / 191, z / 132) +
        0.144 * noise(x / 63, z / 92) +
        0.139 * noise(z / 27, x / 46)
      )
    }),
    /** Metres over which a wood thins out towards a graded site. */
    rim: (x: number, z: number) => 54 + 135 * noise(x / 184, z / 143),
  }
}
