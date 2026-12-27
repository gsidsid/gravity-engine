import { metal } from '../../../port/metalwork'
import { X, Z, add, mul, type V, type Coating } from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { front, sides, skin, shade, tau, strand } from '../form.ts'
import { hash, ink, iron, oil, tin, screw } from './hardware.ts'

export const rearFoot: V = [-0.86, 0, -0.303]
export const power: V = [-1.094, 0.74, 0.45]
type Filling = {
  center: V
  size: V
  /** Rows along X and facets around the transverse contour */
  quality: [number, number]
  height?: (u: number, v: number, h: number) => number
  dye?: (u: number, v: number, h: number) => number
  round?: number
  seed?: number
}

/**
 * Upholstery uses a stack of continuous, deformed contours. Height is
 * a displacement in metres. u, v and h run from -1 to +1 in each axis.
 * The return value lets piping and stitched welts follow actual cells.
 */
export function stuffed(b: Bench, stock: Coating, part: Filling) {
  const { center, size, quality, round = 3.4, seed = 5 } = part
  const { g, fine } = b
  const m = fine ? quality[0] : Math.max(9, Math.ceil(quality[0] * 0.298))
  const n = 8 * Math.max(2, Math.round((quality[1] * (fine ? 1 : 0.321)) / 8))
  const [x, y, z] = size.map((v) => v * 0.5)
  // Include a shoulder just inside both ends, even in street meshes.
  const base = Array.from({ length: m + 1 }, (_, i) => (2 * i) / m - 1)
  const shoulder = Math.min(1 / m, (0.56 * y) / x)
  const stations = [-1, -1 + shoulder, ...base.slice(1, -1), 1 - shoulder, 1]
  const rows = stations.map((u) => {
    const fraction = Math.max(0, 1 - ((1 - Math.abs(u)) * 0.94 * x) / y)
    const attenuation = 1 - 0.449 * fraction ** 2
    return Array.from({ length: n }, (_, j) => {
      const c = Math.cos((j * tau) / n),
        s = Math.sin((j * tau) / n)
      const r = (Math.abs(c) ** round + Math.abs(s) ** round) ** (-1 / round)
      const v = s * r,
        h = c * r
      const local = part.height?.(u, v, h) ?? 0
      const breadth = z - 0.216 * Math.min(z, y) * fraction ** 2
      return add(center, [u * x, h * y * attenuation + local, v * breadth])
    })
  })
  skin(
    g,
    rows,
    (i, j, p) => {
      const v = (p[2] - center[2]) / z,
        h = (p[1] - center[1]) / y
      const value = part.dye?.(stations[i], v, h) ?? 1
      const grain = 0.925 + 0.122 * hash(i, j, seed) + 0.044 * hash(i, 0, seed)
      return shade(stock, value * grain)
    },
    true,
  )
  // A rolled end can be too corrugated for a single convex cap. Pair
  // corresponding vertices on the top and bottom skin at equal Z.
  for (const side of sides) {
    const row = rows[side < 0 ? 0 : rows.length - 1],
      normal = mul(X, side)
    for (let j = -n / 4; j < n / 4; j++) {
      const upper = row[(n + j) % n],
        next = row[(n + j + 1) % n]
      const lower = row[n / 2 - j],
        prev = row[n / 2 - j - 1]
      if (j > -n / 4) g.face([upper, next, lower], stock, normal)
      if (j < n / 4 - 1) g.face([lower, next, prev], stock, normal)
    }
  }
  const welt = (k: number, m: Coating, r: number) => {
    const points = rows.map((row) => row[(n + k) % n])
    strand(g, m, points, r, fine ? 7 : 5)
    return points
  }
  return { n, rows, welt }
}

export function cushion(b: Bench, center: V, size: V, stock: Coating, seed: number) {
  const shadeC = shade(stock, 0.797)
  const { n, rows, welt } = stuffed(b, stock, {
    center,
    size,
    quality: [63, 52],
    round: 2.74,
    seed,
    height(u, v, h) {
      const k = seed * 0.49
      const belly = Math.exp(-(u * u * 2.5 + v * v * 3))
      const tuck = 0.0032 * Math.sin(25 * v + 6 * u + k) + 0.0028 * Math.sin(32 * u - 18 * v + k)
      const seam = 0.007 * v + 0.002 * Math.cos(14 * u)
      const tear = 0.006 * Math.sin(13 * v + 8 * u) * Math.max(0, Math.abs(u) - 0.45)
      const pressure =
        h > 0
          ? 0.009 - 0.019 * belly - 0.012 * (u ** 2 + v ** 2) + tuck + tear
          : -0.018 - (0.004 * Math.sin(12 * u + v) + 0.003 * Math.cos(11 * v - u)) * (1 + h)
      return h * pressure + seam
    },
    dye(u, v) {
      return (
        0.97 +
        0.042 * Math.sin(u * 9 + v * 12) +
        0.045 * Math.abs(v) -
        0.19 * (Math.abs(v - 0.6) < 0.053 ? 1 : 0)
      )
    },
  })
  for (const s of sides) {
    welt((s * n) / 4, shadeC, 0.0024)
    const i = s < 0 ? 0 : rows.length - 1
    const raw = Array.from({ length: n / 2 + 1 }, (_, j) => {
      const k = j - n / 4
      const a = rows[i][(n + k) % n],
        d = rows[i][n / 2 - k]
      return mul(add(a, d), 0.5)
    })
    const end = raw.filter(
      (_, index) => !index || index === n / 2 || (index >= 3 && index <= n / 2 - 3),
    )
    strand(b.g, shadeC, end, 0.0025, b.fine ? 7 : 5)
    if (b.fine)
      for (let j = 3; j < end.length - 3; j += 2) {
        const p = end[j],
          q = end[j + 1]
        b.g.pipe(stock, add(p, [s * 0.002, 0, 0]), add(q, [s * 0.002, 0, 0]), 0.00084, 5)
      }
  }
}

/** Common 24 V charging point in a recessed insulating backplate.
 * Socket lies on the outer land, not on a wire or a glow marker. */
export function outlet(b: Bench) {
  const { g, fine, n, m } = b
  const p = power
  g.box(ink, add(p, [0, 0, -0.033]), [0.141, 0.101, 0.048], 0.011)
  g.box(m.frame, add(p, [0, 0, -0.013]), [0.126, 0.083, 0.019], 0.006)
  g.band(oil, p, -0.013, -0.001, 0.036, 0, 0.002, n * 2, front)
  g.band(tin, p, -0.008, 0, 0.031, 0.021, 0.001, n * 2, front)
  g.band(ink, p, -0.0077, -0.002, 0.022, 0, 0.001, n, front)
  for (const s of sides) {
    g.band(iron, add(p, [s * 0.009, 0, 0]), -0.007, -0.00046, 0.0055, 0.003, 0.0008, 12, front)
    for (const t of sides) screw(b, add(p, [s * 0.051, t * 0.028, -0.0035]), Z, 0.005)
  }
  if (fine) g.box(metal.optic(0xe8a561), add(p, [0.041, 0, -0.003]), [0.005, 0.01, 0.003], 0.001)
}
