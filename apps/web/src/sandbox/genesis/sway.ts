import type { Airflow, Triple } from '../particles/airflow.ts'

// How a plant with branches moves in the air. Three parts, each at its own
// pace: the stem leans and swings slowly, the boughs bounce on it and stream to
// lee, and the leaves flutter. All follow the airflow that also carries snow,
// dust and rain, so a gust reaches a tree together with what it carries.
//
// The first two depend only on the place in the tree. Wood, leaves and every
// distant form of the same tree call the same lines and stay together.

/** Lean of the top as a share of the height when a crown is blown flat, and the
 * push of the air, kg/m3 (m/s)^2, that gives half of it. */
export const stem = { most: 0.19, half: 700 } as const
/** The same for a bough, as a share of its distance from the stem. */
export const bough = { most: 0.24, half: 300 } as const
/** Push that gives half of the flutter of a leaf. */
export const leafHalf = 35

/** Share of the full effect at a speed in air of a density. */
export const pushed = (speed_m_s: number, density_kg_m3: number, half: number) => {
  const push = density_kg_m3 * speed_m_s * speed_m_s
  return push / (push + half)
}
/** How far snow presses a full bough down, in heights of the plant, by its
 * distance from the stem. Fronds that reach further than the plant is high do
 * not go flat on the ground. */
export const sag = { most: 0.12, reach: 5.8 } as const
export const sags = (off: number) => sag.most * (1 - Math.exp(-sag.reach * off * off))
// A landing jet spreads in a low sheet. A quarter of a mature tree can
// already be above it. A push so low has less leverage on a tall trunk.
export const wall = 1.35
export const washHeight = (tall: number) => Math.min(wall, 0.25 * tall)
const lever = (tall: number) => Math.sqrt(Math.min(1, (4 * wall) / Math.max(0.01, tall)))
/** The furthest that a tree of full give leaves its place at rest, in heights:
 * its top, and its boughs for each height of distance from the stem. */
export function leeway(air: Airflow, foot: Triple, tall: number) {
  // Gust RMS is specified for one axis. Both horizontal axes can be at
  // their peak together: sqrt(2) * (.8 + .45) / sqrt((.8² + .45²) / 2).
  const { x, y, z } = air.wind,
    gust = 2.73 * air.place.w,
    fastest = Math.hypot(x, z) + gust,
    still = !(air.jets[3] > 0 || air.wake[3] > 0)
  let top = 1.48 * stem.most * pushed(fastest, air.density_kg_m3, stem.half)
  if (!still) {
    const v = air.at([foot[0], foot[1] + washHeight(tall), foot[2]]),
      // airBend includes vertical flow. Bound that gust component too.
      s = (Math.hypot(v[0] - x, v[1] - y, v[2] - z) + 2.87 * air.place.w) ** 2
    top += lever(tall) * (0.24 * 1.44 * s) / (s + (10 + 0.5 * tall) ** 2)
  }
  return { top, side: 0.51 * pushed(fastest, air.density_kg_m3, bough.half) }
}
/** Radians per second at which a stem of this height swings. Tall ones are slow. */
export const pace = (height_m: number) => 7.6 / Math.sqrt(Math.max(0.4, height_m))
