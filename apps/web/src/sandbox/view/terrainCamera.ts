import type { Vector3 as V } from '@babylonjs/core/Maths/math.vector'

// Keep the whole sightline clear. Sampling only the eye misses a ridge
// between camera and ship. Rotate about the ship rather than shortening
// the requested zoom or moving the point the pilot is following.
export function avoidTerrain(near: V, range: number, ground: (x: number, z: number) => number) {
  const side = Math.hypot(near.x, near.z)
  if (side < 1e-6 || range < 3.4 || !Number.isFinite(range + side + near.y)) return
  const dx = near.x / side,
    dz = near.z / side
  // Anchor the profile on the ground along this bearing. A distant eye
  // must not move the first check past a cliff next to the ship. Start
  // closer than a 2 m tile cell, then spread probes by 1/16 of distance.
  // Join the original outer lattice exactly at its 16th interval.
  const stride = Math.max(3.6, range / 64)
  const edge = stride * 16
  const advance = (x: number) =>
    x < edge ? Math.min(edge, x + Math.max(1.5, x / 16)) : x + stride
  const profile: number[] = []
  const pad = 2.6 + Math.min(36, 0.023 * range)
  const maxStep = 0.2
  function obstruction(e: number, threshold = maxStep) {
    const u = Math.cos(e),
      h = Math.sin(e),
      end = range * u
    let rise = 0
    for (let i = 0, x = 1.5; ; i++, x = advance(x)) {
      const last = x >= end
      const r = last ? end : x
      const d = last ? range : r / u
      // Allow the first metres to leave the landing gear contact point.
      if (d < 3.4) continue
      // Only the endpoint moves during the pitch search. Never reuse
      // a height across frames, drags or terrain handoffs.
      const y = last ? ground(dx * r, dz * r) : (profile[i] ??= ground(dx * r, dz * r))
      const margin = Math.min(0.29 * d, 0.46 + pad * (d / range))
      if (Number.isFinite(y) && y + margin > h * d) {
        rise = Math.max(rise, Math.atan2(y + margin, Math.max(0.001, r)) - e)
        // A capped step cannot grow any further. Bisection needs only the sign.
        if (rise > threshold) return rise
      }
      if (last) break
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
    high = Math.min(top, high + Math.min(maxStep, Math.max(0.055, gap + 0.004)))
    gap = obstruction(high)
  }
  // With the profile already sampled, resolve pitch below a screen pixel.
  for (let i = 0; i < 11 && high - low > 0.00008; i++) {
    const mid = 0.5 * (low + high)
    if (obstruction(mid, 0) > 0) low = mid
    else high = mid
  }
  near.set(dx * Math.cos(high), Math.sin(high), dz * Math.cos(high))
}
