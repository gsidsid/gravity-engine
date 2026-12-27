import { metal, formedTube } from '../../../port/metalwork'
import { X, Y, Z, mul, add, type V, type Axes, type Coating } from '../../../vessel/geometry'
import { socketHead, shade, tau, bezier, strand } from '../../foundry/form.ts'
import { black, front, up, sides, type Shop } from '../joinery.ts'
import { tin, side, dry, presswork, cornerBolts, pull, rivet, numerals } from '../bench.ts'
import { word } from '../signs.ts'
import { menu } from './identity.ts'

const frost = metal.ceramic(0xd8d8cc)
const oxide = metal.amber(0xb35329)
const primer = metal.enamel(0x27505b)

function insulation(s: Shop) {
  const { g, fine, m } = s
  // The ridge sits above the return side of the kitchen. A steep left rake
  // sheds accumulation over the solid end. Service snow falls clear of entry.
  const ridge: [number, number][] = [
    [-3.173, 2.629],
    [-2.772, 3.159],
    [-1.515, 3.483],
    [0.341, 3.893],
    [0.819, 3.891],
    [2.349, 3.415],
    [2.814, 3.103],
    [3.158, 2.664],
  ]
  function fold(
    paint: Coating,
    z: number,
    w: number,
    y: number,
    d: number,
    c: number,
    overhang: number,
  ) {
    g.loft(
      paint,
      ridge.map(([x, h], i) => [
        i === 0 ? x - overhang : i === ridge.length - 1 ? x + overhang : x,
        d * 0.5,
        w * 0.5,
        c,
        h + y,
        z,
      ]),
      [0, 0, 0],
      side,
    )
  }
  fold(m.frame, -0.183, 4.116, -0.061, 0.21, 0.023, -0.068)
  const n = fine ? 9 : 5,
    pitch = 4.155 / n
  for (let k = 0; k < n; k++) {
    const z = -0.182 + pitch * (k - (n - 1) / 2)
    fold(
      k === n - 2 ? m.inlay : shade(m.panel, 0.92 + 0.069 * Math.sin(k * 1.527)),
      z,
      pitch - 0.012,
      0.098,
      0.155,
      0.036,
      0,
    )
    if (fine) {
      fold(m.trim, z - 0.134, 0.029, 0.183, 0.019, 0.006, -0.021)
      fold(black, z, 0.156, -0.161, 0.047, 0.016, -0.101)
    }
  }
  for (const [i, z] of [-2.216, 0.651, 1.919].entries()) {
    const last = i === 2
    fold(last ? m.inlay : primer, z, last ? 0.22 : 0.151, 0.014, 0.396, 0.041, 0.018)
    fold(m.trim, z + 0.038, 0.054, 0.213, 0.048, 0.009, 0.009)
    if (last) fold(frost, z + 0.106, 0.093, -0.031, 0.212, 0.026, -0.012)
  }
  // Gable over the rear wall. The upper seal overlaps the roof return.
  g.loft(
    m.frame,
    [
      [-2.958, 0.078, 0.068, 0.018, 2.862, 0],
      [-2.306, 0.233, 0.068, 0.021, 3.081, 0],
      [1.077, 0.438, 0.071, 0.024, 3.334, 0],
      [2.299, 0.211, 0.073, 0.028, 3.079, 0],
      [2.926, 0.068, 0.075, 0.011, 2.998, 0],
    ],
    [0, 0, -2.139],
    side,
  )
  presswork(s, primer, [0.507, 3.331, -2.217], front, 2.284, 0.628, 0.223, 0.14, 0.027, tin)
  if (fine) {
    for (let i = 0; i < 13; i++)
      g.box(tin, [0.507 + 0.149 * (i - 6), 3.318, -2.326], [0.093, 0.248, 0.027], 0.009)
    // Laminated collector is pitched with the skin. Break its metal seams
    // into individual antifreeze channels, leaving clear inspection strips.
    const a = 0.2174
    const axis: Axes = [
      [-Math.sin(a), Math.cos(a), 0],
      [Math.cos(a), Math.sin(a), 0],
      [0, 0, -1],
    ]
    for (let j = 0; j < 3; j++) {
      const z = 0.239 + 0.444 * j
      const p: V = [-0.929, 3.811, z]
      presswork(s, m.frame, p, axis, 1.989, 0.394, 0.097, 0.052, 0.009, tin)
      presswork(s, m.glass, add(p, mul(axis[0], 0.047)), axis, 1.912, 0.329, 0.035, 0.03, 0.006)
      for (let k = 0; k < 7; k++) {
        const pt = add(add(p, mul(axis[0], 0.065)), mul(axis[1], 0.244 * (k - 3)))
        g.box(m.trim, pt, [0.009, 0.013, 0.329], 0, axis)
      }
    }
  }
}

