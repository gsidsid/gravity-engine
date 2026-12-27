import { metal } from '../../../port/metalwork'
import { X, add, along, mul, type V } from '../../../vessel/geometry'
import { bezier, forge, shade, strand, tau } from '../../foundry/form.ts'
import { bright, black, brass, up, type Shop } from '../joinery.ts'
import { copper, presswork, milk, jade, tin } from '../bench.ts'

export const lacquer = metal.enamel(0x782e24)
const bone = metal.ceramic(0xe0d7bb)
const rice = metal.grit(0xdfc294)
const soy = metal.enamel(0x82401f)
const wakame = metal.grit(0x35412e)

function cookery(s: Shop, c: V, order: number) {
  const { g, theme } = s
  const point = (x: number, y: number, z: number) => add(c, [x, y, z])
  // Hand-pulled noodles wound on the surface. Each centreline dives into
  // the broth, offsetting the previous strand at its point of emergence.
  for (let i = 0; i < 10; i++) {
    const t = i * 0.58 + order * 0.41
    const dx = 0.054 * Math.cos(t),
      dz = 0.05 * Math.sin(t)
    const p = point(dx, 0.081, dz),
      q = point(dx * 0.35, 0.081, dz * 0.32)
    const k = 0.011 * Math.sin(3 * t)
    const a = point(dx * 1.65 - dz * 0.51, 0.103 + k, 1.68 * dz + dx * 0.45)
    const b = point(dx * 0.33 + dz * 0.96, 0.105 - k, 0.47 * dz - dx)
    strand(g, shade(rice, 0.9 + 0.08 * Math.sin(5.11 * i)), bezier(p, a, b, q, 11), 0.0026, 6)
  }
  // A halved soy egg, with a recessed yolk and a slightly tilted cut face.
  const egg = order === 0 ? point(-0.046, 0.087, 0.036) : point(0.044, 0.087, -0.023)
  const angle = 0.145
  const axis: [V, V, V] = [
    [0, Math.cos(angle), Math.sin(angle)],
    X,
    [0, Math.sin(angle), -Math.cos(angle)],
  ]
  forge(
    g,
    milk,
    egg,
    axis,
    [
      [-0.022, 0.011, 0.015, 0, 0, 2],
      [-0.01, 0.024, 0.033, 0, 0, 2.08],
      [0.006, 0.026, 0.036, 0, 0, 2],
      [0.009, 0.023, 0.033, 0, 0, 2.06],
    ],
    26,
    (_i, j) => shade(bone, 0.92 + 0.05 * Math.cos(j * 2.63)),
  )
  forge(
    g,
    metal.enamel(0xd98726),
    add(egg, [0, 0.001, 0.006]),
    axis,
    [
      [0.005, 0.015, 0.017, 0, 0, 2],
      [0.0093, 0.0165, 0.018, 0, 0, 2],
      [0.011, 0.013, 0.014, 0, 0, 2],
    ],
    20,
  )
  // Thin curls of green onion and a handful of fried seeds.
  for (let i = 0; i < 13; i++) {
    const a = i * 2.249 + order * 0.74
    const p = point(
      0.018 * Math.cos(a) + 0.024 * (order ? -0.72 : 1) + 0.011 * Math.sin(a * 1.57),
      0.0864 + (i % 3) * 0.00085,
      0.022 * Math.sin(a) - 0.014 + 0.018 * Math.sin(a * 0.58),
    )
    const r = 0.0041 + 0.0017 * Math.sin(a * 2.16) ** 2
    g.turn(
      shade(metal.grit(0x809548), 0.7 + 0.45 * Math.sin(a * 4.5) ** 2),
      p,
      [
        [-0.004, r],
        [0.005 + 0.003 * Math.cos(a), r],
        [0.005 + 0.003 * Math.cos(a), r - 0.0016],
        [-0.003, r - 0.0015],
      ],
      8,
      up,
    )
  }
  for (let i = 0; i < 17; i++) {
    const a = (i * tau) / 17 + 0.21 * order,
      r = 0.056 + 0.022 * Math.cos(5.2 * a) ** 2
    const p = point(r * Math.sin(a), 0.086, r * Math.cos(a))
    g.turn(
      i % 3 ? rice : wakame,
      p,
      [
        [-0.0005, 0.002],
        [0.0016, 0.0017],
        [0.002, 0.0005],
      ],
      6,
      up,
    )
  }
  // Local garnish: cold-water laver, toasted chili or mountain mushrooms.
  if (theme === 'ice') {
    for (let i = 0; i < 3; i++) {
      const x = -0.01 + 0.023 * i
      const z = -0.059 - 0.011 * Math.sin(i)
      g.loft(
        wakame,
        [
          [0.079 - 0.0014 * i, 0.013, 0.003, 0.002, x, -z],
          [0.115, 0.014, 0.004, 0.002, x - 0.004, -z + 0.009],
          [0.137 + 0.021 * Math.cos(4 * i), 0.014, 0.002, 0.001, x - 0.007, -z + 0.024],
        ],
        c,
        up,
      )
    }
  } else if (theme === 'badlands') {
    for (let i = 0; i < 4; i++) {
      const x = -0.033 + i * 0.018
      strand(
        g,
        shade(lacquer, 1.13 + i * 0.104),
        bezier(
          point(x, 0.083, -0.061),
          point(x + 0.033, 0.103, -0.051),
          point(x - 0.014, 0.097, -0.041),
          point(x - 0.022, 0.085, -0.029),
          8,
        ),
        0.003,
        6,
      )
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const p = point(-0.027 + 0.025 * i, 0.088, -0.053 - 0.008 * Math.sin(i))
      g.turn(
        rice,
        p,
        [
          [-0.006, 0.0065],
          [0.007, 0.0058],
          [0.008, 0.012],
        ],
        9,
        up,
      )
      g.turn(
        shade(soy, 0.75 + 0.21 * i),
        p,
        [
          [0.005, 0.007],
          [0.004, 0.014],
          [0.008, 0.015],
          [0.012, 0.01],
          [0.014, 0],
        ],
        12,
        up,
      )
    }
  }
}

