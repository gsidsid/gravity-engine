// Winter glazing cart. Inverted carriage and two longitudinal rail trucks
// transfer load to the deck through a wide footprint. There is no central
// slew bearing or rotating boom. The cross-slide translates the head.
import { add, X, Y, Z, type Axes, type V } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { stamp } from '../civic/joinery.ts'
import { shade, sides, skin, socketHead, strand, tau } from '../foundry/form.ts'
import { scuff, weld, weep } from '../foundry/wear.ts'
import {
  aft,
  amber,
  ash,
  at,
  black,
  boot,
  chalk,
  chrome,
  cylinder,
  darkPane,
  hatch,
  hose,
  iron,
  nickel,
  nose,
  oxide,
  primer,
  ready,
  side,
  transverse,
  trunnion,
  up,
  zinc,
  type Rig,
} from './fabrication.ts'
import { vacuum } from './seal.ts'

function tread(m: Rig, s: number) {
  const { g, fine } = m
  const x = s * 1.419,
    fore = 0.793,
    rear = -1.928,
    y = 0.344
  const arc = fine ? 11 : 6,
    straight = fine ? 22 : 13
  const chain: { z: number; t: number }[] = []
  for (const i of [1, -1]) {
    const t = i === 1 ? 0 : Math.PI,
      start = i === 1 ? rear : fore,
      end = i === 1 ? fore : rear
    for (let j = 0; j < straight; j++) chain.push({ z: start + ((end - start) * j) / straight, t })
    for (let j = 0; j < arc; j++) chain.push({ z: end, t: t + (Math.PI * j) / arc })
  }
  const p = (j: number, u: number, r: number): V => {
    const { z, t } = chain[j]
    return [x + u, y + Math.cos(t) * r, z + Math.sin(t) * r]
  }
  const contour = fine
    ? [
        [-0.304, 0.264],
        [-0.311, 0.295],
        [-0.297, 0.311],
        [-0.218, 0.311],
        [-0.205, 0.304],
        [0.205, 0.304],
        [0.218, 0.311],
        [0.297, 0.311],
        [0.311, 0.295],
        [0.304, 0.264],
      ]
    : [
        [-0.296, 0.264],
        [-0.3, 0.312],
        [0.3, 0.312],
        [0.296, 0.264],
      ]
  const rows = contour.map(([u, r]) => chain.map((_, i) => p(i, u, r)))
  skin(g, rows, (i, j) => shade(boot, 0.939 + Math.sin(j * 42.243 + i * 0.381) * 0.147), true)
  skin(g, [rows[rows.length - 1], rows[0]], boot, true)
  // Recessed steel chain plates and broad shoes with broken ice cleats.
  for (let i = 0; i < chain.length; i++) {
    const { t } = chain[i],
      c = Math.cos(t),
      d = Math.sin(t)
    const a: Axes = [X, [0, c, d], [0, -d, c]]
    const wedge = i % (arc + straight) >= straight
    const width = wedge ? (fine ? 0.074 : 0.123) : fine ? 0.094 : 0.174
    const center = p(i, 0, 0.321)
    const mtl = i % 7 === 0 ? iron : black
    if (!fine) {
      g.box(mtl, center, [0.628, 0.046, width], 0, a)
      continue
    }
    g.box(mtl, center, [0.653, 0.029, width], 0, a)
    for (const k of sides) {
      g.box(
        i % 8 === 0 ? zinc : ash,
        at(center, a, 0.16 * k, 0.014, 0.011 * k),
        [0.302, 0.018, width * 0.616],
        0,
        a,
      )
    }
    const tip = p(i, s * 0.313, 0.294)
    g.band(iron, tip, -0.022, 0.019, 0.026, 0, 0, 8, side(s))
    g.band(nickel, tip, 0.016, 0.022, 0.014, 0, 0, 6, side(s))
  }
  // Two supported return sprockets and four smaller road rollers.
  for (let i = 0; i <= 5; i++) {
    const z = rear + ((fore - rear) * i) / 5
    const end = i === 0 || i === 5
    const hub: V = [x, end ? y : 0.282, z],
      ax = side(s)
    const r = end ? 0.266 : 0.207
    const n = fine ? 24 : 8
    g.band(black, hub, -0.249, 0.259, r, 0, fine ? 0.011 : 0, n, ax)
    g.band(end ? iron : zinc, hub, 0.242, 0.28, r * 0.831, 0, 0.006, n, ax)
    g.band(m.paint, hub, 0.275, 0.294, r * 0.579, 0, 0.005, n, ax)
    g.band(nickel, hub, 0.284, 0.317, 0.066, 0, 0.004, fine ? 10 : 6, ax)
    g.band(iron, hub, -0.391, -0.176, 0.101, 0, 0, m.n, ax)
    if (!fine) continue
    g.band(oxide, hub, 0.264, 0.287, r * 0.819, r * 0.731, 0.004, n, ax)
    g.band(boot, hub, 0.291, 0.309, r * 0.497, r * 0.372, 0.004, n, ax)
    for (let j = 0; j < 7; j++) {
      const a = (tau * j) / 7
      const p = at(hub, ax, 0.295, r * 0.433 * Math.sin(a), r * 0.433 * Math.cos(a))
      g.band(zinc, p, 0.006, 0.022, 0.014, 0, 0.001, 6, ax)
    }
    socketHead(g, at(hub, ax, 0.317, 0, 0), ax[0], 0.031)
    const axle = at(hub, ax, -0.33, 0, 0)
    g.beam(iron, axle, add(axle, [-s * 0.047, 0.187, 0.092]), 0.107, 0.093, 0.011)
  }
  // Inboard torque frame. The mudguard attaches by the top brackets.
  g.box(iron, [x - s * 0.34, 0.4, -0.554], [0.149, 0.293, 2.867], 0.016)
  g.loft(
    m.paint,
    [
      [-2.179, 0.251, 0.064, 0.017, 0, 0.694],
      [-1.968, 0.373, 0.082, 0.017, 0, 0.749],
      [0.697, 0.381, 0.078, 0.016, 0, 0.736],
      [1.069, 0.303, 0.046, 0.019, 0, 0.644],
    ],
    [x, 0, 0],
    nose,
  )
  for (const z of [-1.659, -0.192, 0.581]) {
    const p: V = [x + s * 0.321, 0.699, z]
    g.beam(iron, add(p, [-s * 0.663, -0.236, -0.088]), add(p, [-s * 0.621, 0.033, 0]), 0.084, 0.093)
    g.box(black, p, [0.149, 0.196, 0.138], 0.016)
    if (!fine) continue
    socketHead(g, add(p, [s * 0.0745, -0.029, 0]), [s, 0, 0], 0.019)
    g.box(m.trim, add(p, [s * 0.057, -0.037, 0]), [0.023, 0.089, 0.131], 0.004)
  }
  if (fine) {
    const rail: V = [x + 0.382 * s, 0.74, -0.549],
      f = side(s)
    g.box(zinc, rail, [0.048, 0.092, 2.448], 0.009)
    for (const k of sides) {
      const start = at(rail, f, 0.024, k * 0.931, 0.019)
      scuff(g, start, at(rail, f, 0.024, k * 0.694, -0.017), f[0], 0.009, 12 + k)
    }
    for (let k = 0; k < 6; k++) {
      const p = at(rail, f, 0.024, -1.071 + k * 0.421, -0.005)
      socketHead(g, p, f[0], 0.013)
      weep(g, p, [0, -0.028, 0.019], f[0], 0.022, 39 + k)
    }
  }
}

