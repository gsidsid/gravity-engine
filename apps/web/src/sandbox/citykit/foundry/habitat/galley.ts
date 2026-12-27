import { X, Y, Z, add, mul, type V, type Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { front, shade, sides, vertical } from '../form.ts'
import {
  bronze,
  gun,
  hash,
  ink,
  iron,
  oil,
  oxide,
  screw,
  stencil,
  tin,
  union,
} from '../household/hardware.ts'
import { scuff } from '../wear.ts'
import { block, flap, flange, pine, rub, zinc, type Bench } from './trim.ts'

export const stove: V = [0.87, 0.934, 0.44]
const cream = metal.ceramic(0xafa694)

/** Dark fired feet on old glazed crockery. The edge rolls toward the
 * inside of the vessel. Multiple settings stack on a foot ring. */
export function dishes(b: Bench, p: V, r: number, count: number, stock: Coating = cream) {
  const { g, fine } = b,
    k = fine ? 29 : 13
  const foot = 0.416 * r
  for (let i = 0; i < count; i++) {
    const c = add(p, [0.003 * i * Math.cos(1.36 * i), i * r * 0.113, 0.002 * i * Math.sin(2 * i)])
    const glaze = shade(i === 1 && count > 2 ? zinc : stock, 0.89 + 0.13 * hash(i, 33, 15))
    g.turn(
      ink,
      c,
      [
        [0, 0.393 * r],
        [0, foot],
        [0.047 * r, foot],
        [0.058 * r, 0.365 * r],
        [0.058 * r, 0.32 * r],
        [0.008 * r, 0.32 * r],
        [0, 0.393 * r],
      ],
      k,
      vertical,
    )
    g.turn(
      glaze,
      c,
      [
        [0.043 * r, 0],
        [0.043 * r, 0.452 * r],
        [0.089 * r, 0.56 * r],
        [0.293 * r, 0.951 * r],
        [0.342 * r, r],
        [0.386 * r, r],
        [0.395 * r, 0.961 * r],
        [0.371 * r, 0.91 * r],
        [0.123 * r, 0.478 * r],
        [0.113 * r, 0],
      ],
      k,
      vertical,
    )
    if (fine)
      g.band(i % 2 ? ink : oxide, c, 0.338 * r, 0.352 * r, 1.006 * r, 0.978 * r, 0.002 * r, k, vertical)
  }
}

export function cup(b: Bench, p: V, m: Coating, s: number) {
  const { g, n, tube } = b
  g.turn(
    m,
    p,
    [
      [0, 0],
      [0, 0.036],
      [0.011, 0.04],
      [0.094, 0.045],
      [0.099, 0.044],
      [0.099, 0.038],
      [0.091, 0.037],
      [0.019, 0.035],
      [0.016, 0],
    ],
    n + 4,
    vertical,
  )
  g.band(ink, p, 0.091, 0.097, 0.046, 0.044, 0.0006, n + 4, vertical)
  tube(
    zinc,
    [
      add(p, [0.039 * s, 0.078, 0]),
      add(p, [0.074 * s, 0.078, 0]),
      add(p, [0.071 * s, 0.026, 0]),
      add(p, [0.035 * s, 0.026, 0]),
    ],
    0.006,
    0.014,
  )
}

/** A reused tin with visible finishing seam, rolled beads and print. */
export function tinware(b: Bench, p: V, r: number, h: number, label: string, m: Coating = tin) {
  const { g, fine, n } = b
  g.turn(
    m,
    p,
    [
      [0, 0],
      [0, 0.95 * r],
      [0.013 * h, r],
      [0.066 * h, r],
      [0.081 * h, 0.94 * r],
      [0.924 * h, 0.94 * r],
      [0.941 * h, r],
      [0.977 * h, r],
      [h, 0.94 * r],
      [h, 0.871 * r],
      [0.98 * h, 0.827 * r],
      [0.974 * h, 0],
    ],
    n + 4,
    vertical,
  )
  g.band(gun, p, 0.163 * h, 0.677 * h, 0.953 * r, 0.93 * r, 0.011 * r, n + 4, vertical)
  g.pipe(ink, add(p, [-0.928 * r, 0.074 * h, 0]), add(p, [-0.928 * r, 0.936 * h, 0]), 0.037 * r, 6)
  if (fine)
    for (const y of [0.739, 0.819])
      g.band(zinc, p, y * h, y * h + 0.026 * h, 0.96 * r, 0.925 * r, 0.012 * r, n + 4, vertical)
  const face = add(p, [0, 0.496 * h, r * 0.823])
  g.box(cream, face, [r * 1.129, h * 0.311, 0.303 * r], r * 0.046)
  stencil(
    b,
    label,
    add(face, [0, 0, 0.1515 * r]),
    front,
    Math.min(0.45 * r, (0.96 * r) / label.length),
    ink,
  )
}

/** Filter tap centred behind an open pressed sink. The returned rim
 * traps the gasket against the counter. Waste exits in the covered chase. */
export function basin(b: Bench, c: V, w: number, d: number) {
  const { g, n, fine, tube, m } = b
  const x = w * 0.5,
    z = d * 0.5
  const t = add(c, [0, 0.009, 0])
  flange(
    b,
    t,
    zinc,
    [
      [-0.177, x - 0.061, z - 0.057, 0.037],
      [-0.126, x - 0.026, z - 0.026, 0.044],
      [-0.001, x - 0.021, z - 0.021, 0.047],
      [0, x, z, 0.054],
      [0.009, x, z, 0.054],
      [0.016, x - 0.012, z - 0.012, 0.047],
      [0.016, x - 0.037, z - 0.037, 0.039],
      [0.007, x - 0.046, z - 0.046, 0.036],
      [-0.136, x - 0.063, z - 0.063, 0.034],
      [-0.142, x - 0.081, z - 0.077, 0.032],
    ],
    vertical,
  )
  g.box(gun, add(t, [0, -0.155, 0]), [w - 0.119, 0.035, d - 0.119], 0.012)
  const drain = add(t, [0.063, -0.13, 0.023])
  g.band(iron, drain, -0.017, 0.007, 0.056, 0, 0.004, n + 4, vertical)
  g.band(oil, drain, 0.002, 0.009, 0.041, 0, 0.001, n + 4, vertical)
  for (let i = -2; i <= 2; i++) {
    const h = 0.04 * Math.sqrt(1 - (i / 3) ** 2)
    g.box(tin, add(drain, [0.014 * i, 0.009, 0]), [0.007, 0.006, 2 * h], 0.001)
  }
  // Ceramic tails and insulated feed to a high gooseneck.
  const base = add(c, [0, 0, -z - 0.052])
  g.band(ink, base, -0.019, 0.036, 0.045, 0, 0.005, n + 6, vertical)
  g.band(iron, base, 0.027, 0.141, 0.031, 0, 0.005, n, vertical)
  tube(
    zinc,
    [
      add(base, [0, 0.116, 0]),
      add(base, [0, 0.39, 0]),
      add(base, [0, 0.39, 0.247]),
      add(base, [0, 0.25, 0.247]),
    ],
    0.018,
    0.091,
  )
  union(b, add(base, [0, 0.183, 0]), Y, 0.019)
  union(b, add(base, [0, 0.264, 0.247]), Y, 0.018)
  g.band(oil, add(base, [0, 0.242, 0.247]), -0.017, 0.019, 0.023, 0.017, 0.001, n, vertical)
  for (const s of sides) {
    g.pipe(gun, add(base, [0, 0.092, 0]), add(base, [0.109 * s, 0.092, 0]), 0.018, n)
    g.pipe(
      s < 0 ? oxide : m.inlay,
      add(base, [0.083 * s, 0.092, 0]),
      add(base, [0.083 * s, 0.173, 0.069]),
      0.019,
      n,
    )
    screw(b, add(base, [0.109 * s, 0.092, 0]), mul(X, s), 0.01)
  }
  if (fine)
    scuff(g, add(t, [0.011, 0.016, z - 0.024]), add(t, [x - 0.064, 0.016, z - 0.026]), Y, 0.004, 281)
}

export function cupboard(b: Bench, p: V, w: number, h: number, d: number, stock: Coating) {
  const { g, fine, m } = b
  const count = Math.floor(w / 0.437)
  const c = add(p, [0, h * 0.5, 0])
  block(b, m.frame, c[0], c[1], c[2] - d, c[2], w, h, 0.009)
  for (let j = 0; j < count; j++) {
    const pitch = w / count
    const q = add(c, [-0.5 * w + (j + 0.5) * pitch, 0, 0])
    flap(
      b,
      shade(stock, 0.87 + 0.16 * hash(j, 48)),
      add(q, [0, 0, -0.004]),
      pitch - 0.015,
      h - 0.018,
      0.036,
      0.012,
    )
    const x = j % 2 ? 0.11 - pitch * 0.5 : pitch * 0.5 - 0.11
    const knob = add(q, [x, h * 0.27, 0.031])
    g.band(gun, knob, -0.009, 0.019, 0.027, 0, 0.002, b.n, front)
    g.band(bronze, knob, 0.014, 0.034, 0.015, 0, 0.002, b.n, front)
    g.band(ink, knob, 0.027, 0.048, 0.023, 0, 0.005, b.n, front)
    if (fine) {
      rub(b, add(q, [0, h * 0.429, 0.032]), pitch * 0.39, 103 + j)
      for (const s of sides)
        screw(b, add(q, [Math.sign(-x) * (pitch * 0.5 - 0.045), h * 0.356 * s, 0.032]), Z, 0.007)
    }
  }
}

/** A pasted chopping surface with a carbon-steel bound edge and dowels. */
export function board(b: Bench, p: V, w: number, d: number) {
  const { g, fine } = b
  const n = 6
  g.box(shade(pine, 0.72), add(p, [0, 0.006, 0]), [w, 0.024, d], 0.006)
  for (let j = 0; j < n; j++) {
    const x = w * ((j + 0.5) / n - 0.5)
    const top = add(p, [x, 0.018, 0])
    g.box(shade(pine, 0.862 + 0.186 * hash(21, j)), top, [w / n - 0.002, 0.024, d - 0.003], 0.002)
    if (fine)
      for (let i = 0; i < 4; i++) {
        const t = add(top, [0.12 * (w / n) * (i - 2), 0.012, 0])
        scuff(
          g,
          add(t, [0, 0, -0.145 * d]),
          add(t, [0.011, 0, 0.303 * d]),
          Y,
          0.002,
          433 + i,
          shade(pine, 0.75),
        )
      }
  }
  for (const s of sides) {
    const q = add(p, [w * 0.5 * s, 0.011, 0])
    g.box(gun, q, [0.008, 0.036, d], 0.002)
    for (const a of sides) screw(b, add(q, [0.004 * s, 0, a * d * 0.378]), mul(X, s), 0.005)
  }
}