export function soup(s: Shop, x: number, y: number, z: number, order = 0) {
  const { g, m, fine, theme } = s
  const c: V = [x, y, z]
  const glaze =
    theme === 'alpine' ? jade : theme === 'ice' ? metal.ceramic(0xc4c5bf) : metal.ceramic(0xca9b66)
  const trim = theme === 'ice' ? m.inlay : bone
  const n = fine ? 32 : 10
  if (fine) {
    g.turn(
      glaze,
      c,
      [
        [0, 0],
        [0, 0.044],
        [0.002, 0.046],
        [0.013, 0.046],
        [0.016, 0.048],
        [0.022, 0.061],
        [0.033, 0.075],
        [0.047, 0.086],
        [0.067, 0.095],
        [0.092, 0.102],
        [0.1, 0.106],
        [0.103, 0.106],
        [0.105, 0.104],
        [0.105, 0.101],
        [0.102, 0.099],
        [0.098, 0.098],
      ],
      n,
      up,
    )
    g.turn(
      bone,
      c,
      [
        [0.098, 0.098],
        [0.067, 0.089],
        [0.043, 0.074],
        [0.027, 0.051],
        [0.023, 0],
      ],
      n,
      up,
    )
    g.turn(
      trim,
      c,
      [
        [0.092, 0.101],
        [0.095, 0.104],
        [0.098, 0.1056],
        [0.099, 0.1045],
      ],
      n,
      up,
    )
    g.turn(
      brass,
      c,
      [
        [0.076, 0.096],
        [0.079, 0.0991],
        [0.081, 0.099],
        [0.082, 0.098],
      ],
      n,
      up,
    )
    g.turn(
      black,
      c,
      [
        [0.003, 0.045],
        [0.005, 0.0465],
        [0.008, 0.0464],
        [0.009, 0.045],
      ],
      n,
      up,
    )
  } else
    g.turn(
      glaze,
      c,
      [
        [0, 0.045],
        [0.034, 0.075],
        [0.102, 0.106],
        [0.102, 0.097],
        [0.063, 0.085],
      ],
      n,
      up,
    )
  const broth =
    theme === 'badlands' ? metal.enamel(0xa4411b) : theme === 'ice' ? metal.enamel(0x938044) : soy
  g.turn(
    broth,
    c,
    [
      [0.068, 0.087],
      [0.087, 0.096],
      [0.086, 0.09],
      [0.086, 0],
    ],
    n,
    up,
  )
  if (!fine) return
  cookery(s, c, order)
  // One set of chopsticks is supported on the rim. The other sits in a
  // folded paper sleeve by the as-yet undelivered bowl.
  const rest = order ? add(c, [0.012, 0.003, 0.119]) : add(c, [0.016, 0.107, 0.046])
  if (order) {
    g.box(milk, rest, [0.142, 0.006, 0.026], 0.002)
    g.box(lacquer, add(rest, [0.043, 0.002, 0]), [0.019, 0.003, 0.027], 0.001)
  }
  for (const i of [-1, 1]) {
    const a = add(rest, [-0.123, -0.0007, -0.028 + 0.008 * i]),
      b = add(rest, [0.123, 0, 0.026 + 0.004 * i])
    const axis = along(a, b)
    g.turn(
      rice,
      a,
      [
        [0, 0],
        [0, 0.0028],
        [0.05, 0.0034],
        [0.138, 0.003],
        [0.252, 0.0017],
        [0.252, 0],
      ],
      9,
      axis,
    )
    g.turn(
      lacquer,
      a,
      [
        [0.007, 0.0028],
        [0.009, 0.0036],
        [0.023, 0.0036],
        [0.026, 0.003],
      ],
      9,
      axis,
    )
  }
}

