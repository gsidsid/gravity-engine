import type { Ward } from '../chart'

// Both through lanes share the right of way. The perpendicular route is
// pedestrian only. A walking party can use the full central strip for 15 s,
// followed by a clearance interval before either direction is released.
export const cycle = 67
export const walk = 15
export const green = 17.4
export const amber = 58.6
export const red = 62.3

/** Streets have distinct controllers. Seeded progression along each block
 * gives conjoining signals a wave at city speed, with a longer lead-in on
 * the busier streets. The phase is in simulation seconds, including seeks. */
export function walkTime(w: Ward, seconds: number) {
  const axis = Math.abs(w[6]) >= Math.abs(w[7]) ? w[0] : w[1]
  const noise = (Math.imul(w[11] >>> 2, 0x27d4eb2d) >>> 0) / 4294967296
  return seconds - axis / (w[11] & 2 ? 10.96 : 7.38) - (w[11] & 2 ? 7 : 21) * noise
}

export function phase(time: number) {
  return time - cycle * Math.floor(time / cycle)
}

export function walkPhase(w: Ward, seconds: number) {
  return phase(walkTime(w, seconds))
}
