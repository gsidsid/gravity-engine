/** How many different vehicles one moving batch can tell apart. */
export const lots = 61
/** A lot from 1 to `lots` + 1 for a vehicle that starts its day at this place.
 * Odd lots carry a body or a load of another make than the cab. */
export function lotOf(x: number, z: number, role: number, loaded = false) {
  let h = 0x9e3779b9
  for (const v of [Math.round(x * 8), Math.round(z * 8), role]) {
    h = Math.imul(h ^ v, 0x85ebca6b)
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
    h ^= h >>> 16
  }
  const lot = 1 + ((h >>> 0) % lots)
  return lot % 2 === Number(loaded) ? lot : lot + 1
}