function carrier(m: Rig) {
  const { g, fine, paint, trim } = m
  for (const s of sides) tread(m, s)
  g.box(black, [0, 0.482, -0.451], [2.177, 0.346, 2.711], 0.074)
  g.loft(
    paint,
    [
      [-2.191, 0.821, 0.111, 0.057, 0, 0.751],
      [-2.069, 1.103, 0.189, 0.069, 0, 0.762],
      [0.629, 1.238, 0.213, 0.089, 0, 0.753],
      [1.129, 0.949, 0.113, 0.049, 0, 0.581],
    ],
    [0, 0, 0],
    nose,
  )
  // Front snow wedge and four separate sacrificial teeth. When the
  // carriage is parked, the blade takes the residual longitudinal thrust.
  g.loft(
    iron,
    [
      [-1.814, 0.21, 0.068, 0.028, 0.367, 1.009],
      [-1.626, 0.24, 0.102, 0.031, 0.368, 1.031],
      [-0.164, 0.248, 0.113, 0.027, 0.376, 1.226],
      [0.16, 0.248, 0.113, 0.027, 0.376, 1.226],
      [1.625, 0.24, 0.102, 0.031, 0.368, 1.031],
      [1.814, 0.21, 0.068, 0.028, 0.367, 1.009],
    ],
    [0, 0, 0],
    transverse,
  )
  for (const s of sides) {
    const p: V = [s * 0.864, 0.543, 1.074]
    g.beam(black, [s * 0.74, 0.463, 0.232], [s * 0.926, 0.402, 1.23], 0.117, 0.179)
    g.beam(zinc, p, add(p, [s * 0.079, -0.123, 0.126]), 0.077, 0.122)
    g.beam(trim, [s * 0.135, 0.555, 1.47], [s * 1.762, 0.531, 1.231], 0.059, 0.057)
    for (let j = 0; j < 2; j++) {
      const h = j * 0.805
      g.beam(
        ash,
        [s * (0.049 + h), 0.143, 1.451 - 0.124 * h],
        [s * (0.813 + h), 0.148, 1.341 - 0.124 * h],
        0.107,
        0.104,
      )
    }
    if (!fine) continue
    for (let j = 0; j < 8; j++) {
      const u = j * 0.214
      const p: V = [s * (0.083 + u), 0.153, 1.486 - 0.149 * u]
      g.pipe(black, add(p, [0, 0, -0.064]), add(p, [0, 0, 0.036]), 0.027, 12)
      socketHead(g, add(p, [0, 0, 0.036]), Z, 0.014)
    }
    g.band(iron, p, -0.167, 0.073, 0.047, 0, 0.004, 12, nose)
    g.band(amber, p, 0.053, 0.106, 0.024, 0, 0.004, 12, nose)
  }
}

