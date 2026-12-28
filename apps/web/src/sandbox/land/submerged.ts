import { natives } from '../genesis/natives.ts'
import { plots } from '../simulation/stations.ts'
import type { LandData } from './field.ts'

// Seedlings of a tall parent can fall outside their 32 m plot. heightOf
// scales by at most 1.10 × 1.12. The four original forms stay below 32 m.
// Include the widest cohort offset, low shoots, and wandering shrubs.
const tallest = Math.max(32, ...natives.map(n => n.genome.height_m * 1.10 * 1.12))
const drift = Math.ceil(Math.max(8, .35 + .035 * tallest * 1.7, (1.6 + .224 * tallest) * 2.19)) + 1

/** A proof that every root in a rectangle fails the depth test in emit.
 * Corners alone cannot rule out a narrow island. Check every vertex that
 * contributes to the triangles of elevation(), including the coarse rim. */
export function openWater(data: LandData, side: number) {
  const { sea, seat, axis, south = axis, vertices } = data
  if (!seat || sea === undefined || !Number.isFinite(sea) || !data.globe) return false
  const width = Math.sqrt(seat.heights.length), half = (width - 1) / 2
  if (!Number.isInteger(half) || half < 1 || !(seat.step > 0)) return false
  const limit = sea - .61
  for (let i = 0; i < seat.heights.length; i++) if (!(seat.heights[i] < limit)) return false
  // Include the last plot scattering visits beyond either edge of its square.
  const at = data.at ?? [0, 0], far = Math.min(seat.step * half, 6700)
  const size = (Math.ceil(2 * far / side) + 2) * side
  for (const owner of plots(data.place, at, far)) {
    const [u, v] = owner.from(...at)
    const x = Math.floor((u - far) / side) * side, z = Math.floor((v - far) / side) * side
    // between() is a projective map. If all four denominators are positive
    // the image lies in the hull of the transformed corners.
    const a = owner.to(x - drift, z - drift), b = owner.to(x + size + drift, z - drift)
    const c = owner.to(x - drift, z + size + drift), d = owner.to(x + size + drift, z + size + drift)
    const x0 = Math.min(a[0], b[0], c[0], d[0]) - 1, x1 = Math.max(a[0], b[0], c[0], d[0]) + 1
    const z0 = Math.min(a[1], b[1], c[1], d[1]) - 1, z1 = Math.max(a[1], b[1], c[1], d[1]) + 1
    if (!Number.isFinite(x0 + z0 + x1 + z1)) return false
    // The east and south boundaries themselves use the coarse triangles.
    const n = axis.length
    if (n < 2 || south.length !== n) return false
    let left = 0, top = 0, right = n - 1, bottom = n - 1
    while (left < n - 2 && axis[left + 1] < x0) left++
    while (top < n - 2 && south[top + 1] < z0) top++
    while (right > 1 && axis[right - 1] > x1) right--
    while (bottom > 1 && south[bottom - 1] > z1) bottom--
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++)
        if (!(vertices[(j * n + i) * 4] < limit)) return false
  }
  return true
}
