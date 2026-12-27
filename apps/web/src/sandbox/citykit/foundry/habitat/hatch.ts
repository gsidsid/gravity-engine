import { Y, Z, add, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { bezier, front, shade, sides, strand, tau, vertical } from '../form.ts'
import {
  gauge,
  gun,
  iron,
  ink,
  oil,
  stencil,
  tin,
  oxide,
  bone,
  legend,
  screw,
  union,
  copper,
} from '../household/hardware.ts'
import { cast, basalt } from '../mineral.ts'
import { scuff, weep } from '../wear.ts'
import { block, flap, flange, pilot, rub, blue, wick, zinc, type Bench } from './trim.ts'
import { sockets } from './threshold.ts'

const alloy = metal.enamel(0x8f9996)
const insulator = metal.elastic(0x252f36)
const rubber = metal.elastic(0x313334)

/** Equalising valve with a pinned gate and a hinged insulated lever.
 * Relief pipe vents toward the rebate, away from the handle. */
function valve(b: Bench) {
  const { g, fine, n, tube } = b
  const c: V = [-0.282, 1.193, -0.081]
  g.turn(
    gun,
    c,
    [
      [-0.051, 0],
      [-0.051, 0.191],
      [-0.013, 0.209],
      [0.013, 0.209],
      [0.019, 0.192],
      [0.019, 0],
    ],
    n * 2,
    front,
  )
  g.turn(
    ink,
    c,
    [
      [0.014, 0.18],
      [0.035, 0.18],
      [0.039, 0.162],
      [0.039, 0.083],
      [0.054, 0.081],
      [0.054, 0],
    ],
    n * 2,
    front,
  )
  g.band(oil, c, 0.032, 0.072, 0.112, 0.054, 0.005, n + 2, front)
  g.band(tin, c, 0.069, 0.077, 0.11, 0.086, 0.002, n + 2, front)
  const mark = (r: number, t: number, z: number): V => add(c, [r * Math.cos(t), r * Math.sin(t), z])
  for (let i = 0; i < 8; i++) screw(b, mark(0.189, (i * tau) / 8, 0.019), Z, 0.009)
  if (fine)
    for (let i = 0; i < 29; i++) {
      const t = 1.59 + 0.103 * i
      g.beam(
        i < 3 || i > 25 ? oxide : bone,
        mark(i % 4 ? 0.132 : 0.118, t, 0.039),
        mark(0.149, t, 0.039),
        0.0018,
        0.0042,
      )
    }
  g.band(iron, c, 0.041, 0.139, 0.059, 0, 0.007, n, front)
  g.beam(oxide, add(c, [-0.013, -0.025, 0.129]), add(c, [0.343, 0.149, 0.129]), 0.082, 0.056, 0.01)
  tube(
    gun,
    [
      add(c, [0.013, -0.023, 0.13]),
      add(c, [0.095, 0.007, 0.2]),
      add(c, [0.359, 0.146, 0.199]),
      add(c, [0.36, 0.155, 0.129]),
      add(c, [0.329, 0.135, 0.129]),
    ],
    0.019,
    0.026,
  )
  g.pipe(insulator, add(c, [0.103, 0.011, 0.2]), add(c, [0.307, 0.119, 0.199]), 0.027, n)
  g.band(iron, c, 0.13, 0.171, 0.061, 0, 0.005, n, front)
  screw(b, add(c, [0, 0, 0.171]), Z, 0.022)
  g.beam(oxide, add(c, [-0.113, 0.073, 0.05]), add(c, [0, 0, 0.083]), 0.015, 0.028, 0.002)
  tube(
    iron,
    [
      [0.041, 1.066, -0.114],
      [0.037, 1.021, -0.042],
      [-0.113, 0.965, -0.036],
      [-0.132, 0.836, -0.041],
      [-0.132, 0.831, -0.132],
    ],
    0.013,
    0.033,
  )
  union(b, [-0.13, 0.901, -0.041], Y, 0.013)
}

function plug(b: Bench) {
  const { g, n, tube, m } = b
  const c: V = [0, 1.385, 0]
  // Thick cast steel tunnel. Two lips project ahead of the heated seal.
  block(b, oil, 0, c[1], -0.89, -0.518, 1.869, 2.618, 0.428, 0.033)
  flange(b, c, m.frame, [
    [-0.828, 0.921, 1.294, 0.412],
    [-0.609, 1.048, 1.37, 0.542],
    [-0.304, 1.057, 1.366, 0.57],
    [-0.051, 0.934, 1.362, 0.462],
    [-0.032, 0.909, 1.346, 0.435, gun],
    [-0.032, 0.841, 1.301, 0.389, alloy],
    [-0.213, 0.693, 1.217, 0.23, ink],
    [-0.578, 0.691, 1.206, 0.215, gun],
  ])
  flange(b, c, zinc, [
    [-0.195, 0.732, 1.231, 0.243],
    [-0.136, 0.729, 1.227, 0.229],
    [-0.127, 0.704, 1.216, 0.211],
    [-0.127, 0.675, 1.198, 0.195, alloy],
    [-0.145, 0.655, 1.186, 0.182],
    [-0.424, 0.617, 1.161, 0.146, oil],
  ])
  // Twin concentric gaskets, heat trace and latch edge.
  flange(b, c, oil, [
    [-0.254, 0.698, 1.181, 0.184],
    [-0.073, 0.68, 1.208, 0.187],
    [-0.057, 0.671, 1.195, 0.183],
    [-0.057, 0.643, 1.168, 0.169],
    [-0.071, 0.632, 1.156, 0.157, tin],
    [-0.064, 0.623, 1.147, 0.155, copper],
    [-0.062, 0.611, 1.137, 0.155, copper],
    [-0.081, 0.603, 1.128, 0.152, oil],
    [-0.228, 0.601, 1.125, 0.153],
  ])
  block(b, blue, 0, c[1], -0.531, -0.142, 1.235, 2.287, 0.16, 0.019)
  block(b, alloy, 0, c[1], -0.151, -0.118, 1.151, 2.196, 0.139, 0.006)
  // Insulation pillows are independently replaceable, divided at latch height.
  for (const s of sides) {
    const center: V = [s * 0.276, 0.731, -0.109]
    g.loft(
      s < 0 ? metal.enamel(0x566675) : metal.enamel(0x62707a),
      [
        [-0.017, 0.255, 0.343, 0.091],
        [0.018, 0.251, 0.336, 0.091],
        [0.046, 0.217, 0.302, 0.073],
        [0.052, 0.195, 0.287, 0.063],
      ],
      center,
      front,
    )
    const p = add(center, [0, -0.041, 0.052])
    for (let j = 0; j < 4; j++)
      g.box(insulator, add(p, [0, -0.157 + 0.049 * j, 0]), [0.271, 0.018, 0.011], 0.002)
    rub(b, add(p, [0, 0.136, 0]), 0.274, s + 23)
    for (const i of sides) screw(b, add(p, [i * 0.143, 0.192, 0]), Z, 0.012)
  }
  // Tall ribbed inner skin steps up into the dog drive.
  const face: V = [0.257, 1.811, -0.117]
  block(b, blue, 0.245, 1.825, -0.137, -0.082, 0.537, 1.021, 0.162, 0.012)
  for (let j = 0; j < 6; j++) {
    const x = 0.123 + j * 0.062
    g.loft(
      m.frame,
      [
        [1.494, 0.018, 0.013, 0.004],
        [1.523, 0.022, 0.024, 0.005],
        [2.216 - 0.051 * Math.abs(j - 2.5), 0.022, 0.024, 0.005],
        [2.249 - 0.051 * Math.abs(j - 2.5), 0.018, 0.012, 0.004],
      ],
      [x, 0, -0.079],
      vertical,
    )
  }
  flap(b, gun, add(face, [0.014, 0.027, 0.058]), 0.366, 0.418, 0.054, 0.03)
  gauge(b, add(face, [0.014, 0.054, 0.11]), 0.141, -0.814, false)
  legend(b, 'VENT', add(face, [0.014, -0.133, 0.112]), 0.036)
  // Reinforced observation deadlight. A tiny eye at human viewing height.
  const eye: V = [-0.256, 1.766, -0.12]
  g.turn(
    ink,
    eye,
    [
      [-0.02, 0],
      [-0.02, 0.234],
      [0.024, 0.242],
      [0.057, 0.218],
      [0.057, 0],
    ],
    n * 2,
    front,
  )
  g.turn(
    iron,
    eye,
    [
      [0.041, 0.213],
      [0.071, 0.216],
      [0.086, 0.197],
      [0.086, 0.157],
      [0.075, 0.142],
      [0.053, 0.131],
    ],
    n * 2,
    front,
  )
  g.band(m.glass, eye, 0.051, 0.07, 0.156, 0, 0.005, n * 2, front)
  for (let j = -2; j <= 2; j++) {
    const y = j * 0.053,
      d = Math.sqrt(0.155 ** 2 - y * y)
    g.pipe(blue, add(eye, [-d, y, 0.083]), add(eye, [d, y, 0.083]), 0.008, n)
  }
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) * tau) / 8
    screw(b, add(eye, [0.181 * Math.cos(a), 0.181 * Math.sin(a), 0.086]), Z, 0.009)
  }
  g.pipe(gun, [-0.5, 2.063, -0.052], [-0.123, 2.063, -0.052], 0.014, n)
  for (const x of [-0.486, -0.146]) g.box(blue, [x, 2.06, -0.091], [0.055, 0.085, 0.104], 0.006)
  stencil(b, 'B14', [-0.214, 2.232, -0.118], front, 0.123, blue)
  tube(
    copper,
    [
      [0.391, 1.447, -0.099],
      [0.415, 1.41, -0.036],
      [0.417, 1.222, -0.036],
      [0.308, 1.191, -0.036],
      [0.311, 1.189, -0.124],
    ],
    0.019,
    0.041,
  )
  union(b, [0.417, 1.323, -0.036], Y, 0.019)
  valve(b)
}

