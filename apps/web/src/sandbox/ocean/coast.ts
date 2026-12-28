import type { Elevations } from '../simulation/relief.ts'

// What the shape of the land does to waves. For every point of the survey:
// how long a wave still needs to the shore, which way that is, and how far the
// wind has blown over open water before it got here. Bays turn the waves
// towards their beaches, and a narrow river stays calm in the wind that
// roughens the open water beside it. Nothing here knows which is which.

export type Coast = {
  rows: number
  /** Seconds to shore, its slope east and south, and two numbers in one: whole
   * metres of fetch, and as the fraction how open the place is to far swell. */
  cells: Float32Array
  /** How open each point is to far swell. No wind changes it. */
  open: Float32Array
}
/** Longest fetch that still matters to waves of this size. */
export const openWater = 40000
/** Open water that lets the whole of a far swell in. */
const swellRoom = 9000

type Wind = readonly [number, number]

function shoreTimes(east: Float64Array, south: Float64Array, depth: Float32Array, gravity: number) {
  const n = east.length, time = new Float32Array(n * n).fill(1e6)
  // A wave feels the bed only where the water is shallower than half its length.
  const speed = (d: number) => Math.sqrt(gravity * Math.min(8, Math.max(0.12, d)))
  const gap = (axis: Float64Array, i: number) => axis[i + 1] - axis[i]
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        d = depth[k]
      if (d <= 0) {
        time[k] = 0
        continue
      }
      // Over an even slope the last stretch takes twice as long as at the speed
      // of its deep end.
      const reach = (q: number, h: number) => {
        if (depth[q] <= 0) time[k] = Math.min(time[k], (h * d) / (d - depth[q]) / speed(d * 0.25))
      }
      if (i) reach(k - 1, gap(east, i - 1))
      if (i < n - 1) reach(k + 1, gap(east, i))
      if (j) reach(k - n, gap(south, j - 1))
      if (j < n - 1) reach(k + n, gap(south, j))
    }
  const landing = time.map((t) => (t < 1e6 ? 1 : 0))
  // Travel time by fast sweeping (Zhao 2005) on the uneven grid.
  const relax = (i: number, j: number) => {
    const k = j * n + i
    if (landing[k]) return
    let a = 1e6,
      ha = 1,
      b = 1e6,
      hb = 1
    if (i && time[k - 1] < a) ((a = time[k - 1]), (ha = gap(east, i - 1)))
    if (i < n - 1 && time[k + 1] < a) ((a = time[k + 1]), (ha = gap(east, i)))
    if (j && time[k - n] < b) ((b = time[k - n]), (hb = gap(south, j - 1)))
    if (j < n - 1 && time[k + n] < b) ((b = time[k + n]), (hb = gap(south, j)))
    const s = 1 / speed(depth[k])
    let t = Math.min(a + ha * s, b + hb * s)
    const p = 1 / (ha * ha),
      q = 1 / (hb * hb),
      m = (a * p + b * q) / (p + q),
      r = m * m - (a * a * p + b * b * q - s * s) / (p + q)
    if (a < 1e6 && b < 1e6 && r > 0) {
      const both = m + Math.sqrt(r)
      if (both >= Math.max(a, b)) t = Math.min(t, both)
    }
    if (t < time[k]) time[k] = t
  }
  for (let pass = 0; pass < 2; pass++)
    for (const [x, z] of [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ])
      for (let j = z > 0 ? 0 : n - 1; j >= 0 && j < n; j += z)
        for (let i = x > 0 ? 0 : n - 1; i >= 0 && i < n; i += x) relax(i, j)
  // Diffraction rounds the creases where two fronts meet.
  let smooth = time.map((t) => Math.min(t, 2000))
  for (let pass = 0; pass < 2; pass++) {
    const from = smooth
    smooth = from.slice()
    for (let j = 1; j < n - 1; j++)
      for (let i = 1; i < n - 1; i++) {
        const k = j * n + i
        smooth[k] = from[k] * 0.4 + (from[k - 1] + from[k + 1] + from[k - n] + from[k + n]) * 0.15
      }
  }

  return smooth
}

/** One chart of the seabed. Only the three upwind rays change when the
 * wind turns. Keep independent arrays here so each output can be transferred. */
