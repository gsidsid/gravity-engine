import { formedTube, strand } from './street.ts'
import { scuff, weep } from '../wear.ts'
import { metal } from '../../../port/metalwork'
import { add, mul, Z, type V, type Coating, type Shell, type Axes } from '../../../vessel/geometry'
import { bezier, forge, front, lateral, shade, sides, skin, tau, vertical } from '../form.ts'
import {
  ash,
  bead,
  black,
  bronze,
  broadside,
  chrome,
  fasten,
  iron,
  lamp,
  lead,
  marker,
  panel,
  print,
  signal,
  soot,
  stern,
  stop,
  tread,
  type Fleet,
} from './coachwork.ts'

/** The receiver's top is a hard datum. Dovetails and lashing eyes stay
 * outside a 240 × 370 load. Only the central, unbroken wear lands carry it. */
export function receiver(g: Shell, p: Fleet) {
  const z = -0.758,
    w = p.dust ? 0.461 : p.ice ? 0.391 : 0.356
  panel(g, p.ice ? p.flank : lead, [0, 0.657, z], vertical, w, 0.49, 0.043, 0.043, p.detail, 0.006)
  const count = p.dust ? 7 : p.ice ? 5 : 3
  for (let i = 0; i < count; i++) {
    const span = (w - 0.067) / count
    const x = (i - (count - 1) * 0.5) * span
    panel(
      g,
      p.dust ? p.cast : p.ice ? iron : tread,
      [x, 0.676, z],
      vertical,
      span - 0.006,
      0.456,
      0.022,
      0.013,
      p.fine ? 3 : 1,
    )
    if (p.fine)
      for (const q of sides) {
        fasten(g, p, [x, 0.676, z + q * 0.207], vertical, 0.0046)
        if (!p.dust)
          panel(g, p.trim, [x, 0.6745, z + q * 0.218], vertical, span - 0.001, 0.004, 0.006, 0.0014, 2)
      }
  }
  for (const s of sides) {
    const x = s * (w * 0.5 - 0.012)
    formedTube(
      g,
      p.dust ? bronze : p.trim,
      [
        [x, 0.636, -0.53],
        [x, 0.69, -0.548],
        [x, 0.69, -0.965],
        [x, 0.633, -0.984],
      ],
      0.011,
      0.026,
      p.nut,
    )
    for (const a of [-0.579, -0.942]) {
      g.band(black, [x, 0.69, a], -0.019, 0.019, 0.0126, 0, 0.0015, 12, front)
      g.band(p.blade, [x, 0.69, a], -0.012, 0.012, 0.013, 0, 0, 12, front)
    }
    if (p.fine) {
      const a: V = [x, 0.644, -0.756]
      formedTube(
        g,
        chrome,
        [
          add(a, [0, 0, -0.035]),
          add(a, [s * 0.033, -0.032, -0.033]),
          add(a, [s * 0.033, -0.032, 0.033]),
          add(a, [0, 0, 0.035]),
        ],
        0.005,
        0.014,
        9,
      )
    }
  }
  panel(g, soot, [0, 0.622, -1.013], stern, w - 0.039, 0.055, 0.033, 0.021, p.detail)
  marker(g, p, [0, 0.625, -1.019], stern, w - 0.081, 0.041, stop, 13)
  // Number plate on a hinged reflector board below the tail.
  panel(g, iron, [0, 0.552, -0.993], stern, 0.208, 0.103, 0.017, 0.014, p.detail)
  panel(g, ash, [0, 0.552, -0.995], stern, 0.196, 0.089, 0.004, 0.01, p.detail)
  print(g, soot, [0, 0.553, -0.995], stern, p.ice ? 'C31' : p.dust ? 'R22' : 'A03', 0.054)
  if (p.fine)
    for (const s of sides) {
      fasten(g, p, [s * 0.082, 0.58, -0.995], stern, 0.0045, lead)
      fasten(g, p, [s * 0.082, 0.525, -0.995], stern, 0.0045, lead)
      panel(g, p.blade, [s * 0.081, 0.551, -0.997], stern, 0.012, 0.021, 0.005, 0.004, 2)
      weep(g, [s * 0.082, 0.577, -0.995], [s * 0.001, -0.012, 0], stern[0], 0.006, 73 + s)
      scuff(g, [s * 0.082, 0.519, -0.995], [s * 0.004, 0.515, -0.995], stern[0], 0.005, 63 + s, lead)
    }
}

/** Variable foam thickness, hooked side returns and a fitted welt along
 * the seam. On the winter sled the bolster rises into the lumbar pad. */
