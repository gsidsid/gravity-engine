import { formedTube } from './street.ts'
import { scuff } from '../wear.ts'
import { metal } from '../../../port/metalwork'
import { add, mul, type Axes, type Shell, type V, X, Y, Z } from '../../../vessel/geometry'
import { coordinate, front, shade, sides, skin, vertical } from '../form.ts'
import {
  ash,
  bead,
  black,
  broadside,
  chrome,
  fasten,
  iron,
  lead,
  panel,
  print,
  signal,
  soot,
  tread,
  type Fleet,
} from './coachwork.ts'

/** Geometry of the retractable plank is independent of the suspension.
 * Keep the guide’s top edge and wheel approach in this same frame. */
export function threshold(g: Shell, p: Fleet, outer: number, y: number, span: number) {
  const side = broadside(1)
  if (p.fine) {
    scuff(g, [outer - 0.012, y, -0.368], [outer - 0.009, y, -0.029], Y, 0.0087, 91, lead)
    scuff(g, [outer - 0.015, y, 0.043], [outer - 0.015, y, 0.144], Y, 0.0061, 42, lead)
    scuff(g, [outer - 0.014, y, 0.155], [outer - 0.012, y, 0.342], Y, 0.0047, 31, iron)
    scuff(g, [outer - 0.042, y + 0.002, 0.075], [outer - 0.042, y + 0.002, 0.231], Y, 0.006, 32, iron)
  }
  panel(g, lead, [outer - 0.027, y - 0.066, 0], side, span + 0.048, 0.11, 0.277, 0.027, p.detail, 0.005)
  panel(g, iron, [outer - 0.103, y - 0.004, 0], vertical, 0.19, span, 0.051, 0.024, p.detail, 0.004)
  panel(g, p.blade, [outer - 0.012, y, 0], vertical, 0.026, span - 0.042, 0.037, 0.007, p.detail, 0.001)
  for (let i = 0; i < 5; i++) {
    panel(
      g,
      i === 4 ? p.cast : tread,
      [outer - 0.042 - 0.032 * i, y + 0.002, 0],
      vertical,
      0.023,
      span - 0.059,
      0.009,
      0.007,
      p.fine ? 3 : 1,
    )
  }
  panel(g, black, [outer - 0.003, y - 0.044, 0], side, span - 0.043, 0.035, 0.061, 0.012, p.detail)
  for (const s of sides) {
    panel(
      g,
      p.signal,
      [outer - 0.001, y - 0.044, s * (span * 0.5 - 0.249)],
      side,
      0.33,
      0.009,
      0.01,
      0.003,
      2,
    )
    panel(
      g,
      iron,
      [outer - 0.089, y + 0.008, s * (span * 0.5 - 0.07)],
      vertical,
      0.114,
      0.066,
      0.023,
      0.018,
      p.detail,
    )
    fasten(g, p, [outer - 0.089, y + 0.008, s * (span * 0.5 - 0.07)], vertical, 0.012, lead)
  }
}

