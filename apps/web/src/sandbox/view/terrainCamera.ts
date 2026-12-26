import type { Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import { clamp } from '../simulation/frames'

// Keep the whole sightline clear. Sampling only the eye misses a ridge
// between camera and ship. Rotate about the ship rather than shortening
// the requested zoom or moving the point the pilot is following.
export function avoidTerrain(near: V, range: number, ground: (x: number, z: number) => number) {
  const side = Math.hypot(near.x, near.z)
  if (side < 1e-6 || !(range > 0)) return
  const dx = near.x / side,
    dz = near.z / side
  const n = clamp(Math.ceil(range / 3.6), 10, 64)
  const pad = 2.6 + Math.min(36, 0.023 * range)
  function obstruction(e: number) {
    const u = Math.cos(e),
      h = Math.sin(e)
    let rise = 0
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        d = range * t
      // Allow the first metres to leave the landing gear contact point.
      if (d < 3.4) continue
      const r = d * u,
        y = ground(dx * r, dz * r)
      if (!Number.isFinite(y)) continue
      const margin = Math.min(0.29 * d, 0.46 + pad * t)
      if (y + margin > h * d) rise = Math.max(rise, Math.atan2(y + margin, Math.max(0.001, r)) - e)
    }
    return rise
  }
  let low = Math.atan2(near.y, side),
    gap = obstruction(low)
  if (gap <= 0) return
  const top = 1.547
  let high = low
  for (let i = 0; i < 17 && gap > 0 && high < top; i++) {
    low = high
    high = Math.min(top, high + Math.min(0.2, Math.max(0.055, gap + 0.004)))
    gap = obstruction(high)
  }
  for (let i = 0; i < 7 && high - low > 0.0008; i++) {
    const mid = 0.5 * (low + high)
    if (obstruction(mid) > 0) low = mid
    else high = mid
  }
  near.set(dx * Math.cos(high), Math.sin(high), dz * Math.cos(high))
}