// Counterweight is a pair of power cassettes with a glove-clear filler
// door in the valley between them. Heat from the motor goes up to the seals.
function ballast(m: Rig) {
  const { g, fine, trim, paint } = m
  const lift: V = [0, 1.19, -1.402]
  g.loft(
    iron,
    [
      [0.846, 0.962, 0.427, 0.074],
      [1.094, 1.055, 0.593, 0.092],
      [1.357, 0.991, 0.54, 0.073],
    ],
    [0, 0, -1.49],
    [[0, 1, 0], X, [0, 0, -1]],
  )
  g.box(black, add(lift, [0, 0.176, 0]), [0.626, 0.106, 0.562], 0.016)
  g.box(trim, add(lift, [0, 0.212, 0]), [0.564, 0.078, 0.49], 0.009)
  g.box(black, [0, 1.104, -2.051], [1.863, 0.329, 0.153], 0.031)
  g.box(zinc, [0, 0.785, -2.113], [1.945, 0.252, 0.179], 0.044)
  for (const s of sides) {
    const c: V = [s * 0.772, 1.147, -1.535]
    const f = side(s)
    g.box(paint, c, [0.821, 0.669, 1.077], 0.064)
    g.box(black, add(c, [0, 0.307, 0]), [0.706, 0.109, 0.955], 0.023)
    g.box(trim, add(c, [0, 0.36, 0]), [0.685, 0.055, 0.926], 0.018)
    const core = add(c, [0, 0.388, 0])
    g.band(black, core, -0.035, 0.012, 0.29, 0, 0.008, m.big, up)
    g.band(zinc, core, -0.009, 0.025, 0.291, 0.251, 0.006, m.big, up)
    for (let i = 0; i < (fine ? 12 : 6); i++) {
      const a = (tau * i) / (fine ? 12 : 6)
      const q = (r: number, t: number, h: number): V => add(core, [r * Math.sin(t), h, r * Math.cos(t)])
      g.beam(iron, q(0.034, a, 0.018), q(0.25, a + 0.29, 0.019), 0.017, fine ? 0.063 : 0.103)
    }
    g.band(iron, core, 0.009, 0.049, 0.079, 0, 0.005, m.round, up)
    const flank = at(c, f, 0.408, -0.011, -0.009)
    g.box(iron, flank, [0.076, 0.834, 0.462], 0.017, f)
    g.box(black, at(flank, f, 0.05, 0.014, 0), [0.05, 0.742, 0.361], 0.009, f)
    const blades = fine ? 14 : 6
    for (let i = 0; i < blades; i++) {
      const u = ((i + 0.5 - blades * 0.5) * 0.676) / blades
      g.beam(
        i === blades - 2 ? trim : zinc,
        at(flank, f, 0.084, u, -0.161),
        at(flank, f, 0.083, u + 0.028, 0.162),
        fine ? 0.018 : 0.044,
        0.033,
      )
    }
    const p: V = [s * 0.79, 1.109, -2.122]
    g.box(boot, p, [0.225, 0.234, 0.093], 0.016)
    g.band(nickel, p, 0.033, 0.076, 0.084, 0, 0.007, m.round, aft)
    g.band(amber, p, 0.064, 0.081, 0.069, 0, 0.005, m.n, aft)
    if (!fine) continue
    for (let i = -4; i <= 4; i++) {
      const u = i * 0.057,
        b = Math.sqrt(0.268 * 0.268 - u * u)
      g.pipe(zinc, add(core, [u, 0.033, -b]), add(core, [u, 0.033, b]), 0.007, 8)
    }
    g.band(nickel, core, 0.044, 0.062, 0.032, 0, 0.003, 6, up)
    socketHead(g, add(core, [0, 0.062, 0]), Y, 0.017)
    for (const j of sides) {
      const y = j * 0.206
      for (const t of sides) socketHead(g, at(flank, f, 0.038, 0.361 * t, y), f[0], 0.009)
      socketHead(g, add(p, [j * 0.082, 0.071, -0.0465]), aft[0], 0.009)
    }
    for (const t of sides) {
      const y = 0.786 + 0.023 * t
      const u = 0.681 * s
      g.box(black, [u, y, -2.207], [0.301, 0.021, 0.033], 0.003)
    }
    const j = add(lift, [0.205 * s, 0.251, 0])
    formedTube(
      g,
      iron,
      [
        add(j, [0, -0.015, -0.113]),
        add(j, [0, 0.068, -0.113]),
        add(j, [0, 0.068, 0.113]),
        add(j, [0, -0.015, 0.113]),
      ],
      0.016,
      0.04,
      9,
    )
    g.box(primer, [s * 0.573, 0.742, -2.234], [0.158, 0.083, 0.036], 0.005)
    g.pipe(zinc, [s * 0.461, 0.712, -2.195], [s * 0.461, 0.664, -2.352], 0.034, 14)
    g.pipe(iron, [s * 0.461, 0.667, -2.33], [s * 0.697, 0.667, -2.316], 0.026, 12)
  }
  hatch(m, [0, 1.111, -2.124], aft, 0.883, 0.251, paint, 'T13')
  if (fine) {
    for (const s of sides) {
      scuff(g, [s * 0.716, 0.826, -2.2025], [s * 0.864, 0.754, -2.2025], aft[0], 0.009, 39 + s)
      weep(g, [s * 0.321, 0.843, -2.2025], [0.019, -0.129, 0], aft[0], 0.037, 75 + s)
    }
  }
}

