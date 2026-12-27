import { formedTube } from '../../../port/metalwork'
import { add, along, pi, tau, type V } from '../../../vessel/geometry'
import { salt, pewter, rubber, sides, up, type Site } from './commons.ts'
import { brass, zinc } from './fabric.ts'
import { blue, clay, iron, ray, zero } from './orbit.ts'

// An exposed Alpine cup rotor turns independently of the wind vane. The
// cups are hollow spinnings, with rolled rims visible at the leeward side.
function vane(s: Site) {
  const { g, m, fine } = s,
    n = fine ? 16 : 7
  const a = pi + 0.585
  const c = ray(a, 4.394, 0)
  const p = (x: number, y: number, z = 0): V => add(c, [x, y, z])
  g.band(iron, c, 3.016, 3.354, 0.274, 0, 0.027, n, up)
  g.band(m.panel, c, 3.336, 3.797, 0.156, 0, 0.017, n, up)
  g.pipe(zinc, p(0, 3.69), p(0, 6.731), 0.081, n, 0.043)
  for (const h of [3.762, 4.731, 5.331, 5.891, 6.326]) g.band(iron, c, h, h + 0.082, 0.103, 0, 0, n, up)
  g.band(m.accent, c, 5.834, 6.072, 0.128, 0, 0.017, n, up)
  g.pipe(iron, p(-0.831, 5.957), p(0.773, 5.957), 0.033, n)
  g.pipe(brass, p(0.736, 5.957), p(0.964, 5.957), 0.097, n, 0.007)
  g.loft(
    m.panel,
    [
      [-0.986, 0.217, 0.032, 0.013],
      [-0.816, 0.206, 0.035, 0.014],
      [-0.412, 0.049, 0.024, 0.011],
    ],
    p(0, 5.957),
  )
  if (fine)
    for (const d of sides) {
      g.box(brass, p(-0.886, 5.954, d * 0.036), [0.047, 0.364, 0.012])
      g.pipe(zinc, p(-0.792, 5.957, d * 0.031), p(-0.792, 5.957, d * 0.048), 0.036, 8)
    }
  g.band(blue, c, 6.36, 6.701, 0.119, 0, 0.026, n, up)
  g.band(m.signal, c, 6.662, 6.789, 0.084, 0, 0.018, n, up)
  for (let i = 0; i < 3; i++) {
    const a = 0.472 + (i * tau) / 3,
      q = add(c, ray(a, 0.542, 6.534))
    g.pipe(zinc, add(c, ray(a, 0.087, 6.534)), q, 0.023, n)
    g.turn(
      i === 0 ? m.accent : salt,
      q,
      [
        [-0.129, 0],
        [-0.111, 0.064],
        [-0.063, 0.113],
        [0.021, 0.142],
        [0.058, 0.142],
        [0.063, 0.126],
        [0.024, 0.123],
        [-0.049, 0.094],
        [-0.093, 0.052],
        [-0.106, 0],
      ],
      n,
      along(q, add(q, ray(a + pi * 0.5, 1, 0))),
    )
  }
  for (const d of sides) {
    g.pipe(iron, ray(a + d * 0.39, 4.393, 3.094), p(0, 5.37), 0.021, fine ? 8 : 6)
    g.pipe(zinc, p(0, 4.758), p(d * 0.616, 4.758), 0.04, n)
    const q = p(d * 0.564, 4.761)
    g.pipe(iron, add(q, [0, -0.157, 0]), add(q, [0, 0.177, 0]), 0.083, n)
    if (d < 0) {
      g.turn(
        brass,
        q,
        [
          [0.091, 0.073],
          [0.163, 0.248],
          [0.394, 0.263],
          [0.398, 0.239],
          [0.186, 0.218],
          [0.125, 0.061],
        ],
        n,
        up,
      )
    } else {
      for (let i = 0; i < (fine ? 8 : 4); i++) {
        const h = -0.146 + i * (fine ? 0.046 : 0.082)
        g.band(salt, q, h, h + 0.031, 0.179, 0, 0, n, up)
      }
    }
    if (fine)
      formedTube(
        g,
        rubber,
        [add(q, [0, -0.139, 0]), p(d * 0.496, 4.46, 0.071), p(d * 0.046, 4.408, 0.104), p(0, 3.697)],
        0.016,
        0.062,
        8,
      )
  }
}