/** The pressure pad rises ahead of the gasket. Each outboard housing
 * carries a pair of eccentric dogs on a common vertical release shaft. */
function jamb(b: Bench, s: number) {
  const { g, n, fine, m, tube } = b
  const x = s * 1.147,
    r = s < 0 ? 0.242 : 0.186
  const steel = s < 0 ? blue : m.frame
  block(b, ink, x, 0.917, -0.731, r - 0.071, 0.822, 1.716, 0.224, 0.028)
  const q: V = [x, 0, r]
  g.loft(
    steel,
    [
      [0.124, 0.388, 0.418, 0.142, 0, 0.42],
      [0.297, 0.429, 0.482, 0.121, 0, 0.462],
      [1.311, 0.429, 0.462, 0.135, 0, 0.445],
      [1.766, 0.316, 0.43, 0.102, -0.056 * s, 0.446],
      [2.053, 0.19, 0.254, 0.091, -0.165 * s, 0.462],
    ],
    q,
    vertical,
  )
  flange(b, [x, 0.899, r], alloy, [
    [-0.069, 0.396, 0.71, 0.192],
    [-0.004, 0.392, 0.701, 0.169],
    [0.009, 0.361, 0.685, 0.157],
    [0.014, 0.31, 0.639, 0.146],
    [-0.051, 0.301, 0.618, 0.141, gun],
  ])
  block(b, shade(alloy, s < 0 ? 0.85 : 1), x, 0.898, r - 0.09, r + 0.005, 0.67, 1.292, 0.131, 0.014)
  for (let i = 0; i < 3; i++)
    g.box(gun, [x, 0.531 + i * 0.055, r + 0.012], [0.379, 0.023, 0.019], 0.004)
  if (s < 0) {
    const eye: V = [x, 0.952, r + 0.005]
    flap(b, gun, eye, 0.424, 0.247, 0.068, 0.043)
    flap(b, insulator, add(eye, [0, 0.016, 0.062]), 0.373, 0.109, 0.024, 0.024)
    g.box(m.glass, add(eye, [0, 0.016, 0.086]), [0.323, 0.082, 0.008], 0.004)
    stencil(b, 'WARM', add(eye, [0, 0.016, 0.09]), front, 0.052, wick)
    for (const i of sides) screw(b, add(eye, [i * 0.178, -0.081, 0.068]), Z, 0.011)
  }
  // Sliding cross bearings link the vertical shaft to each locking dog.
  const x1 = s * 0.812
  g.band(gun, [x1, 0, 0.076], 0.306, 2.538, 0.038, 0, 0.008, n, vertical)
  for (const y of [0.547, 1.451, 2.11]) {
    const p: V = [x1, y, 0.076]
    block(b, blue, x1, y, -0.206, 0.111, 0.23, 0.264, 0.044)
    g.band(tin, p, -0.084, 0.085, 0.066, 0.034, 0.005, n, vertical)
    g.pipe(gun, add(p, [-0.049 * s, 0, 0.003]), add(p, [-0.235 * s, 0, -0.114]), 0.04, n)
    g.band(m.frame, add(p, [-0.198 * s, 0, -0.076]), -0.107, 0.119, 0.089, 0.025, 0.006, n, front)
    g.band(iron, add(p, [-0.198 * s, 0, -0.076]), -0.056, 0.141, 0.052, 0, 0.004, n, front)
    screw(b, add(p, [-0.198 * s, 0, 0.065]), Z, 0.027, oxide)
    for (const t of sides) screw(b, add(p, [0.066 * s, 0.094 * t, 0.035]), Z, 0.011)
  }
  for (const y of [0.345, 2.486]) {
    const p: V = [x1, y, 0.076]
    block(b, ink, x1, y, -0.316, 0.073, 0.195, 0.196, 0.079)
    g.band(tin, p, -0.077, 0.077, 0.081, 0.034, 0.009, n, vertical)
    g.band(blue, p, -0.036, 0.038, 0.089, 0.074, 0.005, n, vertical)
  }
  tube(
    m.frame,
    [
      [x, 0.68, -0.533],
      [x + 0.379 * s, 0.68, -0.532],
      [x + 0.435 * s, 1.672, -0.533],
      [x + 0.172 * s, 2.275, -0.521],
      [s * 0.55, 2.751, -0.474],
      [s * 0.315, 2.75, -0.481],
    ],
    0.073,
    0.123,
  )
  const xp = x + 0.42 * s
  for (const y of [0.796, 1.436]) {
    const p: V = [xp, y, -0.533]
    g.band(iron, p, -0.052, 0.052, 0.092, 0.06, 0.004, n, vertical)
    g.box(m.frame, [xp - 0.044 * s, y, -0.364], [0.17, 0.13, 0.36], 0.023)
    screw(b, [xp - 0.041 * s, y, -0.184], Z, 0.019)
  }
  // Small heat recovery loop is insulated along the outer run.
  const xp1 = x + 0.255 * s
  const wire = bezier(
    [xp1, 1.421, r - 0.088],
    [xp1 + 0.13 * s, 1.994, 0.194],
    [s * 1.257, 2.319, 0.245],
    [x1, 2.483, 0.064],
    fine ? 24 : 8,
  )
  strand(g, oil, wire, 0.031, n)
  if (fine) {
    scuff(g, [x - 0.14, 0.393, r + 0.005], [x + 0.18, 0.384, r + 0.005], Z, 0.012, 313)
    weep(g, [x + 0.206, 0.999, r + 0.005], [0, -0.25, 0], Z, 0.019, 440)
  }
}