// Offset cab sits inside a rollover hoop. Stepped glass on either side
// of the mullions gives the driver a sightline along the carriage.
function cab(m: Rig) {
  const { g, paint, trim, fine } = m
  const c: V = [-0.718, 0, -0.452],
    f = side(-1)
  const p = (x: number, y: number, z: number): V => add(c, [x, y, z])
  g.loft(
    black,
    [
      [0.861, 0.456, 0.587, 0.051],
      [1.287, 0.447, 0.58, 0.043],
      [1.481, 0.436, 0.594, 0.049],
      [2.492, 0.419, 0.502, 0.036, 0, -0.032],
      [2.582, 0.404, 0.483, 0.049],
    ],
    c,
    [[0, 1, 0], X, [0, 0, -1]],
  )
  g.loft(
    paint,
    [
      [0.974, 0.471, 0.62, 0.032],
      [1.251, 0.47, 0.619, 0.041],
      [1.432, 0.462, 0.634, 0.036],
    ],
    c,
    [[0, 1, 0], X, [0, 0, -1]],
  )
  // Both face and return windows rake under separate insulated hoods.
  g.loft(
    darkPane,
    [
      [1.519, 0.354, 0.05, 0.009, -0.023, -0.564],
      [1.684, 0.387, 0.047, 0.018, 0, -0.572],
      [2.351, 0.376, 0.04, 0.009, 0, -0.54],
      [2.424, 0.359, 0.031, 0.011, -0.006, -0.523],
    ],
    c,
    [[0, 1, 0], X, [0, 0, -1]],
  )
  g.loft(
    iron,
    [
      [2.406, 0.445, 0.597, 0.019, 0, -0.007],
      [2.496, 0.469, 0.616, 0.02],
      [2.609, 0.411, 0.563, 0.026, 0, 0.041],
    ],
    c,
    [[0, 1, 0], X, [0, 0, -1]],
  )
  g.box(trim, p(0, 2.61, -0.039), [0.811, 0.033, 1.093], 0.009)
  const door = p(-0.438, 1.865, -0.073)
  g.box(paint, door, [0.102, 0.786, 1.185], 0.029, f)
  g.box(black, add(door, [-0.039, 0.127, 0]), [0.061, 0.704, 0.794], 0.018, f)
  g.box(darkPane, add(door, [-0.067, 0.127, 0]), [0.032, 0.637, 0.72], 0.016, f)
  const latch = add(door, [-0.068, -0.365, 0])
  g.box(black, latch, [0.109, 0.071, 0.269], 0.009)
  for (const t of sides) {
    const x = t * 0.428
    formedTube(
      g,
      zinc,
      [
        p(x, 1.315, 0.634),
        p(t * 0.466, 2.498, 0.569),
        p(t * 0.462, 2.521, -0.516),
        p(t * 0.431, 1.328, -0.52),
      ],
      0.041,
      0.094,
      fine ? 14 : 7,
    )
    g.box(iron, p(x * 0.367, 2.471, 0.611), [0.238, 0.134, 0.104], 0.011)
    g.box(ready, p(x * 0.367, 2.469, 0.659), [0.183, 0.074, 0.022], 0.006)
    g.box(black, p(x * 0.92, 1.475, 0.598), [0.052, 0.102, 0.143], 0.012)
    if (fine) {
      const q = p(x, 1.413, 0.689)
      socketHead(g, q, Z, 0.012)
      g.box(iron, p(x * 0.96, 1.424, 0.639), [0.117, 0.137, 0.1], 0.009)
      const y = t * 0.487
      g.pipe(nickel, add(door, [-0.067, y, -0.314]), add(door, [-0.067, y, -0.176]), 0.029, 12)
      g.pipe(iron, add(door, [-0.032, y, -0.267]), add(door, [-0.079, y, -0.267]), 0.044, 14)
    }
  }
  if (!fine) return
  hatch(m, p(0.443, 1.787, -0.116), side(1), 0.712, 0.47, trim, 'T3')
  formedTube(
    g,
    iron,
    [
      add(latch, [0, 0, -0.09]),
      add(latch, [-0.11, 0, -0.09]),
      add(latch, [-0.11, 0, 0.09]),
      add(latch, [0, 0, 0.09]),
    ],
    0.016,
    0.04,
    9,
  )
  // Indexed wiper parked against the shaded lower corner.
  g.band(iron, p(-0.216, 1.466, 0.628), -0.081, 0.072, 0.062, 0, 0.004, 16, nose)
  g.beam(nickel, p(-0.216, 1.466, 0.682), p(0.184, 1.831, 0.643), 0.024, 0.022)
  g.beam(black, p(0.047, 1.591, 0.662), p(0.273, 2.212, 0.614), 0.046, 0.028)
  socketHead(g, p(-0.216, 1.466, 0.7), Z, 0.019)
  for (let j = 0; j < 8; j++) {
    const z = -0.362 + j * 0.096
    g.box(iron, p(-0.263, 2.634, z), [0.196, 0.023, 0.049], 0.003)
  }
  const antenna = p(0.202, 2.649, -0.357)
  g.band(black, antenna, -0.042, 0.056, 0.054, 0, 0.006, 16, up)
  g.pipe(boot, antenna, p(0.219, 2.917, -0.397), 0.011, 8)
  const beacon = p(0.132, 2.632, 0.294)
  g.band(iron, beacon, -0.016, 0.064, 0.119, 0, 0.007, 20, up)
  g.band(amber, beacon, 0.051, 0.129, 0.102, 0, 0.011, 20, up)
  g.band(nickel, beacon, 0.113, 0.148, 0.114, 0, 0.006, 20, up)
  stamp(g, 'T1', add(door, [-0.051, -0.37, 0.211]), 0.119, chalk, Z, Y, 0.002)
  weep(g, add(door, [-0.051, -0.42, -0.276]), [0, -0.103, 0.012], f[0], 0.031, 44)
  scuff(g, add(door, [-0.051, -0.421, 0.223]), add(door, [-0.051, -0.382, 0.31]), f[0], 0.013, 72)
  // Expanded step treads folded over the near track.
  for (let i = 0; i < 2; i++) {
    const step = p(-0.68, 0.927 + i * 0.197, 0.044)
    g.box(iron, step, [0.312, 0.048, 0.413], 0.009)
    for (let j = 0; j < 7; j++) {
      g.box(zinc, add(step, [0.025, 0.025, -0.166 + j * 0.052]), [0.218, 0.012, 0.022], 0.003)
    }
    for (const t of sides)
      g.beam(
        black,
        add(step, [0.105, 0, 0.149 * t]),
        p(-0.428, 1.053 + i * 0.171, 0.149 * t),
        0.034,
        0.039,
      )
  }
  formedTube(
    g,
    zinc,
    [p(-0.395, 1.153, 0.52), p(-0.689, 1.338, 0.498), p(-0.683, 1.706, 0.436), p(-0.414, 1.859, 0.389)],
    0.019,
    0.071,
    10,
  )
}