export function saddle(g: Shell, p: Fleet, y: number, z: number, w: number, d: number) {
  const n = p.fine ? 40 : 16
  const profile = [
    [-1, 0.49, -0.012, 0.016],
    [-0.963, 0.711, -0.037, 0.04],
    [-0.845, 0.903, -0.052, 0.068],
    [-0.67, 0.992, -0.062, 0.073],
    [-0.459, 1, -0.068, 0.065],
    [-0.28, 0.982, -0.068, 0.058],
    [-0.021, 0.934, -0.064, 0.051],
    [0.22, 0.849, -0.06, 0.05],
    [0.437, 0.749, -0.057, 0.054],
    [0.672, 0.602, -0.056, 0.059],
    [0.849, 0.555, -0.053, 0.053],
    [0.944, 0.44, -0.036, 0.04],
    [1, 0.255, -0.012, 0.016],
  ]
  const rows = profile.map(([s, r, low, high]) => {
    const rise = p.ice
      ? 0.169 * Math.max(0, -s) ** 3
      : p.dust
        ? 0.036 * Math.sin(s * 1.25) ** 2
        : 0.018 * Math.cos(s * 2.76)
    return Array.from({ length: n }, (_, k): V => {
      const a = (k * tau) / n,
        c = Math.cos(a),
        t = Math.sin(a)
      const softness = (Math.abs(c) ** 3.2 + Math.abs(t) ** 3.2) ** (-1 / 3.2)
      return [
        w * r * c * softness,
        y + rise + (high + low) / 2 + (high - low) * 0.5 * softness * t,
        z + d * s,
      ]
    })
  })
  const upper = rows.map((a) => a.slice(0, n / 2 + 1)),
    lower = rows.map((a) => a.slice(n / 2).concat([a[0]]))
  skin(g, upper, (i, k) =>
    shade(p.pad, 0.835 + 0.164 * Math.sin((k * tau) / n) + 0.039 * Math.sin(i * 2.377)),
  )
  skin(g, lower, black)
  for (const s of sides) {
    g.face(rows[s < 0 ? 0 : rows.length - 1], p.pad, mul(Z, s))
    const line = rows.map((a) => a[s > 0 ? 0 : n / 2])
    strand(g, p.piping, line, 0.0036, p.fine ? 9 : 5)
    if (p.fine) {
      const seam = rows.map((a) => a[s > 0 ? 3 : n / 2 - 3])
      for (let i = 1; i < seam.length; i++)
        for (let j = 0; j < 4; j++) {
          const p0 = seam[i - 1],
            p1 = seam[i]
          const lerp = (a: number) => add(mul(p0, 1 - a), mul(p1, a))
          g.pipe(p.piping, lerp((j + 0.16) / 4), lerp((j + 0.78) / 4), 0.00094, 5)
        }
    }
  }
}

export function axle(g: Shell, p: Fleet, x: number, y: number, z: number, width: number, r: number) {
  const at: V = [x, y, z]
  g.band(iron, at, -width, width, r, 0, 0.004, p.round)
  for (const s of sides) {
    const f = broadside(s)
    g.band(lead, at, width - 0.011, width + 0.008, r * 1.417, r * 0.78, 0.003, p.round, f)
    g.band(chrome, at, width + 0.004, width + 0.013, r * 0.942, 0, 0.001, p.nut, f)
    fasten(g, p, [x + s * (width + 0.013), y, z], f, r * 0.71, iron)
  }
}

/** Instruments pitched toward the saddle. The smoked lens sits behind the
 * protective rim. No luminous back plate, only active digits and telltales. */
export function cluster(g: Shell, p: Fleet, y: number, z: number, w: number) {
  const f: Axes = [
    [0, 0.6, -0.8],
    [-1, 0, 0],
    [0, 0.8, 0.6],
  ]
  const at: V = [0, y, z]
  const q = (d: number, x: number, u: number) =>
    add(at, add(mul(f[0], d), add(mul(f[1], x * w), mul(f[2], u * w))))
  panel(g, lead, q(-0.009, 0, 0), f, w * 1.21, w * 0.697, 0.062, 0.037, p.detail, 0.009)
  panel(g, black, q(0, 0, 0), f, w * 1.147, w * 0.611, 0.018, 0.028, p.detail)
  bead(g, p.cast, q(0.009, 0, 0), f, 1.054 * w, w * 0.521, 0.012, 0.023, 0.008, p.detail)
  panel(g, p.glass, q(0.003, 0, 0), f, w * 0.996, w * 0.466, 0.009, 0.017, p.detail)
  print(g, p.signal, q(0.003, 0.112, 0.037), f, '00', w * 0.212)
  for (let i = 0; i < (p.fine ? 11 : 5); i++) {
    const x = -0.415 + i * (p.fine ? 0.082 : 0.192)
    panel(
      g,
      i < (p.fine ? 8 : 4) ? p.signal : iron,
      q(0.004, x, -0.149),
      f,
      w * (p.fine ? 0.054 : 0.134),
      0.004,
      0.002,
      0.0013,
      1,
    )
  }
  for (const s of sides) {
    fasten(g, p, q(0, 0.529 * s, 0.179), f, 0.004)
    g.band(
      s > 0 ? lamp : signal,
      q(0.003, -0.303, 0.071 * s),
      -0.002,
      0.0014,
      w * 0.039,
      0,
      0.0008,
      p.nut,
      f,
    )
  }
}