export function boarding(g: Shell, p: Fleet) {
  // Through beams sit below the kneeling floor. The central plate is one
  // low cassette, carried by the battery cradles over the two axles.
  for (const s of sides) {
    g.beam(lead, [s * 0.466, 0.148, -1.266], [s * 0.466, 0.148, 1.266], 0.118, 0.133, 0.021)
    const z = s * 0.814
    g.beam(p.cast, [-0.789, 0.165, z], [0.827, 0.165, z], 0.114, 0.113, 0.014)
  }
  panel(g, soot, [0, 0.223, 0], vertical, 1.681, 1.944, 0.094, 0.073, p.detail, 0.012)
  panel(g, p.tread, [-0.035, 0.238, 0], vertical, 1.522, 1.777, 0.023, 0.038, p.detail)
  const n = p.dust ? 11 : p.ice ? 17 : 13
  for (let k = 0; k < n; k++) {
    const y = 0.24,
      z = ((k - (n - 1) * 0.5) * 1.691) / n
    panel(
      g,
      p.dust
        ? shade(p.inlay, 0.8 + 0.137 * Math.sin(k * 0.373))
        : shade(p.tread, 0.946 + 0.063 * Math.cos(k * 0.762)),
      [0.023, y, z],
      vertical,
      1.342,
      1.691 / n - 0.005,
      0.011,
      0.011,
      p.fine ? 3 : 1,
    )
  }
  if (p.fine) {
    for (const k of [2, 3, 5, 7, 9]) {
      const z = ((k - (n - 1) * 0.5) * 1.691) / n
      scuff(
        g,
        [-0.375 + 0.056 * k, 0.24, z],
        [0.425 + 0.019 * k, 0.24, z + 0.021],
        Y,
        0.013,
        7 * k,
        iron,
      )
      scuff(
        g,
        [0.276 + 0.011 * k, 0.24, z - 0.025],
        [0.526 + 0.013 * k, 0.24, z - 0.021],
        Y,
        0.004,
        19 * k,
        lead,
      )
    }
  }
  // Recessed tie-downs have a little swing hoop and a reinforced cup.
  for (const s of sides)
    for (const t of sides) {
      const c: V = [s * 0.349, 0.242, t * 0.539]
      panel(g, lead, c, vertical, 0.103, 0.163, 0.021, 0.036, p.detail)
      bead(g, p.cast, add(c, [0, 0.005, 0]), vertical, 0.096, 0.154, 0.013, 0.032, 0.008, p.detail)
      g.band(black, c, -0.005, 0.004, 0.033, 0, 0.002, p.nut, vertical)
      g.band(iron, c, 0.002, 0.009, 0.028, 0.019, 0.002, p.nut, vertical)
      for (const q of sides) fasten(g, p, add(c, [0, 0, q * 0.054]), vertical, 0.007, chrome)
    }
  threshold(g, p, 0.909, 0.2295, 1.533)
}

export function validator(g: Shell, p: Fleet, at: V, f: Axes) {
  // Carried by an outboard post, clear of a wheel and hand entering the
  // saloon. Raised edge on the contactless pad can be located by touch.
  const q = (d: number, x = 0, y = 0) => coordinate(at, f, d, x, y)
  panel(g, lead, at, f, 0.15, 0.296, 0.102, 0.029, p.detail, 0.009)
  panel(g, black, q(0.011), f, 0.133, 0.274, 0.018, 0.025, p.detail)
  panel(g, p.glass, q(0.013, 0, 0.064), f, 0.108, 0.101, 0.008, 0.016, p.detail)
  print(g, p.signal, q(0.013, 0, 0.068), f, p.ice ? 'B1' : p.dust ? 'A3' : 'R2', 0.044)
  g.band(p.cast, q(0.011, 0, -0.058), -0.005, 0.017, 0.052, 0, 0.006, p.round, f)
  g.band(soot, q(0.011, 0, -0.058), 0.014, 0.022, 0.045, 0, 0.004, p.round, f)
  g.band(p.signal, q(0.011, 0, -0.058), 0.021, 0.023, 0.033, 0.029, 0, p.round, f)
  panel(g, ash, q(0.036, 0, -0.058), f, 0.024, 0.014, 0.009, 0.004, 2)
  for (const s of sides) {
    fasten(g, p, q(0.011, s * 0.048, -0.11), f, 0.0058, iron)
    if (p.fine)
      scuff(g, q(0.011, s * 0.047, -0.099), q(0.011, s * 0.059, -0.065), f[0], 0.0047, 72 + s, iron)
    if (p.fine)
      for (let i = 0; i < 4; i++) {
        g.band(iron, q(0.011, s * (0.021 + 0.009 * i), 0.001), -0.001, 0.0014, 0.0025, 0, 0, 6, f)
      }
  }
}