export function chartCoast(
  land: Elevations,
  mean: number,
  gravity: number,
  known?: Float32Array,
) {
  // A landscape packet can back both axes, the mesh and all biome data.
  // Keep only the two short axes after the depths have been extracted.
  const east = land.east.slice(), south = land.south.slice()
  const n = east.length, depth = new Float32Array(n * n)
  for (let i = 0; i < n * n; i++) depth[i] = mean - land.vertices[4 * i]
  const smooth = shoreTimes(east, south, depth, gravity)
  // Walk upwind until land. Steps grow, since a far shore matters less exactly.
  const table = (axis: Float64Array) => {
    const m = 4096,
      width = axis[n - 1] - axis[0],
      out = new Uint16Array(m)
    for (let i = 0, k = 0; i < m; i++) {
      const x = axis[0] + ((i + 0.5) / m) * width
      while (k < n - 2 && axis[k + 1] < x) k++
      out[i] = k
    }
    return (x: number) =>
      x <= axis[0] || x >= axis[n - 1] ? -1 : out[Math.floor(((x - axis[0]) / width) * m)]
  }
  const column = table(east),
    row = table(south)

  // Every origin in a column shares its eastward steps and every origin in
  // a row shares its southward steps. Resolve the uneven axes once per ray
  // instead of searching the same coordinates at each point of the survey.
  const reach = (directions: Wind[], swell: boolean) => {
    const limit = swell ? swellRoom : openWater
    const distance: number[] = []
    for (let far = swell ? 25 : 12; far < limit; far *= swell ? 1.5 : 1.22) distance.push(far)
    const steps = distance.length
    const rays = directions.map(([dx, dz]) => {
      const x = new Int32Array(n * steps), z = new Int32Array(n * steps)
      for (let i = 0; i < n; i++)
        for (let s = 0; s < steps; s++) {
          // If a coordinate just inside the far edge rounds past the table,
          // preserve a missing depth sample rather than defaulting to zero.
          x[i * steps + s] = column(east[i] + dx * distance[s]) ?? n * n
          z[i * steps + s] = n * (row(south[i] + dz * distance[s]) ?? n)
        }
      return { x, z }
    })
    const shoal = distance.map(d => swell && d > 250 ? 1.5 : 0)
    const value = [...distance, limit].map(d => swell ? d / limit : d)
    const result = new Float32Array(n * n)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i
        if (depth[k] <= 0) continue
        let sum = 0
        for (const { x, z } of rays) {
          let s = 0
          for (; s < steps; s++) {
            const a = x[i * steps + s], b = z[j * steps + s]
            if ((a | b) < 0) {
              s = steps
              break
            }
            if (depth[b + a] <= shoal[s]) break
          }
          sum += value[s]
        }
        result[k] = swell ? Math.min(1, sum / 3.5) : sum / 3
      }
    return result
  }

  // Swell arrives from every direction of deep water and dies on a long
  // shoal. A straight coast is open on one half, enough for full swell.
  const open = known ?? reach(Array.from({ length: 8 }, (_, turn): Wind => [
    Math.cos((turn * Math.PI) / 4), Math.sin((turn * Math.PI) / 4),
  ]), true)

  return (wind: Wind): Coast => {
    const force = Math.hypot(...wind),
      ux = force > 0.1 ? -wind[0] / force : 0.8,
      uz = force > 0.1 ? -wind[1] / force : 0.6
    // Wind comes from a sector, not from a line.
    const fetch = reach([-0.42, 0, 0.42].map((turn): Wind => {
      const c = Math.cos(turn), s = Math.sin(turn)
      return [ux * c - uz * s, ux * s + uz * c]
    }), false)
    const cells = new Float32Array(4 * n * n)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i
        const w = Math.max(0, i - 1),
          e = Math.min(n - 1, i + 1),
          t = Math.max(0, j - 1),
          b = Math.min(n - 1, j + 1)
        cells[4 * k] = smooth[k]
        cells[4 * k + 1] = (smooth[j * n + e] - smooth[j * n + w]) / (east[e] - east[w])
        cells[4 * k + 2] = (smooth[b * n + i] - smooth[t * n + i]) / (south[b] - south[t])
        let f = 0,
          o = 0,
          c = 0
        for (let y = t; y <= b; y++)
          for (let x = w; x <= e; x++) if (depth[y * n + x] > 0) ((f += fetch[y * n + x]), (o += open[y * n + x]), c++)
        cells[4 * k + 3] = c ? Math.floor(f / c) + (0.99 * o) / c : 0
      }
    return { rows: n, cells, open }
  }
}

export function surveyCoast(land: Elevations, mean: number, gravity: number, wind: Wind, known?: Float32Array): Coast {
  return chartCoast(land, mean, gravity, known)(wind)
}