function truck(m: Rig) {
  carrier(m)
  ballast(m)
  cab(m)
}

// The cutting edge is flat. A compound roll in the mouldboard lifts snow
// over it. The two halves are replaceable in the field.
function spoil(m: Rig) {
  const { g, fine } = m
  for (const s of sides) {
    const point = (u: number, t: number): V => {
      const taper = 0.09 * Math.max(0, (u - 0.79) / 0.21)
      return [
        s * (0.019 + u * 1.765),
        0.178 + (0.431 - taper) * t,
        1.506 - u * 0.248 - 0.74 * t * (1 - t) * 0.417,
      ]
    }
    const profile = Array.from({ length: fine ? 12 : 4 }, (_, j) => j / (fine ? 11 : 3))
    const contour = profile.map((t) => [
      point(0, t),
      point(0.116, t),
      point(0.5, t),
      point(0.819, t),
      point(0.933, t),
      point(1, t),
    ])
    skin(g, contour, (i, j) => shade(ash, 0.875 - 0.188 * Math.cos(i * 1.32 + 2.27 * j)), false, s < 0)
    for (const k of [0.149, 0.704]) {
      const a = point(k, 0.842)
      g.pipe(iron, add(a, [0, -0.161, -0.247]), a, 0.035, fine ? 12 : 6)
      g.beam(m.trim, add(a, [0, 0.045, -0.15]), add(a, [0, 0.062, 0.056]), 0.044, 0.079)
    }
    if (!fine) continue
    const inside = contour.map((row) => row.map((p) => add(p, [0, 0, -0.02])))
    skin(g, inside, iron, false, s > 0)
    for (const i of [0, contour.length - 1]) {
      for (let j = 0; j < 5; j++)
        g.face([contour[i][j], contour[i][j + 1], inside[i][j + 1], inside[i][j]], iron, [
          0,
          i === 0 ? -1 : 1,
          0,
        ])
    }
    for (const i of [0, 5]) {
      for (let j = 0; j < contour.length - 1; j++)
        g.face([contour[j][i], contour[j + 1][i], inside[j + 1][i], inside[j][i]], zinc, [
          i === 0 ? -s : s,
          0,
          0,
        ])
    }
    const normal: V = [s * 0.13915, 0, 0.99027]
    for (const j of [0.073, 0.409, 0.743, 0.969]) {
      const p = point(j, 0.832)
      g.pipe(iron, add(p, [0, 0, -0.092]), add(p, [0, 0, 0.011]), 0.023, 10)
      socketHead(g, add(p, [0, 0, 0.011]), Z, 0.013)
      const edge = point(j, 0.095)
      g.pipe(zinc, add(edge, [0, 0, -0.089]), add(edge, [0, 0, 0.012]), 0.035, 12)
      socketHead(g, add(edge, [0, 0, 0.012]), normal, 0.019)
    }
    for (const k of [0.236, 0.517, 0.814]) {
      const p = point(k, 0.289)
      const anchor = add(p, [0, 0, -0.12])
      g.pipe(black, anchor, add(p, [0, 0, 0.027]), 0.037, 12)
      g.band(m.trim, add(p, [0, 0, 0.006]), -0.01, 0.038, 0.032, 0, 0.004, 6, nose)
    }
    const x = 1.419 * s
    for (const z of [-1.443, -0.372, 0.149]) {
      const c: V = [x, 0.808 - (z + 0.554) * 0.005, z]
      const n: V = [s, 0, 0]
      g.box(m.paint, c, [0.486, 0.022, 0.282], 0.006)
      for (let k = 0; k < 7; k++) {
        const u = k * 0.034 - 0.102
        g.beam(iron, [x - 0.204, c[1] + 0.014, u + z], [x + 0.16, c[1] + 0.014, u + z], 0.012, 0.017)
      }
      for (const k of sides)
        g.pipe(
          nickel,
          add(c, [s * 0.208, 0.005, 0.099 * k]),
          add(c, [s * 0.208, 0.023, 0.099 * k]),
          0.015,
          6,
        )
      g.pipe(iron, add(c, [s * 0.203, 0.009, 0]), add(c, [s * 0.286, -0.036, 0]), 0.019, 9)
      socketHead(g, add(c, [s * 0.284, -0.036, 0]), n, 0.012)
    }
  }
}