export function pressure(b: Bench) {
  const { g, fine, m, n } = b
  g.loft(
    insulator,
    [
      [0, 1.169, 0.357, 0.25],
      [0.043, 1.205, 0.376, 0.244],
      [0.193, 1.144, 0.345, 0.209],
    ],
    [0, 0, -0.384],
    vertical,
  )
  g.loft(
    iron,
    [
      [-0.083, 0.768, 0.021, 0.013, 0, 0.174],
      [0.211, 0.774, 0.052, 0.032, 0, 0.15],
      [0.822, 0.629, 0.043, 0.026, 0, 0.054],
      [0.866, 0.591, 0.031, 0.019, 0, 0.037],
    ],
    [0, 0, 0],
    front,
  )
  g.loft(
    gun,
    [
      [0.014, 0.966, 0.381, 0.131],
      [0.166, 0.893, 0.373, 0.126],
    ],
    [0, 0, 0.11],
    vertical,
  )
  for (let j = 0; j < 9; j++) {
    const z = 0.044 + j * 0.069
    const y = 0.21 + 0.024 * Math.min(z, 0.21) - Math.max(0, z - 0.211) * 0.17
    g.box(rubber, [0, y, z], [1.154, 0.052, 0.047], 0.007)
    if (fine) for (const s of sides) g.box(tin, [s * 0.51, y + 0.019, z], [0.081, 0.019, 0.028], 0.005)
  }
  for (const s of sides) {
    cast(g, basalt, [s * 1.31, 0.113, 0.198], front, 0.743, 0.212, 0.918, fine, {
      lot: 185 + s,
      batter: [0.019, 0.026],
      ties: [2, 1],
    })
    g.box(blue, [s * 0.682, 0.19, 0.378], [0.116, 0.087, 0.611], 0.017)
    g.box(wick, [s * 0.682, 0.21, 0.378], [0.038, 0.062, 0.522], 0.008)
    for (let j = 0; j < 4; j++)
      g.box(ink, [s * 0.682, 0.236, 0.135 + 0.154 * j], [0.097, 0.027, 0.031], 0.003)
  }
  plug(b)
  for (const s of sides) jamb(b, s)
  sockets(b, 0.259, 0.203)
  // Exhaust chest with an offset riser and a sealed front access lid.
  block(b, m.frame, -0.21, 2.773, -0.866, -0.194, 1.361, 0.482, 0.149, 0.023)
  block(b, alloy, -0.202, 2.774, -0.208, -0.101, 1.248, 0.392, 0.115, 0.026)
  for (const s of sides) {
    g.box(gun, [-0.198 + s * 0.403, 2.764, -0.101], [0.225, 0.218, 0.067], 0.024)
    for (let j = -2; j <= 2; j++)
      g.box(ink, [-0.198 + s * 0.403, 2.765 + j * 0.035, -0.064], [0.164, 0.018, 0.047], 0.003)
  }
  flap(b, ink, [-0.198, 2.782, -0.102], 0.502, 0.202, 0.034, 0.03)
  g.box(pilot, [-0.203, 2.75, -0.068], [0.312, 0.019, 0.006], 0.002)
  legend(b, '4 KPA', [-0.192, 2.822, -0.068], 0.036)
  const p: V = [-0.414, 3.012, -0.493]
  g.turn(
    m.frame,
    p,
    [
      [-0.046, 0],
      [-0.046, 0.248],
      [0.023, 0.248],
      [0.071, 0.181],
      [0.232, 0.181],
      [0.272, 0.237],
      [0.29, 0.237],
      [0.29, 0],
    ],
    n + 2,
    vertical,
  )
  g.band(tin, p, 0.044, 0.106, 0.197, 0.175, 0.005, n + 2, vertical)
  for (let j = 0; j < 3; j++)
    g.band(ink, p, 0.127 + j * 0.036, 0.144 + j * 0.036, 0.217, 0.17, 0.002, n + 2, vertical)
  g.band(blue, p, 0.274, 0.346, 0.267, 0, 0.019, n + 2, vertical)
  for (const s of sides) {
    const top: V = [-0.408 + s * 0.272, 2.941, -0.158]
    g.pipe(tin, top, add(top, [-s * 0.103, 0.314, -0.195]), 0.021, n)
  }
}
