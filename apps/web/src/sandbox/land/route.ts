import type { Triple } from '../simulation/schema.ts'
import type { Region, Spot } from '../simulation/survey.ts'

type Track = { x: number; z: number; y?: number }

/** The first two seconds of a sustained bank, in four half-second chords.
 * Derive elapsed flight time from travel, not frame cadence. A paused
 * picture, a chart jump or a reversal cannot start an artificial turn. */
export function flightArc() {
  const legs = Array.from({length:4}, () => ({x:0, z:0, dx:0, dz:0}))
  let rate = 0, drop = 0
  function follow(previous: Track, next: Track, distance: number) {
    const from = Math.hypot(previous.x, previous.z), to = Math.hypot(next.x, next.z)
    const dt = 2 * distance / (from + to)
    const angle = Math.atan2(previous.x * next.z - previous.z * next.x,
      previous.x * next.x + previous.z * next.z)
    if (!(from > 256 && to > 256 && dt > 0 && dt < .5 && Math.abs(angle) < .25)) {
      rate = drop = 0
      return false
    }
    // Blend heading over a fifth of a second. The simulation can emit
    // several samples of one bearing followed by a single larger delta.
    rate = (.2 * rate + angle) / (.2 + dt)
    // Measure the downward acceleration over the same window. Bound a
    // sudden control change like a bank at the maximum predicted rate.
    const sink = (previous.y ?? 0) - (next.y ?? 0)
    drop = Math.max(0, Math.min(.5 * to, (.2 * drop + sink) / (.2 + dt)))
    if (Math.abs(rate) < .01 || Math.abs(rate) > .5) return false
    const c = Math.cos(.5 * rate), s = Math.sin(.5 * rate)
    const along = s / rate, side = (1 - c) / rate
    let x = 0, z = 0, dx = next.x * along - next.z * side, dz = next.z * along + next.x * side
    for (const leg of legs) {
      leg.x = x; leg.z = z
      leg.dx = 2 * dx; leg.dz = 2 * dz
      x += dx; z += dz
      const turn = c * dx - s * dz
      dz = s * dx + c * dz
      dx = turn
    }
    return true
  }
  /** Entry time for a square relative to the eye, including contacts
   * between samples. The near edge belongs to the tile on the right. */
  function entry(west: number, north: number, east: number, south: number, seconds: number) {
    for (let k = 0; k < legs.length && k * .5 < seconds; k++) {
      const {x,z,dx,dz} = legs[k]
      if ((!dx && (x < west || x >= east)) || (!dz && (z < north || z >= south))) continue
      const start = Math.max(0, dx ? ((dx > 0 ? west : east) - x) / dx : 0,
        dz ? ((dz > 0 ? north : south) - z) / dz : 0)
      const end = Math.min(.5, seconds - k * .5, dx ? ((dx > 0 ? east : west) - x) / dx : .5,
        dz ? ((dz > 0 ? south : north) - z) / dz : .5)
      if (start <= end) return k * .5 + start
    }
    return Infinity
  }
  return { follow, entry, get rate() { return rate }, get drop() { return drop } }
}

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
  const seconds = threshold <= 6 ? 0 :
    Math.max(0, Math.min(.12, delay, (threshold-3) / Math.max(1, Math.abs(x), Math.abs(z))))
  // The worker snaps the centre to the nearest 4 m, then samples 128 m
  // farther out. Keep the last full window while a new chart is arriving.
  const bound = 4 * Math.floor(limit / 4)
  const target = (v: number, rate: number) => Math.max(-bound, Math.min(bound, v + seconds*rate))
  return [target(east,x),target(south,z)]
}