function upright(m: Rig, s: number) {
  const { g, fine, paint, trim, round } = m
  const x = 0.741 * s,
    base: V = [x, 0, 0.751],
    f = side(s)
  const p = (dx: number, y: number, z: number): V => add(base, [dx * s, y, z])
  // C-section is open towards the glazing head. Hardened guide strips
  // bear on two sets of eccentric rollers, one above and one below the ram.
  g.loft(
    iron,
    [
      [0.703, 0.239, 0.216, 0.02],
      [0.889, 0.241, 0.214, 0.016],
      [1.119, 0.188, 0.162, 0.013],
      [1.257, 0.154, 0.159, 0.012],
    ],
    base,
    up,
  )
  g.box(paint, p(0, 2.038, -0.115), [0.289, 2.223, 0.159], 0.013)
  for (const k of sides) {
    g.box(iron, p(k * 0.117, 2.083, 0.034), [0.059, 2.17, 0.312], 0.011)
    g.box(nickel, p(k * 0.091, 2.137, 0.105), [0.039, 1.96, 0.057], 0.006)
    const z = p(k * 0.1065, 1.293, 0.023)
    if (fine) socketHead(g, add(z, [s * k * 0.04, 0, 0]), [s * k, 0, 0], 0.014)
  }
  g.band(chrome, base, 0.927, 3.129, 0.038, 0, 0.003, round, up)
  g.band(black, base, 1.071, 1.416, 0.077, 0, 0.006, round, up)
  g.band(black, base, 2.913, 3.061, 0.078, 0, 0.006, round, up)
  g.band(trim, base, 1.319, 1.455, 0.084, 0, 0.005, round, up)
  g.box(black, p(0, 2.134, 0.206), [0.152, 0.738, 0.329], 0.013)
  for (const y of [1.866, 2.384]) {
    const q = p(0, y, 0.148)
    trunnion(m, q, transverse, 0.097, 0.187, trim)
    g.box(iron, p(s * 0.008, y, 0.543), [0.159, 0.163, 0.697], 0.016)
    g.box(trim, p(s * 0.009, y, 0.476), [0.173, 0.176, 0.108], 0.007)
    if (!fine) continue
    g.band(zinc, q, -0.129, 0.124, 0.111, 0.084, 0.004, round, transverse)
    for (const k of sides) {
      const a = p(0.0795 + s * 0.008, y + 0.061 * k, 0.556)
      const b = p(0.0795 + s * 0.008, y + 0.061 * k, 0.69)
      weld(g, a, b, f[0], 0.0044)
    }
  }
  g.box(iron, p(0, 2.113, 0.829), [0.189, 0.731, 0.126], 0.012)
  g.band(black, p(0, 2.18, 0.819), -0.057, 0.093, 0.137, 0, 0.013, round, nose)
  if (!fine) return
  // Single-start ball screw with a captive, split drive nut.
  const turns = 17
  const spring = Array.from({ length: turns * 14 + 1 }, (_, k): V => {
    const t = k / (turns * 14)
    return add(base, [
      0.04 * Math.cos(turns * tau * t),
      1.443 + t * 1.504,
      0.04 * Math.sin(turns * tau * t),
    ])
  })
  strand(g, zinc, spring, 0.0056, 6)
  for (const h of [1.789, 2.437]) g.band(oxide, base, h - 0.055, h + 0.086, 0.069, 0.034, 0.006, 20, up)
  const returnLine = p(0.177, 1.067, -0.107)
  hose(m, returnLine, p(0.324, 1.251, -0.19), p(0.329, 2.317, -0.294), p(0.123, 2.67, -0.108), 0.027)
  g.pipe(zinc, p(0.11, 1.083, -0.092), p(0.194, 1.061, -0.112), 0.034, 12)
  for (const y of [1.426, 1.569, 2.711, 2.896]) {
    const c = p(0.146, y, 0.048)
    g.box(black, c, [0.064, 0.064, 0.241], 0.008)
    for (const t of sides) socketHead(g, add(c, [0.032 * s, 0, 0.072 * t]), f[0], 0.015)
  }
  for (const k of sides) {
    const a = p(0.081, 2.266 + k * 0.164, 0.561)
    const b = p(0.098, 2.166 + k * 0.161, 0.87)
    g.pipe(m.trim, a, b, 0.015, 8)
  }
  g.pipe(nickel, p(0, 3.142, 0.069), p(0, 3.142, 0.246), 0.048, 16)
  g.band(ready, p(0, 3.142, 0.244), -0.013, 0.027, 0.033, 0, 0.003, 16, nose)
}