export function pole(g: Shell, p: Fleet, x: number, z: number, a: number, b: number) {
  const at: V = [x, 0, z]
  g.band(p.cast, at, a, b, 0.022, 0, 0.003, p.nut, vertical)
  for (const y of [a + 0.031, b - 0.031]) {
    g.band(lead, at, y - 0.036, y + 0.034, 0.037, 0, 0.006, p.nut, vertical)
    g.band(p.blade, at, y - 0.019, y + 0.016, 0.041, 0, 0.002, p.nut, vertical)
  }
  g.band(p.ice ? signal : tread, at, 1.037, 1.562, 0.028, 0, 0.004, p.nut, vertical)
  if (p.fine)
    for (const y of [1.04, 1.551])
      g.band(chrome, at, y - 0.007, y + 0.007, 0.031, 0, 0.002, p.nut, vertical)
}

/** A moulded back and cushion on a real cantilever. These outboard seats
 * face across the axles, leaving the full centre passage unobstructed. */
export function seat(g: Shell, p: Fleet, x: number, z: number, y: number, t: number, width = 0.498) {
  const f: Axes = [mul(Z, -t), mul(X, -t), Y]
  const q = (d: number, u = 0, h = 0) => coordinate([x, y, z], f, d, u, h)
  const w = width
  panel(g, p.cast, q(-0.121, 0, 0.341), f, w, 0.706, 0.056, 0.077, p.detail, 0.012)
  panel(g, p.flank, q(0.067, 0, -0.011), vertical, w, 0.471, 0.071, 0.067, p.detail, 0.012)
  panel(g, p.pad, q(0.069, 0, 0.074), vertical, w - 0.017, 0.439, 0.098, 0.091, p.detail, 0.023)
  panel(g, p.pad, q(-0.038, 0, 0.37), f, w - 0.022, 0.582, 0.102, 0.111, p.detail, 0.024)
  bead(g, p.piping, q(-0.031, 0, 0.368), f, w - 0.066, 0.535, 0.013, 0.092, 0.005, p.detail)
  if (p.ice) {
    panel(g, p.flank, q(-0.026, 0, 0.696), f, w * 0.713, 0.168, 0.138, 0.061, p.detail, 0.018)
    panel(g, p.pad, q(0.002, 0, 0.693), f, w * 0.62, 0.134, 0.064, 0.052, p.detail, 0.011)
  }
  for (const s of sides) {
    const u = s * (w * 0.5 - 0.042)
    if (p.fine)
      formedTube(
        g,
        iron,
        [q(-0.09, u, 0.438), q(-0.155, u, 0.27), q(-0.158, u, -0.086), q(0.192, u, -0.086)],
        0.022,
        0.057,
        p.nut,
      )
    else g.beam(iron, q(-0.139, u, 0.117), q(0.134, u, -0.102), 0.034, 0.042)
    if (p.fine) g.band(black, q(-0.041, u, 0.196), -0.024, 0.017, 0.027, 0, 0.003, p.nut, f)
    if (p.fine) {
      // Compression channels and a distinct rubber belt buckle.
      for (let k = 0; k < 3; k++)
        panel(
          g,
          shade(p.pad, 0.854),
          q(-0.033, s * 0.109, 0.251 + 0.063 * k),
          f,
          0.134,
          0.012,
          0.011,
          0.005,
          2,
        )
      panel(g, lead, q(0.014, s * (w * 0.5 - 0.013), 0.103), f, 0.038, 0.072, 0.061, 0.01, 3)
      panel(g, p.blade, q(0.02, s * (w * 0.5 - 0.013), 0.117), f, 0.027, 0.018, 0.013, 0.005, 2)
    }
  }
  formedTube(
    g,
    p.cast,
    [
      q(-0.115, -0.155, 0.626),
      q(-0.147, -0.133, 0.786),
      q(-0.147, 0.133, 0.786),
      q(-0.115, 0.155, 0.626),
    ],
    0.017,
    0.048,
    p.nut,
  )
}

/** Thin laminated slat. Finger-jointed pale end caps and a continuous
 * grain field are carried by the vertices, including through the curl. */
