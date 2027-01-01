import type { LandData } from './field.ts'

// Up to 3 m of root jitter and another 2.5 m to either side for the
// centred differences in barren(). Use terrain slopes only inside this rim.
export const plantingRim = 5.5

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
  let low = Infinity, high = -Infinity, rise = 0
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const k = j * n + i, h = heights[k]
      if (!Number.isFinite(h)) return
      low = Math.min(low, h)
      high = Math.max(high, h)
      if (pad >= plantingRim) {
        if (i > i0) rise = Math.max(rise, Math.abs(h - heights[k - 1]))
        if (j > j0) rise = Math.max(rise, Math.abs(h - heights[k - n]))
      }
    }
  }
  // Triangle interpolation is a convex combination. Allow for rounding.
  const guard = 1e-10 * Math.max(1, Math.abs(low), Math.abs(high))
  const sea = data.sea
  return {
    low: low - guard,
    high: high + guard,
    // Each triangle has one grid edge per axis. Across any number of
    // triangles an axis slope <= .23 keeps grade <= 1-1/√(1+2·.23²) < .05.
    gentle: pad >= plantingRim && rise + 2 * guard < 0.23 * step,
    submerged: !!data.globe && sea !== undefined && high + guard < sea - 0.5,
  }
}
