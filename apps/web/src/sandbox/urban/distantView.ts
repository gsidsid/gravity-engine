import type { Eye } from '../metropolis/intercity'

// The near survey reaches 1640 m, including camera approach reservations.
// Even at maximum travel the first retained street is still outside it.
export const distantStreet = 1900
const travel = 144, turn = .022

/** Validity of a world-space draw list between two camera surveys. The
 * camera can move independently of the ship. One changes projection and
 * the other changes the origin of the chart's parabolic displacement. */
export function distantView(eye: Eye, ship: Eye, lens: Float64Array, pixel: number, bend: number) {
  const anchor = { x: eye.x, y: eye.y, z: eye.z }, origin = { x: ship.x, z: ship.z }, clip = lens.slice()
  const offset = Math.hypot(eye.x - ship.x, eye.z - ship.z)
  function holds(now: Eye, vessel: Eye, next: Float64Array, grain: number, curve: number) {
    if (bend !== curve || Math.abs(grain - pixel) > .04 * pixel ||
        Math.hypot(now.x - anchor.x, now.y - anchor.y, now.z - anchor.z) > travel ||
        Math.hypot(vessel.x - origin.x, vessel.z - origin.z) > travel) return false
    // Side planes are measured at the camera. Near and far share the
    // view axis, and carry their own lens offsets at indices 19 and 20.
    for (let i = 0; i < 20; i += 4) {
      if ((next[i] - clip[i]) ** 2 + (next[i + 1] - clip[i + 1]) ** 2 +
          (next[i + 2] - clip[i + 2]) ** 2 > turn ** 2 ||
          Math.abs(next[i + 3] - clip[i + 3]) > 1) return false
    }
    return Math.abs(next[20] - clip[20]) <= 1
  }
  function margin(radius: number) {
    // Any point within radius moves at most travel relative to the lens,
    // plus the change in its height k*r². The rotating plane can move by
    // turn times the old bent range. Allow for lens offsets and rounding.
    const far = radius + offset
    return 12 + travel + Math.abs(bend) * travel * (2 * far + travel) +
      turn * (radius + Math.abs(bend) * far * far)
  }
  return { holds, margin }
}