function bulkhead(s: Shop, a: number) {
  const { g, fine, m } = s
  const axis: Axes = [mul(X, a), Y, mul(Z, a)]
  const at = (d: number, y: number, z: number): V => [(2.997 + d) * a, y, z]
  const z = a < 0 ? -0.118 : -0.488
  const span = a < 0 ? 4.154 : 3.414
  const end = z + span * 0.5
  g.loft(
    black,
    [
      [0.083, 0.12, span * 0.5 - 0.093, 0.078],
      [0.293, 0.145, span * 0.5, 0.067],
      [2.356, 0.134, span * 0.5, 0.093],
      [2.892, 0.116, span * 0.5 - 0.017, 0.089],
    ],
    [a * 3.001, 0, z],
    up,
  )
  // Staggered thermal cassettes. Their rubber crowns break the path across
  // the hull. The central service core is free for the outer heat exchanger.
  for (let k = 0; k < 4; k++) {
    const q = z + (k - 1.5) * span * 0.237
    g.loft(
      k === 3 ? m.inlay : m.panel,
      [
        [0.131, 0.153, 0.342, 0.073],
        [0.346, 0.178, 0.387, 0.052],
        [1.23, 0.179, 0.339, 0.06],
        [1.423, 0.167, 0.298, 0.053],
        [2.553, 0.16, 0.348, 0.053],
        [2.782, 0.143, 0.293, 0.059],
      ],
      [2.999 * a, 0, q],
      up,
    )
    if (fine) {
      for (const y of [0.549, 1.977]) {
        presswork(
          s,
          k === 3 ? m.frame : m.trim,
          at(0.163, y, q),
          axis,
          0.668,
          0.389,
          0.047,
          0.061,
          0.009,
          black,
        )
        cornerBolts(s, at(0.1865, y, q), axis, 0.508, 0.292, 0.011)
        for (let j = 0; j < 3; j++)
          g.box(m.seam, at(0.182, y - 0.076 + j * 0.076, q), [0.028, 0.036, 0.196], 0.009)
      }
    }
    g.box(tin, at(-0.153, 1.147, q), [0.051, 1.941, 0.049], 0.008)
  }
  // Warm return from the floor to the outer condenser.
  if (fine) {
    for (const y of [1.054, 1.181]) {
      formedTube(
        g,
        tin,
        [
          at(0.111, y, z - 1.462),
          at(0.147, y, z - 1.462),
          at(0.147, y, z + 1.194),
          at(0.114, y, z + 1.194),
        ],
        0.018,
        0.028,
        12,
      )
    }
    for (let k = 0; k < 4; k++) {
      const q = z + (k - 1.5) * span * 0.237
      g.box(m.inlay, at(0.167, 1.137, q), [0.042, 0.205, 0.557], 0.008)
      for (let j = 0; j < 7; j++)
        g.box(
          j === 5 ? m.accent : tin,
          at(0.185, 1.137, q + (j - 3) * 0.062),
          [0.014, 0.143, 0.031],
          0.005,
        )
    }
  }
  // The entrance side is cut back, leaving the last portal's foot freestanding.
  for (const q of [end - 0.031, 1.948]) {
    if (a < 0 && q === 1.948) continue
    g.loft(
      m.inlay,
      [
        [0.096, 0.181, 0.183, 0.047],
        [0.419, 0.172, 0.194, 0.038],
        [2.349, 0.147, 0.141, 0.044],
        [2.686, 0.18, 0.172, 0.051],
        [2.896, 0.14, 0.156, 0.062],
      ],
      [a * 3.001, 0, q],
      up,
    )
    presswork(s, m.frame, at(-0.003, 1.438, q + 0.14), front, 0.291, 1.864, 0.082, 0.048, 0.014, tin)
    presswork(s, m.glow, at(-0.003, 1.449, q + 0.178), front, 0.044, 1.732, 0.019, 0.017, 0.003)
    if (fine) {
      for (const d of [0.359, 2.411]) {
        presswork(s, oxide, at(-0.003, d, q + 0.191), front, 0.281, 0.113, 0.064, 0.031, 0.008)
        for (const u of sides) rivet(s, at(-0.003 + u * 0.093, d, q + 0.222), front, 0.011)
      }
    }
  }
}