function mast(m: Rig) {
  const { g, fine, paint } = m
  for (const s of sides) upright(m, s)
  g.loft(
    iron,
    [
      [-0.947, 0.069, 0.149, 0.018],
      [-0.829, 0.126, 0.247, 0.021],
      [0.824, 0.127, 0.247, 0.019],
      [0.939, 0.078, 0.159, 0.018],
    ],
    [0, 3.112, 0.721],
    transverse,
  )
  g.box(m.trim, [0, 3.232, 0.735], [1.592, 0.068, 0.44], 0.008)
  g.box(black, [0, 3.114, 0.964], [1.077, 0.173, 0.092], 0.009)
  g.box(zinc, [0, 2.164, 1.487], [1.428, 0.286, 0.226], 0.014)
  const crossing: V = [0.107, 2.18, 1.554]
  g.band(iron, crossing, -0.127, 0.153, 0.251, 0, 0.017, m.big, nose)
  const chamber: V = [0.703, 1.243, -0.107]
  g.box(paint, chamber, [0.837, 0.762, 1.376], 0.041)
  g.box(black, add(chamber, [0, 0.402, 0]), [0.747, 0.11, 1.178], 0.017)
  g.box(m.trim, add(chamber, [0, 0.433, 0]), [0.656, 0.094, 1.11], 0.012)
  for (const k of sides) {
    const c = add(chamber, [0.189 * k, 0.544, -0.057])
    g.band(iron, c, -0.414, 0.461, 0.134, 0, 0.014, m.round, nose)
    g.band(nickel, c, 0.441, 0.499, 0.101, 0, 0.012, m.round, nose)
    g.band(iron, c, -0.484, -0.391, 0.129, 0, 0.009, m.round, nose)
    for (const z of [-0.184, 0.243]) {
      g.band(oxide, c, z - 0.027, z + 0.027, 0.144, 0.122, 0.004, m.round, nose)
    }
  }
  hatch(m, add(chamber, [0.415, 0, -0.164]), side(1), 0.862, 0.459, iron, 'R1')
  if (!fine) return
  for (let j = 0; j < 31; j++) {
    const x = -0.449 + j * 0.0298
    g.box(j % 8 === 7 ? amber : zinc, [x, 3.119, 1.016], [0.016, 0.095, 0.039], 0.003)
  }
  for (const s of sides) {
    const c: V = [s * 0.462, 3.189, 0.653]
    g.band(black, c, 0.058, 0.085, 0.079, 0, 0.003, 18, up)
    g.band(chrome, c, 0.082, 0.095, 0.046, 0, 0.002, 6, up)
    const valve = add(chamber, [0.189 * s, 0.544, 0.442])
    const target: V = [0.647 + 0.111 * s, 1.657, 0.652]
    hose(
      m,
      add(valve, [0, 0, -0.01]),
      add(valve, [0.08, 0.216, 0.231]),
      add(target, [0.13, 0.159, -0.12]),
      target,
      0.021,
    )
  }
  // Two reserve drums drain through one cold trap with an accessible
  // sight gauge. The trap bolts directly to the feed carriage.
  g.band(zinc, [1.151, 1.249, 0.284], -0.099, 0.122, 0.119, 0, 0.009, 28, transverse)
  g.band(black, [1.15, 1.249, 0.284], 0.101, 0.144, 0.077, 0, 0.006, 24, transverse)
  g.band(darkPane, [1.15, 1.249, 0.284], 0.135, 0.149, 0.063, 0, 0.003, 20, transverse)
  for (let i = 0; i < 7; i++) {
    const z = 0.249 + i * 0.011
    g.box(i > 4 ? ready : chrome, [1.299, 1.249, z], [0.006, 0.019, 0.006])
  }
  cylinder(m, [0.023, 0.779, -0.347], [0.034, 2.97, 0.613], 0.069, zinc)
  g.pipe(iron, [-0.113, 1.059, -0.347], [0.123, 1.059, -0.347], 0.151, 18)
}