// The Ice instruments are inside the mast fairing. The three open pairs
// above it measure time of flight across a heated sampling volume.
function ultrasonic(s: Site) {
  const { g, m, fine } = s,
    n = fine ? 32 : 12
  g.turn(
    salt,
    zero,
    [
      [5.469, 0],
      [5.469, 0.487],
      [5.612, 0.488],
      [5.818, 0.313],
      [5.918, 0.249],
      [5.918, 0],
    ],
    n,
    up,
  )
  g.band(blue, zero, 5.531, 5.612, 0.503, 0.414, 0, n, up)
  g.band(iron, zero, 5.876, 6.087, 0.252, 0, 0.021, n, up)
  g.band(m.glow, zero, 5.945, 6.011, 0.26, 0.228, 0, n, up)
  g.band(zinc, zero, 6.052, 6.141, 0.324, 0, 0.019, n, up)
  for (let i = 0; i < 3; i++) {
    const a = 0.73 + (i * tau) / 3
    const p = (r: number, h: number) => ray(a, r, h)
    formedTube(
      g,
      blue,
      [p(0.214, 6.116), p(0.421, 6.227), p(0.376, 6.643), p(0.157, 6.714)],
      0.036,
      0.088,
      fine ? 11 : 6,
    )
    for (const d of sides) {
      g.pipe(zinc, p(0.369, 6.441 + 0.182 * d), p(0.223, 6.441 + 0.124 * d), 0.06, fine ? 10 : 6, 0.044)
      g.pipe(m.accent, p(0.254, 6.441 + 0.133 * d), p(0.209, 6.441 + 0.118 * d), 0.047, fine ? 10 : 6)
    }
  }
  g.band(m.panel, zero, 6.676, 6.777, 0.223, 0, 0.024, n, up)
  g.band(m.glow, zero, 6.747, 6.873, 0.106, 0, 0.032, n, up)
  if (fine)
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16
      g.beam(iron, ray(a, 0.485, 5.613), ray(a, 0.275, 5.865), 0.048, 0.063)
    }
}

// A serviceable three-stage impactor on the lee parapet separates fine
// dust from grit. The removable collection jars are dark optical glass.
function sampler(s: Site) {
  const { g, m, fine } = s,
    n = fine ? 18 : 8
  for (const d of sides)
    g.beam(iron, [d * 0.834, 3.016, -4.344], [d * 0.671, 4.014, -4.116], 0.154, 0.159)
  g.box(m.inlay, [0, 3.957, -4.113], [2.416, 0.227, 0.58], fine ? 0.041 : 0)
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.823,
      c: V = [x, 4.039, -4.118]
    g.band(iron, c, -0.022, 0.126, 0.297, 0, 0.017, n, up)
    g.band(m.glass, c, 0.101, 0.366, 0.236, 0, 0, n, up)
    g.band(brass, c, 0.333, 0.417, 0.269, 0, 0.017, n, up)
    const h = 1.385 - 0.225 * i
    g.turn(
      clay,
      c,
      [
        [0.379, 0.168],
        [0.727, 0.331],
        [h, 0.331],
        [h + 0.052, 0.287],
        [h + 0.052, 0],
      ],
      n,
      up,
    )
    g.band(zinc, c, 0.731, 0.803, 0.354, 0.313, 0, n, up)
    g.band(iron, c, h + 0.043, h + 0.222, 0.144, 0, 0.014, n, up)
    g.band(m.panel, c, h + 0.19, h + 0.253, 0.241, 0, 0.013, n, up)
    g.pipe(iron, add(c, [0.163, 0.904, 0.179]), add(c, [0.163, 0.904, 0.49]), 0.129, n)
    if (!fine) continue
    for (let j = 0; j < 5; j++) {
      const a = (tau * j) / 5
      g.pipe(pewter, add(c, ray(a, 0.251, 0.104)), add(c, ray(a, 0.251, 0.385)), 0.024, 8)
    }
    g.pipe(zinc, add(c, [0.163, 0.904, 0.428]), add(c, [0.163, 0.904, 0.486]), 0.146, 12)
  }
}

export function station(s: Site) {
  if (s.ice) ultrasonic(s)
  else if (s.dry) sampler(s)
  else vane(s)
}
