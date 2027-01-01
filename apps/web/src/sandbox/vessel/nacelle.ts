import { profile, ramp, type HullShape } from './shape.ts'

// Stations of the installed side-engine fairing. Keep this math pure:
// collision shapes, exterior panels and break planes use the same loft.
const rows = [
  { x: -10.035, center: 0, width: 3.079, height: 3.107, curvature: 2 },
  { x: -9.42, center: 0, width: 3.569, height: 3.35, curvature: 2.082 },
  { x: -9.045, center: 0, width: 3.846, height: 3.507, curvature: 2.137 },
  { x: -7.388, center: 0.017, width: 4.2, height: 3.951, curvature: 2.327 },
  { x: -5.73, center: 0.017, width: 4.011, height: 3.816, curvature: 2.45 },
  { x: -3.876, center: 0.056, width: 3.544, height: 3.38, curvature: 2.32 },
  { x: -1.49, center: 0.103, width: 2.788, height: 2.72, curvature: 2.083 },
  { x: 1.647, center: 0.097, width: 2.164, height: 1.749, curvature: 2.27 },
  { x: 4.365, center: 0.088, width: 1.357, height: 1.371, curvature: 2.46 },
  { x: 6.317, center: 0.114, width: 0.81, height: 0.749, curvature: 2.343 },
]

const shroud = profile(rows)
export const nacelleStations = [-12, -11.07, ...rows.filter(s => s.x <= 1.647).map(s => s.x), 2.4]
export const nacelleOffset = (x: number) =>
  4.55 - 0.137 * ramp(-8.554, -5.616, x) - 2.957 * ramp(-5.316, 7.843, x)

// At the stern the joint steps inboard, clear of the cooling channels.
export const nacelleCut = (x: number) => 2.92 + .43 * ramp(-9.32, -8.55, x) + Math.max(0, x - 2.4)

export function nacelle(shape: HullShape, x: number) {
  if (x < rows[0].x) {
    const diameter = 2 * (1.2 + .26 * ramp(-12, -11.07, x))
    return { x, center: 0, width: diameter, height: diameter, curvature: 2 }
  }
  const b = shroud(x)
  const taper = ramp(-5.119, -1.93, x)
  b.width *= 1 + (shape.fairingWidth - 1) * taper
  b.height *= 1 + (shape.crown - 1) * taper
  return b
}