export function snowrail(m: Rig) {
  truck(m)
  spoil(m)
  mast(m)
  tying(m)
  vacuum(m)
}

// Rear stays do the longitudinal work on the mast. The top plate can
// be lowered independently of the carriage for access to the two screws.
function tying(m: Rig) {
  const { g, fine } = m
  for (const s of sides) {
    const a: V = [s * 1.201, 0.875, -0.118],
      b: V = [s * 0.845, 1.911, 0.701]
    const c: V = [s * 1.177, 0.886, 0.274]
    g.beam(m.paint, a, b, 0.074, 0.097, fine ? 0.01 : 0)
    g.beam(iron, b, c, 0.038, 0.062, fine ? 0.005 : 0)
    g.box(black, a, [0.179, 0.206, 0.441], 0.018)
    g.band(iron, b, -0.147, 0.13, 0.064, 0, 0.011, m.n, side(s))
    g.box(m.trim, [s * 1.37, 0.832, 0.44], [0.68, 0.061, 0.16], 0.009)
    g.box(iron, [s * 1.458, 0.723, 0.975], [0.486, 0.156, 0.201], 0.013)
    for (const k of sides) {
      const v: V = [s * 1.458 + 0.116 * k, 0.711, 0.989]
      g.band(black, v, 0.031, 0.117, 0.074, 0, 0.011, m.n, nose)
      g.band(s === k ? ready : amber, v, 0.096, 0.127, 0.055, 0, 0.006, m.n, nose)
    }
    if (!fine) continue
    for (let j = 0; j < 7; j++) {
      const u = 1.119 + j * 0.076
      g.beam(black, [s * u, 0.865, 0.376], [s * (u + 0.057), 0.865, 0.507], 0.008, 0.043)
    }
    for (const k of sides) {
      socketHead(g, add(a, [0.0895 * s, 0, k * 0.174]), [s, 0, 0], 0.018)
      const u: V = [s * 1.418, 0.731, 0.954]
      g.pipe(zinc, add(u, [k * 0.208, -0.101, 0.113]), add(u, [k * 0.208, 0.109, 0.104]), 0.013, 8)
    }
    socketHead(g, add(b, [s * 0.13, 0, 0]), [s, 0, 0], 0.024)
    // Orange road markings step down to the new blade's steel edge.
    const edge = (t: number): V => [s * (0.019 + 1.765 * t), 0.609, 0.0 + 1.506 - 0.248 * t]
    const p = edge(0.056),
      q = edge(0.783)
    g.beam(zinc, p, q, 0.044, 0.071, 0.009)
    for (let k = 0; k < 12; k++) {
      const j = 0.073 + k * 0.056
      g.beam(
        k % 2 ? m.trim : iron,
        add(edge(j), [0, 0.004, 0.027]),
        add(edge(j + 0.041), [0, 0.004, 0.027]),
        0.034,
        0.039,
        0.002,
      )
    }
    const p0: V = [s * 0.863, 1.446, 0.944]
    const p1: V = [0.699 * s, 1.818, 1.687]
    hose(m, p0, [s * 1.223, 1.434, 1.196], [s * 0.862, 1.371, 1.435], p1, 0.026)
    g.pipe(iron, [s * 0.868, 1.446, 0.801], p0, 0.048, 12)
    const step: V = [s * 0.521, 0.888, 0.901]
    g.box(m.trim, step, [0.182, 0.091, 0.326], 0.011)
    g.pipe(black, [s * 0.522, 0.79, 0.861], [s * 0.525, 0.948, 0.901], 0.067, 16)
    socketHead(g, [s * 0.525, 0.948, 0.901], Y, 0.027)
  }
}
