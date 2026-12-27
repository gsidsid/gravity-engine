import type { Triple } from '../simulation/schema.ts'
import type { Region, Spot } from '../simulation/survey.ts'

/** The 257 × 257 contact window spans 128 m on each side. Its outer
 * strip joins the ordinary mesh. Do not upload a packet after the ship
 * has already left the useful part, or the window has faded completely. */
export const contactReach = 120

export function usefulContact(data: Pick<Region, 'east'|'south'>, east: number, south: number) {
  const i = data.east.length >> 1
  const x = data.east[i], z = data.south[i]
  if (Math.max(Math.abs(east-x), Math.abs(south-z)) < contactReach) return [x,z] as [number,number]
}

/** Estimate where this contact window will be used from the previous
 * turnaround in simulation seconds. Very close to landing, or paused,
 * keep its central 25 cm samples directly beneath the ship. */
export function contactTarget(
  east: number, south: number, velocity: Triple, threshold: number, delay: number, limit: number,
): Spot {
  const [x,,z] = velocity
  // Leave room for the worker rounding its centre to a 4 m boundary.
  const seconds = threshold <= 6 ? 0 :
    Math.max(0, Math.min(.12, delay, (threshold-3) / Math.max(1, Math.abs(x), Math.abs(z))))
  const target = (v: number, rate: number) => Math.max(-limit, Math.min(limit, v + seconds*rate))
  return [target(east,x),target(south,z)]
}
