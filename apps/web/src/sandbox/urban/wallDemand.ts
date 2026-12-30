import type { Eye } from '../metropolis/intercity'
import { stride } from './addressBook.ts'

// These repeated commissions use a single middle drawing per design.
// Everything else retains its existing on-demand wall and interior orders.
export const sharedWall = (family: number, variant: number) =>
  variant === 0 && family >= 16 && family < 76 && (family < 46 || family >= 52)

export const wallReach = (height: number) => Math.min(954, 396 + 2.4 * height)

/** Distance to the occupied box, including the closest end of a long wall
 * and the roof under a descending camera. Reuse the rounded GPU pose. */
export function wallDistance(rows: Float32Array, i: number, eye: Eye, u: number, v: number, h: number) {
  const p = i * stride
  const x = eye.x - rows[p], y = eye.y - rows[p + 1], z = eye.z - rows[p + 2]
  const c = rows[p + 3], s = rows[p + 4]
  return Math.hypot(Math.max(0, Math.abs(c * x - s * z) - u),
    Math.max(0, Math.abs(s * x + c * z) - v), Math.max(0, y - h, -y))
}

/** Speculate only about assembly. The current eye and lens alone select
 * the draw. Keep the prediction inside the adjacent streets, even when a
 * pilot cuts to another camera, rewinds time or brakes to a stop. */
export function wallApproach(seconds = .6, limit = 320) {
  const ahead = { x: 0, y: 0, z: 0 }
  let x = 0, y = 0, z = 0, previous = -Infinity
  return (eye: Eye, time: number, cut = false) => {
    const dx = eye.x - x, dy = eye.y - y, dz = eye.z - z, dt = time - previous
    x = eye.x; y = eye.y; z = eye.z; previous = time
    const distance = Math.hypot(dx, dy, dz)
    if (cut || !(dt > 0 && dt < .6 && distance > 0 && distance < 320)) return
    const horizon = Math.min(seconds / dt, limit / distance)
    ahead.x = x + dx * horizon
    ahead.y = y + dy * horizon
    ahead.z = z + dz * horizon
    return ahead
  }
}