export function grip(g: Shell, p: Fleet, s: number, y: number, z: number, outer: number) {
  const f = broadside(s),
    start = outer - 0.137,
    at: V = [0, y, z]
  const n = p.fine ? 20 : 8
  const ring = (m: Coating, profile: [number, number][]) =>
    g.turn(
      m,
      at,
      profile.map(([a, r]) => [start + a, r]),
      n,
      f,
    )
  ring(black, [
    [-0.033, 0],
    [-0.033, 0.029],
    [-0.027, 0.033],
    [-0.009, 0.034],
    [0, 0.031],
    [0.005, 0.026],
    [0.041, 0.025],
    [0.117, 0.023],
    [0.122, 0.026],
    [0.131, 0.026],
    [0.135, 0.02],
    [0.135, 0],
  ])
  ring(p.cast, [
    [-0.013, 0.028],
    [-0.013, 0.035],
    [-0.008, 0.036],
    [-0.002, 0.034],
    [-0.002, 0.028],
  ])
  ring(iron, [
    [0.127, 0.02],
    [0.13, 0.027],
    [0.135, 0.026],
    [0.137, 0.022],
    [0.137, 0],
  ])
  ring(signal, [
    [0.129, 0.024],
    [0.131, 0.028],
    [0.134, 0.028],
    [0.136, 0.023],
  ])
  fasten(g, p, [outer * s, y, z], f, 0.009, lead)
  if (p.fine) {
    for (let i = 0; i < 16; i++) {
      const a = 0.009 + i * 0.0068,
        r = 0.0265 - 0.00011 * i
      ring(tread, [
        [a, 0.022],
        [a + 0.0013, r],
        [a + 0.0048, r],
        [a + 0.0055, 0.022],
      ])
    }
    const button: V = [s * (start - 0.021), y + 0.004, z - 0.032]
    panel(g, s < 0 ? p.blade : signal, button, stern, 0.019, 0.022, 0.019, 0.006, 3)
    panel(g, chrome, [s * (start - 0.023), y + 0.023, z - 0.022], stern, 0.023, 0.011, 0.014, 0.003, 2)
  }
  const pivot: V = [s * (start - 0.021), y - 0.004, z + 0.034]
  g.band(iron, pivot, -0.019, 0.017, 0.017, 0, 0.003, p.nut, vertical)
  fasten(g, p, add(pivot, [0, 0.017, 0]), vertical, 0.007, lead)
  const end: V = [s * (outer - 0.008), y - 0.039, z + 0.073]
  strand(
    g,
    chrome,
    bezier(
      pivot,
      [s * start, y - 0.028, z + 0.105],
      [s * (outer - 0.05), y - 0.033, z + 0.056],
      end,
      p.fine ? 17 : 7,
    ),
    0.0067,
    p.nut,
  )
  g.band(p.cast, end, -0.008, 0.008, 0.0111, 0, 0.005, p.nut, lateral)
}

export function mirror(g: Shell, p: Fleet, s: number, start: V, at: V) {
  const c = add(at, [0, 0, 0.016])
  strand(
    g,
    p.cast,
    bezier(start, add(start, [0, 0.055, 0.021]), add(c, [-s * 0.07, -0.027, 0]), c, p.fine ? 15 : 5),
    0.0083,
    p.nut,
  )
  forge(
    g,
    p.flank,
    c,
    front,
    [
      [-0.016, 0.065, 0.039],
      [-0.011, 0.074, 0.044],
      [0.001, 0.07, 0.042],
      [0.024, 0.055, 0.032],
      [0.029, 0.024, 0.018],
    ],
    p.round,
  )
  panel(g, black, add(at, [0, 0, -0.002]), stern, 0.132, 0.077, 0.009, 0.03, p.detail)
  panel(g, metal.glass(0x63818e), add(at, [0, 0, -0.003]), stern, 0.12, 0.066, 0.006, 0.029, p.detail)
  if (p.fine) marker(g, p, add(c, [0, 0, 0.027]), front, 0.073, 0.013, signal, 5)
}
