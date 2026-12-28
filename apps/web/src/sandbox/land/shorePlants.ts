import type { LandData } from './field.ts'

/** Bounds on every point in a planting square, including any jitter.
 * Outside the even grid, elevation() switches interpolants.
 * In that case run the ordinary point tests, likewise at a survey edge. */
export function plotBounds(data: LandData, x: number, z: number, side: number, pad = 0) {
  const { seat } = data
  if (!seat || !(seat.step > 0) || !Number.isFinite(seat.step)) return
  const { heights, step } = seat
  const n = Math.sqrt(heights.length)
  if (!Number.isInteger(n)) return
  const [east, south] = data.at ?? [0, 0], half = (n - 1) / 2
  const i0 = Math.floor((x - pad - east) / step + half),
    j0 = Math.floor((z - pad - south) / step + half),
    i1 = Math.floor((x + side + pad - east) / step + half) + 1,
    j1 = Math.floor((z + side + pad - south) / step + half) + 1
  if (!(i0 >= 0 && j0 >= 0 && i1 < n && j1 < n)) return
  let low = Infinity, high = -Infinity
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const h = heights[j * n + i]
      if (!Number.isFinite(h)) return
      low = Math.min(low, h)
      high = Math.max(high, h)
    }
  }
  // Triangle interpolation is a convex combination. Allow for rounding.
  const guard = 1e-10 * Math.max(1, Math.abs(low), Math.abs(high))
  const sea = data.sea
  return {
    low: low - guard,
    high: high + guard,
    submerged: !!data.globe && sea !== undefined && high + guard < sea - 0.5,
  }
}
