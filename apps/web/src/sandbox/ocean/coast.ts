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

export function surveyCoast(
  { east, south, vertices }: Elevations,
  mean: number,
  gravity: number,
  wind: readonly [number, number],
  known?: Float32Array,
): Coast {
  const n = east.length
  const depth = new Float32Array(n * n),
    time = new Float32Array(n * n).fill(1e6)
  for (let i = 0; i < n * n; i++) depth[i] = mean - vertices[4 * i]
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
  const force = Math.hypot(...wind),
    ux = force > 0.1 ? -wind[0] / force : 0.8,
    uz = force > 0.1 ? -wind[1] / force : 0.6
  const fetch = new Float32Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i
      if (depth[k] <= 0) continue
      let sum = 0
      // Wind comes from a sector, not from a line.
      for (const turn of [-0.42, 0, 0.42]) {
        const c = Math.cos(turn),
          s = Math.sin(turn),
          dx = ux * c - uz * s,
          dz = ux * s + uz * c
        let far = 12
        for (; far < openWater; far *= 1.22) {
          const a = column(east[i] + dx * far),
            b = row(south[j] + dz * far)
          if (a < 0 || b < 0) {
            far = openWater
            break
          }
          if (depth[b * n + a] <= 0) break
        }
        sum += Math.min(openWater, far)
      }
      fetch[k] = sum / 3
    }
  // Swell from storms far away needs no wind here. It comes from every side
  // that has deep open water, and dies on a long shoal.
  const open = known ?? new Float32Array(n * n)
  for (let j = known ? n : 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i
      if (depth[k] <= 0) continue
      let sum = 0
      for (let turn = 0; turn < 8; turn++) {
        const dx = Math.cos((turn * Math.PI) / 4),
          dz = Math.sin((turn * Math.PI) / 4)
        let far = 25
        for (; far < swellRoom; far *= 1.5) {
          const a = column(east[i] + dx * far),
            b = row(south[j] + dz * far)
          if (a < 0 || b < 0) {
            far = swellRoom
            break
          }
          if (depth[b * n + a] <= (far > 250 ? 1.5 : 0)) break
        }
        sum += Math.min(1, far / swellRoom)
      }
      // A straight coast is open on one half, and that is all swell needs.
      open[k] = Math.min(1, sum / 3.5)
    }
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