export function slat(g: Shell, p: Fleet, at: V, f: Axes, w: number, h: number, seed: number) {
  const m = p.dust ? metal.grit(0x674b39) : metal.grit(0x655345)
  const q = (d: number, x: number, y: number) => coordinate(at, f, d, x, y)
  if (!p.fine)
    return panel(g, shade(m, 0.938 + 0.106 * Math.sin(seed * 1.256)), at, f, w, h, 0.024, 0.008, 1)
  const count = 14
  const cuts = [
    [-0.024, -0.49],
    [-0.007, -0.5],
    [-0.002, -0.456],
    [0, -0.37],
    [0, 0],
    [0, 0.37],
    [-0.002, 0.456],
    [-0.007, 0.5],
    [-0.024, 0.49],
  ]
  const rows = Array.from({ length: count + 1 }, (_, i) =>
    cuts.map(([d, x]) => {
      const u = i / count
      return q(d - 0.0025 * Math.sin(u * Math.PI * 2.2 + seed * 0.76), x * w, (u - 0.5) * h)
    }),
  )
  skin(g, rows, (i, k) =>
    shade(
      m,
      0.916 +
        0.062 * Math.sin(seed * 1.67 + k * 0.769 + i * 0.217) +
        0.074 * Math.sin(k * 4.135 + seed * 0.539) +
        0.021 * Math.cos(i * 3.244),
      3 * Math.sin(k * 0.79 + seed),
    ),
  )
  skin(
    g,
    rows.map((a) => [a[8], a[0]]),
    shade(m, 0.634),
  )
  for (const s of sides) {
    g.face(rows[s > 0 ? count : 0], shade(m, 0.819), mul(f[2], s))
    {
      const y = s * (h * 0.5 - 0.035)
      const d = -0.0025 * Math.sin((y / h + 0.5) * Math.PI * 2.2 + seed * 0.76)
      fasten(g, p, q(d, 0, y), f, Math.min(0.006, 0.126 * w), iron)
    }
  }
}

export function folding(g: Shell, p: Fleet, sign: number, z: number) {
  const f = broadside(1),
    q = (x: number, y: number, a = 0): V => [x, y, z + a]
  panel(g, lead, q(-0.693, 0.783), f, 0.499, 0.974, 0.135, 0.077, p.detail)
  panel(g, p.pad, q(-0.624, 0.981), f, 0.468, 0.501, 0.087, 0.087, p.detail, 0.018)
  panel(g, p.flank, q(-0.572, 0.603), f, 0.461, 0.483, 0.143, 0.068, p.detail, 0.012)
  if (p.alpine) {
    for (let j = 0; j < 6; j++)
      slat(g, p, q(-0.553, 0.606, (j - 2.5) * 0.066), f, 0.059, 0.389, j + sign * 4)
  } else {
    panel(g, p.shell, q(-0.561, 0.611), f, 0.412, 0.389, 0.033, 0.05, p.detail)
    for (const t of sides) {
      panel(g, p.crown, q(-0.557, 0.609, t * 0.155), f, 0.023, 0.286, 0.009, 0.009, 2)
      fasten(g, p, q(-0.561, 0.446, t * 0.156), f, 0.009)
    }
    print(g, p.flank, q(-0.561, 0.651), f, sign === 1 ? '02' : '01', 0.081)
    panel(g, p.blade, q(-0.539, 0.517), f, 0.161, 0.031, 0.037, 0.011, p.detail)
  }
  bead(g, p.piping, q(-0.62, 1.02), f, 0.385, 0.329, 0.017, 0.064, 0.008, p.detail)
  g.band(iron, q(-0.608, 0.411), -0.245, 0.245, 0.047, 0, 0.006, p.round, front)
  for (const s of sides) {
    g.band(p.cast, q(-0.604, 0.411, s * 0.196), -0.024, 0.024, 0.054, 0, 0.006, p.nut, front)
    fasten(g, p, q(-0.557, 0.413, s * 0.194), f, 0.011)
  }
}
