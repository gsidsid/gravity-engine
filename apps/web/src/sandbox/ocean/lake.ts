import type { Elevations } from '../simulation/relief.ts'
import type { Fire } from '../simulation/survey.ts'
import type { Rgb } from './liquids.ts'

// Lakes in craters. Their water has no way out to the sea, so it keeps what the
// volcano puts into it, and neither swell nor surf gets in.

/** Middle, east and south, and how far a circle on dry land reaches around the lake, metres. */
export type Lake = readonly [number, number, number]
/** Most lakes that one chart shows. */
export const lakeCount = 6
/** Metres over which the circle fades out, on land. */
export const lakeEdge = 6
const widest = 3000

/** Waters of a survey that high ground closes in on all sides, the nearest first. */
export function closedLakes({ east, south, vertices }: Elevations, mean: number): Lake[] {
  const n = east.length,
    wet = (k: number) => vertices[4 * k] < mean
  // 0 for land, 1 for water that leaves the survey, then a number for each other water.
  const owner = new Int32Array(n * n).fill(-1)
  const flood = (from: number[], name: number) => {
    for (const k of from) owner[k] = name
    for (let i = 0; i < from.length; i++) {
      const k = from[i],
        x = k % n
      for (const q of [x ? k - 1 : -1, x < n - 1 ? k + 1 : -1, k - n, k + n])
        if (q >= 0 && q < n * n && owner[q] < 0 && wet(q)) {
          owner[q] = name
          from.push(q)
        }
    }
    return from
  }
  const rim: number[] = []
  for (let k = 0; k < n * n; k++) {
    const x = k % n
    if (!wet(k)) owner[k] = 0
    else if (!x || x === n - 1 || k < n || k >= n * n - n) rim.push(k)
  }
  flood(rim, 1)
  const waters: number[][] = []
  for (let k = 0; k < n * n; k++) if (owner[k] < 0) waters.push(flood([k], 2 + waters.length))

  const lakes: Lake[] = []
  for (const cells of waters) {
    if (cells.length < 4) continue
    let w = Infinity,
      e = -Infinity,
      t = Infinity,
      b = -Infinity,
      gap = 0
    for (const k of cells) {
      const i = k % n,
        j = Math.floor(k / n)
      w = Math.min(w, east[i])
      e = Math.max(e, east[i])
      t = Math.min(t, south[j])
      b = Math.max(b, south[j])
      gap = Math.max(gap, east[i + 1] - east[i], east[i] - east[i - 1], south[j + 1] - south[j], south[j] - south[j - 1])
    }
    const x = (w + e) / 2,
      z = (t + b) / 2
    let far = 0
    for (const k of cells) far = Math.max(far, Math.hypot(east[k % n] - x, south[Math.floor(k / n)] - z))
    // The shore is somewhere before the next point of the survey.
    const radius = far + 1.5 * gap + lakeEdge
    if (radius > widest) continue
    let sea = false,
      banks = 0,
      height = 0
    for (let j = 0; j < n; j++) {
      if (Math.abs(south[j] - z) > 1.6 * radius) continue
      for (let i = 0; i < n; i++) {
        const k = j * n + i,
          away = Math.hypot(east[i] - x, south[j] - z)
        if (away > 1.6 * radius) continue
        if (owner[k] === 1 && away < radius + gap) sea = true
        if (!owner[k] && away > radius) {
          banks++
          height += vertices[4 * k] - mean
        }
      }
    }
    // A lagoon behind a bar has low banks, and the sea seeps through them.
    if (!sea && banks && height / banks > 5) lakes.push([x, z, radius])
  }
  // Pools on the same floor lie in one circle already.
  lakes.sort((a, b) => b[2] - a[2])
  const near = ([x, z, r]: Lake) => Math.hypot(x, z) - r
  return lakes
    .filter(([x, z, r], i) => !lakes.slice(0, i).some((o) => Math.hypot(o[0] - x, o[1] - z) + r < o[2]))
    .sort((a, b) => near(a) - near(b))
    .slice(0, lakeCount)
}

export type Minerals = { absorbs: Rgb; scatters: Rgb; bed: Rgb }
const stages: (Minerals & { age: number })[] = [
  // Hot gas makes acid, and that keeps fine sulphur and clay afloat. They send
  // back so much light that the shallows are pale and the deep is turquoise.
  { age: 0.3, absorbs: [0.36, 0.075, 0.055], scatters: [0.075, 0.2, 0.16], bed: [0.46, 0.44, 0.36] },
  // Cooler water lets algae grow, and iron colours it.
  { age: 0.55, absorbs: [0.42, 0.11, 0.24], scatters: [0.022, 0.05, 0.026], bed: [0.3, 0.27, 0.18] },
  // Only rain feeds the lake of a dead volcano, so it is clear and dark.
  { age: 0.85, absorbs: [0.36, 0.066, 0.031], scatters: [0.0013, 0.0052, 0.0085], bed: [0.2, 0.19, 0.17] },
]
/** What a volcano of this age puts into its lake. Runny lava brings less gas. */
export function minerals(age: number, runny: number): Minerals {
  const t = Math.min(0.85, Math.max(0.3, age + 0.08 * runny)),
    k = t < stages[1].age ? 0 : 1,
    a = stages[k],
    b = stages[k + 1],
    f = (t - a.age) / (b.age - a.age)
  const mix = (p: Rgb, q: Rgb) => p.map((v, i) => v + (q[i] - v) * f) as unknown as Rgb
  return { absorbs: mix(a.absorbs, b.absorbs), scatters: mix(a.scatters, b.scatters), bed: mix(a.bed, b.bed) }
}
/** The minerals of a lake on a chart with these volcanoes. */
export const mineralsAt = ([, age, east, south, runny]: Fire, [x, z]: Lake) => minerals(age + east * x + south * z, runny)