function cruet(s: Shop, c: V, k: number) {
  const { g, m, fine } = s,
    n = fine ? 18 : 7
  const paint = [lacquer, metal.glass(0x412522), metal.enamel(0x40503b), metal.enamel(0xc07f39)][k]
  const v = 0.126 + 0.014 * (k % 3)
  g.turn(
    paint,
    c,
    [
      [0, 0.038],
      [0.007, 0.042],
      [v - 0.034, 0.043],
      [v - 0.01, 0.033],
      [v, 0.018],
      [v + 0.024, 0.018],
    ],
    n,
    up,
  )
  g.turn(
    k === 2 ? m.inlay : bright,
    c,
    [
      [v + 0.018, 0.016],
      [v + 0.019, 0.023],
      [v + 0.035, 0.023],
      [v + 0.04, 0.019],
      [v + 0.042, 0],
    ],
    n,
    up,
  )
  if (!fine) return
  g.turn(
    black,
    c,
    [
      [v + 0.016, 0.016],
      [v + 0.017, 0.022],
      [v + 0.021, 0.022],
      [v + 0.022, 0.017],
    ],
    n,
    up,
  )
  g.turn(
    milk,
    c,
    [
      [0.028, 0.041],
      [0.031, 0.0433],
      [0.084, 0.0436],
      [0.086, 0.042],
    ],
    n,
    up,
  )
  g.turn(
    k === 2 ? brass : paint,
    c,
    [
      [0.067, 0.0433],
      [0.068, 0.0442],
      [0.076, 0.0443],
      [0.077, 0.0435],
    ],
    n,
    up,
  )
  g.turn(
    k === 2 ? jade : black,
    c,
    [
      [0.036, 0.0431],
      [0.037, 0.044],
      [0.04, 0.0441],
      [0.041, 0.0433],
    ],
    n,
    up,
  )
  g.box(k === 3 ? lacquer : paint, add(c, [0, 0.056, 0.0435]), [0.017, 0.014, 0.003], 0.001)
  const tip = add(c, [0, v + 0.039, 0])
  if (k % 2) {
    g.turn(
      lacquer,
      tip,
      [
        [0, 0.012],
        [0.005, 0.011],
        [0.024, 0.003],
        [0.024, 0],
      ],
      10,
      up,
    )
  } else {
    for (let j = 0; j < 5; j++) {
      const a = (tau * j) / 5
      g.band(
        black,
        add(tip, [0.011 * Math.cos(a), 0, 0.011 * Math.sin(a)]),
        0.002,
        0.0037,
        0.0017,
        0,
        0,
        7,
        up,
      )
    }
  }
}

export function seasonings(s: Shop, c: V) {
  const { g, fine } = s
  presswork(s, tin, add(c, [0, 0.012, 0]), up, 0.558, 0.172, 0.025, 0.022, 0.004, brass)
  presswork(s, black, add(c, [0, 0.024, 0]), up, 0.535, 0.15, 0.012, 0.016, 0.003)
  for (let i = 0; i < 4; i++) cruet(s, add(c, [-0.201 + 0.104 * i, 0.029, 0]), i)
  const p = add(c, [0.19, 0.029, 0])
  g.turn(
    copper,
    p,
    [
      [0, 0.043],
      [0.013, 0.048],
      [0.115, 0.05],
      [0.118, 0.046],
      [0.039, 0.043],
    ],
    fine ? 20 : 8,
    up,
  )
  for (let i = 0; i < (fine ? 11 : 4); i++) {
    const a = i * 2.4
    const q = add(p, [0.051 * Math.sin(a), 0.215 + 0.034 * Math.cos(a * 2), 0.047 * Math.cos(a)])
    const start = add(p, [0.012 * Math.sin(a), -0.004, 0.012 * Math.cos(a)])
    g.pipe(i % 4 ? rice : lacquer, start, q, 0.0025, fine ? 8 : 5, 0.0035)
    if (fine) {
      const tip = add(mul(q, 0.914), mul(start, 0.086))
      g.pipe(lacquer, tip, add(q, [0, 0.0006, 0]), 0.0039, 7)
    }
  }
}

// Nested ceramics leave an 18 mm rim exposed at each step. The top bowl
// has a full hollow return. The occluded interiors use shorter rings.
export function dishes(s: Shop, at: V, count: number) {
  const { g, fine, theme } = s
  const n = fine ? 17 : 8,
    coating = theme === 'badlands' ? milk : theme === 'ice' ? bone : jade
  for (let j = 0; j < count; j++) {
    const v = j * 0.022
    const p = add(at, [0, v, 0])
    g.turn(
      j % 2 ? coating : shade(coating, 0.9),
      p,
      [
        [0, 0.039],
        [0.008, 0.04],
        [0.032, 0.074],
        [0.078, 0.096],
        [0.081, 0.095],
        [0.081, 0.09],
        [0.045, 0.074],
        [0.022, 0.036],
        [0.019, 0.032],
      ],
      n,
      up,
    )
    if (fine)
      g.turn(
        brass,
        p,
        [
          [0.069, 0.09],
          [0.07, 0.093],
          [0.073, 0.094],
          [0.074, 0.092],
        ],
        n,
        up,
      )
    if (j === count - 1)
      g.turn(
        bone,
        p,
        [
          [0.019, 0.032],
          [0.017, 0],
        ],
        n,
        up,
      )
  }
}