function spire(s: Shop) {
  const { g, m, fine } = s
  const x = -2.544,
    z = 1.95
  g.loft(
    m.frame,
    [
      [0.094, 0.321, 0.241, 0.095],
      [0.324, 0.289, 0.252, 0.071],
      [0.695, 0.251, 0.224, 0.065],
      [2.276, 0.253, 0.217, 0.056],
      [2.738, 0.187, 0.237, 0.057],
      [3.068, 0.114, 0.254, 0.069],
    ],
    [x, 0, z],
    up,
  )
  g.box(m.panel, [x, 0.394, z + 0.243], [0.455, 0.346, 0.094], 0.025)
  g.box(black, [x, 0.417, z + 0.291], [0.363, 0.15, 0.04], 0.012)
  presswork(s, tin, [x, 1.571, z + 0.204], front, 0.463, 1.917, 0.102, 0.093, 0.016, m.inlay)
  presswork(s, m.seam, [x, 1.571, z + 0.267], front, 0.392, 1.836, 0.068, 0.061, 0.011)
  const text = 'WAKE'
  for (let i = 0; i < 4; i++) {
    const y = 2.204 - i * 0.413
    presswork(s, m.glass, [x, y, z + 0.306], front, 0.335, 0.374, 0.026, 0.043, 0.009)
    word(s.w, text[i], [x, y, z + 0.319], 0.234, i === 0 ? m.glow : m.signal, fine)
  }
  if (fine) {
    numerals(s, '24', [x, 0.429, z + 0.311], 0.072, m.glow)
    for (const a of sides) {
      g.box(oxide, [x + a * 0.191, 1.626, z + 0.288], [0.014, 1.49, 0.036], 0.005)
      rivet(s, [x + 0.148 * a, 2.452, z + 0.299], front, 0.014)
    }
    pull(s, [x, 0.711, z + 0.302], 0.188, 0.016, 0.061)
  }
}

function shutter(s: Shop) {
  const { g, m, fine, w } = s
  // The folded shutter is held open on the cold side. Double skin, projecting
  // end gearboxes and a curved strip heater keep the hinged folds free.
  const center: V = [0.157, 2.84, 1.923]
  presswork(s, black, center, front, 5.433, 0.497, 0.287, 0.112, 0.018, m.trim)
  presswork(s, m.panel, add(center, [0, 0.084, 0.137]), front, 5.237, 0.236, 0.095, 0.079, 0.012)
  presswork(s, primer, add(center, [0, -0.122, 0.099]), front, 5.138, 0.183, 0.18, 0.072, 0.014, tin)
  for (const a of sides) {
    const p = add(center, [a * 2.281, 0.041, 0.188])
    g.turn(
      m.frame,
      p,
      [
        [-0.06, 0.211],
        [0.024, 0.211],
        [0.037, 0.186],
        [0.041, 0.147],
        [0.041, 0],
      ],
      fine ? 24 : 9,
      front,
    )
    g.band(tin, p, 0.033, 0.074, 0.151, 0.116, 0.008, fine ? 23 : 10, front)
    if (fine) {
      for (let i = 0; i < 9; i++) {
        const t = (tau * i) / 9
        const u = add(p, [0.082 * Math.sin(t), 0.082 * Math.cos(t), 0.041])
        g.box(black, u, [0.037, 0.031, 0.027], 0.009)
      }
      socketHead(g, add(p, [0, 0, 0.043]), Z, 0.035)
    }
    const light: V = [1.246 * a, 2.574, 1.913]
    presswork(s, m.frame, light, up, 2.309, 0.385, 0.137, 0.047, 0.009)
    presswork(s, m.glow, add(light, [0, -0.071, 0]), up, 2.197, 0.269, 0.037, 0.051, 0.006)
    w.lamp(add(light, [0, -0.111, 0]), 0xffc28c, 1.161, -0.91)
  }
  if (fine) {
    for (let i = 0; i < 13; i++) {
      const x = -1.717 + 0.314 * i
      presswork(
        s,
        i === 0 || i === 12 ? oxide : m.trim,
        [x, 2.939, 2.109],
        front,
        0.289,
        0.139,
        0.049,
        0.032,
        0.005,
        primer,
        2,
      )
      for (let j = 0; j < 5; j++)
        g.box(dry, [x + 0.043 * (j - 2), 2.939, 2.133], [0.017, 0.083, 0.012], 0.004)
      g.box(i % 5 ? m.trim : m.accent, [x, 2.705, 2.114], [0.274, 0.018, 0.015], 0.004)
    }
    for (let k = 0; k < 9; k++) {
      const y = 3.153 + 0.063 * k
      const width = 4.63 - k * 0.409
      g.box(k % 3 === 0 ? m.seam : m.trim, [0.303, y, 1.871], [width, 0.047, 0.139], 0.006)
    }
    g.box(m.inlay, [0.346, 3.487, 1.736], [0.147, 1.167, 0.212], 0.014)
    presswork(s, oxide, [0.346, 3.433, 1.961], front, 0.569, 0.453, 0.067, 0.065, 0.011, tin)
    numerals(s, '07', [0.346, 3.433, 1.9945], 0.231, frost)
    cornerBolts(s, [0.346, 3.433, 1.9945], front, 0.496, 0.37, 0.013)
  }
  const terminal: V = [1.612, 1.799, 0.708]
  g.box(m.frame, [1.612, 2.736, 0.603], [0.113, 1.662, 0.169], 0.024)
  menu(s, terminal)
  if (fine)
    strand(
      g,
      black,
      bezier(
        [1.612, 1.861, 0.653],
        [1.263, 1.729, 0.58],
        [1.396, 2.165, 0.608],
        [1.612, 2.168, 0.625],
        16,
      ),
      0.016,
      9,
    )
}

export function thermal(s: Shop) {
  insulation(s)
  for (const a of sides) bulkhead(s, a)
  spire(s)
  shutter(s)
}
