import { add, dot, scale, sub } from '../simulation/frames.ts'
import { seatOf } from '../simulation/stations.ts'
import type { Place } from '../simulation/worlds.ts'

type Pair = [number, number]
export type PoolFrame = {
  axis: Pair
  origin: Pair
  swell: Pair
  chop: Pair
  grain: Pair
}

// Metres per repeat of the three wind bands, in wave coordinates.
export const swell = [319, 675],
  chop = [68, 146],
  grain = [14, 33]
export const skew = [0.84, 0.54]

export function poolFrame([x, z]: Pair): PoolFrame {
  const length = Math.hypot(x, z)
  return {
    axis: length ? [x / length, z / length] : [1, 0],
    origin: [0, 0],
    swell: [0, 0],
    chop: [0, 0],
    grain: [0, 0],
  }
}

const wrap = (v: number) => v - Math.floor(v)

/** Transfer at the ship, where even the smallest waves are visible. Keep
 * each offset in turns, folded in double precision before reaching WGSL.
 * The new survey can start 126 km from its station. The GPU subtracts
 * that local origin before rotating the short distance to each fragment. */
export function carryPool(
  frame: PoolFrame,
  previous: Place,
  next: Place,
  from: Pair,
  to: Pair,
): PoolFrame | undefined {
  // A flight from space can replace a chart behind the horizon. There
  // is no common surface to align at that point.
  if (![...from, ...to].every(Number.isFinite)) return
  const a = seatOf(previous),
    b = seatOf(next)
  const [c, s] = frame.axis
  // Parallel transport along the great circle. Identical chart bearings
  // can have opposite physical directions on a pass over a pole.
  const along = sub(scale(a.east, c), scale(a.north, s))
  const turns = 1 + dot(a.up, b.up)
  if (turns <= 0) return
  const moved = sub(along, scale(add(a.up, b.up), dot(along, b.up) / turns))
  const result = poolFrame([dot(moved, b.east), -dot(moved, b.north)])
  const dx = from[0] - frame.origin[0],
    dz = from[1] - frame.origin[1]
  const x = dx * c + dz * s,
    z = dz * c - dx * s
  result.origin = to
  result.swell = [wrap(frame.swell[0] + x / swell[0]), wrap(frame.swell[1] + z / swell[1])]
  result.chop = [
    wrap(frame.chop[0] + (skew[0] * x - skew[1] * z) / chop[0]),
    wrap(frame.chop[1] + (skew[1] * x + skew[0] * z) / chop[1]),
  ]
  result.grain = [wrap(frame.grain[0] + x / grain[0]), wrap(frame.grain[1] + z / grain[1])]
  return result
}
