import { X, Y, Z, add, mul, unit, sub, cross, type V, type Axes } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { front, sides, vertical } from '../form.ts'
import { cast, basalt } from '../mineral.ts'
import {
  bone,
  gauge,
  gun,
  ink,
  iron,
  oxide,
  screw,
  stencil,
  tin,
  union,
} from '../household/hardware.ts'
import { weep } from '../wear.ts'
import { cup, dishes, tinware } from './galley.ts'
import { block, blue, flap, flange, pilot, rub, wick, zinc, type Bench } from './trim.ts'

const frost = metal.grit(0x73797c)
const casing = metal.enamel(0x556878)
const liner = metal.ceramic(0x9ca29f)
const smoked = metal.glass(0x26384a)

/** Three deep cold-store windows on a faceted pod. The outside leaves
 * can be dogged shut separately. The middle leaf is open and stacked. */
function pantry(b: Bench) {
  const { g, fine, n } = b
  const c: V = [-0.892, 0, -0.127]
  g.loft(
    basalt,
    [
      [0.049, 0.509, 0.44, 0.197],
      [0.168, 0.65, 0.587, 0.24],
      [0.47, 0.818, 0.707, 0.371],
      [0.591, 0.782, 0.692, 0.378],
    ],
    c,
    vertical,
  )
  g.loft(
    casing,
    [
      [0.493, 0.699, 0.719, 0.309],
      [0.596, 0.811, 0.765, 0.356],
      [0.994, 0.762, 0.733, 0.333],
      [1.073, 0.725, 0.671, 0.301],
    ],
    c,
    vertical,
  )
  g.loft(
    ink,
    [
      [0.965, 0.751, 0.745, 0.353],
      [1.054, 0.789, 0.761, 0.344],
      [1.143, 0.742, 0.711, 0.304],
    ],
    c,
    vertical,
  )
  g.loft(
    frost,
    [
      [2.512, 0.741, 0.709, 0.299],
      [2.712, 0.809, 0.763, 0.337],
      [2.946, 0.643, 0.601, 0.238],
      [3.002, 0.527, 0.534, 0.238],
    ],
    c,
    vertical,
  )
  g.loft(
    blue,
    [
      [2.928, 0.583, 0.557, 0.207],
      [3.014, 0.552, 0.519, 0.202],
      [3.032, 0.492, 0.457, 0.165],
    ],
    c,
    vertical,
  )
  // Pane edges are actual returns with the insulation layer exposed.
  const line: V[] = [
    [-0.731, 0, -0.631],
    [-0.731, 0, 0.408],
    [-0.352, 0, 0.739],
    [0.356, 0, 0.739],
    [0.742, 0, 0.403],
    [0.742, 0, -0.631],
  ]
  for (let j = 0; j < line.length - 1; j++) {
    const a = add(c, line[j]),
      z = add(c, line[j + 1]),
      u = unit(sub(z, a))
    const normal = cross(u, Y),
      ax: Axes = [u, Y, normal]
    const w = Math.hypot(...sub(z, a))
    const at = (t: number, y: number, d: number) =>
      add(add(a, mul(u, w * t)), add([0, y, 0], mul(normal, d)))
    g.box(ink, at(0, 1.842, 0), [0.091, 1.672, 0.111], 0.012, ax)
    if (j !== 2) {
      g.box(smoked, at(0.5, 1.844, -0.014), [w - 0.019, 1.518, 0.041], 0.009, ax)
      for (const y of [1.191, 2.157, 2.414]) {
        g.box(j === 0 ? casing : blue, at(0.5, y, 0.029), [w - 0.012, 0.079, 0.103], 0.011, ax)
        for (const t of [0.134, 0.856]) screw(b, at(t, y, 0.0805), normal, 0.012)
      }
      for (let i = 0; i < 3; i++) {
        const t = 0.23 + i * 0.255
        g.box(gun, at(t, 1.619, 0.029), [0.034, 0.96, 0.067], 0.005, ax)
      }
      if (j === 0)
        for (const t of [0.14, 0.85]) g.box(iron, at(t, 2.289, 0.031), [0.046, 0.225, 0.08], 0.009, ax)
    }
    if (j === 2) {
      for (let k = 0; k < 5; k++) {
        const y = 2.247 + k * 0.073
        g.box(iron, at(0.5, y, 0.027), [w - 0.009, 0.061, 0.128], 0.007, ax)
        g.box(casing, at(0.5, y, 0.091), [w - 0.042, 0.048, 0.033], 0.006, ax)
      }
      g.box(gun, at(0.5, 2.239, 0.081), [w, 0.086, 0.126], 0.008, ax)
      g.box(pilot, at(0.5, 2.193, 0.125), [w * 0.714, 0.018, 0.022], 0.005, ax)
    }
    if (fine && j === 4) weep(g, at(0.137, 2.157, 0.0805), [0, -0.027, 0], normal, 0.019)
  }
  g.box(ink, add(c, [0, 1.731, -0.373]), [1.422, 1.779, 0.616], 0.057)
  for (let j = 0; j < 3; j++) {
    const y = 1.14 + 0.362 * j
    g.box(zinc, add(c, [0, y, 0.257]), [1.151, 0.041, 0.773], 0.007)
    g.pipe(iron, add(c, [-0.373, y + 0.111, 0.681]), add(c, [0.373, y + 0.111, 0.681]), 0.012, n)
    for (const s of sides)
      g.box(ink, add(c, [s * 0.278, y + 0.065, 0.639]), [0.032, 0.137, 0.121], 0.003)
    if (j === 1) {
      dishes(b, add(c, [-0.116, y + 0.0205, 0.431]), 0.157, 5, liner)
      cup(b, add(c, [0.185, y + 0.0205, 0.391]), blue, 1)
    } else
      for (let i = -1; i <= 1; i++) {
        const q = add(c, [0.196 * i, y + 0.0205, 0.418 + 0.064 * Math.sin(i + j)])
        tinware(b, q, 0.077, 0.24 + 0.036 * i, ['4', '9', '2'][i + 1], j === 2 ? blue : liner)
      }
  }
  // Snow arrestor caps on the insulated air return.
  for (const s of sides) {
    const p = add(c, [s * 0.248, 3.033, -0.165])
    g.band(ink, p, -0.024, 0.096, 0.192, 0, 0.012, n, vertical)
    for (let j = 0; j < 3; j++)
      g.band(gun, p, 0.016 + j * 0.039, 0.037 + j * 0.039, 0.21, 0.17, 0.003, n, vertical)
    g.band(zinc, p, 0.111, 0.157, 0.227, 0, 0.014, n, vertical)
  }
  for (let j = -2; j <= 2; j++) {
    const x = c[0] + j * 0.143
    g.beam(blue, [x, 2.732, 0.624], [x, 2.923, 0.476], 0.043, 0.092, 0.005)
    if (fine) screw(b, [x, 2.897, 0.477], Z, 0.011)
  }
  for (const a of [-0.958, -0.322, 0.314, 0.925]) {
    const at = (h: number, r: number): V => add(c, [Math.sin(a) * r, h, Math.cos(a) * r])
    g.beam(ink, at(0.497, 0.752), at(0.927, 0.769), 0.129, 0.146, 0.017)
    g.beam(iron, at(0.557, 0.783), at(0.885, 0.794), 0.083, 0.089, 0.009)
  }
}

/** An open two-leaf warm-air hatch. Parallel links keep the outer leaf
 * nearly horizontal, testing both the hinge seat and the stay clearance. */
function awning(b: Bench) {
  const { g, m, n, fine, tube } = b
  const c: V = [0.69, 1.651, 0]
  block(b, m.frame, 0.696, 1.287, -0.934, -0.651, 1.846, 2.19, 0.178, 0.027)
  flange(b, c, blue, [
    [-0.723, 0.944, 0.823, 0.143],
    [-0.486, 0.977, 0.839, 0.169],
    [-0.167, 0.907, 0.797, 0.127],
    [-0.141, 0.874, 0.774, 0.121, zinc],
    [-0.141, 0.803, 0.721, 0.088, liner],
    [-0.179, 0.778, 0.694, 0.074],
    [-0.781, 0.744, 0.653, 0.083, ink],
  ])
  g.box(ink, [0.636, 2.467, -0.475], [1.906, 0.184, 0.72], 0.071)
  g.pipe(gun, [-0.206, 2.451, -0.066], [1.715, 2.451, -0.066], 0.073, n)
  web(b, blue, 0.763, 1.711, 0.097, [
    [2.439, -0.131],
    [2.716, 0.374],
    [2.522, 1.013],
  ])
  web(b, ink, 0.764, 1.652, 0.048, [
    [2.417, -0.112],
    [2.646, 0.372],
    [2.476, 1.004],
  ])
  for (const s of sides) {
    const x = 0.763 + s * 0.761
    web(b, iron, x, 0.073, 0.044, [
      [2.472, -0.169],
      [2.777, 0.337],
      [2.579, 0.991],
    ])
    const pivot: V = [x, 2.694, 0.353]
    g.band(gun, pivot, -0.092, 0.094, 0.125, 0, 0.016, n, [X, Y, Z])
    g.band(tin, pivot, -0.111, 0.112, 0.078, 0, 0.004, n, [X, Y, Z])
    screw(b, add(pivot, [s * 0.112, 0, 0]), mul(X, s), 0.038)
    const a: V = [x, 1.917, -0.178],
      z: V = [x, 2.502, 0.837]
    g.pipe(iron, a, z, 0.024, n)
    g.pipe(blue, add(a, mul(sub(z, a), 0.017)), add(a, mul(sub(z, a), 0.576)), 0.047, n)
    union(b, add(a, mul(sub(z, a), 0.564)), unit(sub(z, a)), 0.031)
    g.box(gun, a, [0.163, 0.156, 0.126], 0.016)
    g.box(ink, z, [0.123, 0.14, 0.127], 0.012)
    for (const p of [a, z]) screw(b, add(p, [0, 0, p === a ? 0.063 : 0.0635]), Z, 0.016)
  }
  g.box(m.frame, [0.754, 2.507, 1.012], [1.746, 0.133, 0.119], 0.016)
  g.box(ink, [0.753, 2.472, 1.069], [1.404, 0.059, 0.027], 0.004)
  g.box(wick, [0.753, 2.469, 1.082], [1.224, 0.019, 0.009], 0.002)
  for (let i = -2; i <= 2; i++)
    web(b, gun, 0.748 + i * 0.285, 0.026, 0.024, [
      [2.561, 1.071],
      [2.464, 1.053],
      [2.446, 0.938],
    ])
  for (const x of [0.174, 0.543, 0.931, 1.353]) {
    g.beam(gun, [x, 2.752, 0.408], [x, 2.573, 1.006], 0.061, 0.063, 0.006)
    g.beam(iron, [x, 2.782, 0.39], [x, 2.5, -0.125], 0.056, 0.055, 0.004)
  }
  tube(
    ink,
    [
      [0.851, 2.431, -0.789],
      [0.872, 2.766, -0.043],
      [0.662, 2.798, 0.24],
      [0.487, 2.632, 0.611],
    ],
    0.032,
    0.095,
  )
  if (fine) rub(b, [0.626, 2.527, 1.0715], 0.52, 51)
}

export function winter(b: Bench) {
  const { g, n, fine, tube } = b
  // A spine with its service conduits strapped to the cold face.
  block(b, ink, 0, 1.337, -1.09, -0.865, 0.41, 2.347, 0.097)
  for (const y of [0.576, 1.929]) {
    g.box(casing, [-0.144, y, -0.924], [3.22, 0.297, 0.179], 0.03)
    for (const x of [-1.473, 0.988, 1.31]) {
      g.box(zinc, [x, y, -1.027], [0.201, 0.416, 0.103], 0.012)
      for (const s of sides) screw(b, [x, y + s * 0.164, -1.0785], [0, 0, -1], 0.013)
    }
  }
  for (const x of [-1.628, -0.34, 0.406]) {
    g.pipe(gun, [x, 0.271, -0.992], [x, 2.336, -0.992], 0.047, n)
    for (const y of [0.842, 1.744]) union(b, [x, y, -0.992], Y, 0.045)
  }
  cast(g, basalt, [0.353, 0.272, -0.262], front, 2.496, 0.544, 0.511, fine, {
    lot: 398,
    ties: [4, 1],
    batter: [-0.079, 0.157],
  })
  pantry(b)
  awning(b)
  g.loft(
    blue,
    [
      [0.084, 0.598, 0.371, 0.123],
      [0.342, 0.676, 0.469, 0.181],
      [0.721, 0.864, 0.789, 0.192],
      [0.871, 0.873, 0.796, 0.18],
    ],
    [0.684, 0, -0.074],
    vertical,
  )
  g.loft(
    gun,
    [
      [0.674, 0.753, 0.618, 0.123],
      [0.817, 0.864, 0.771, 0.141],
      [0.921, 0.843, 0.788, 0.124],
      [0.934, 0.812, 0.757, 0.114],
    ],
    [0.732, 0, 0.095],
    vertical,
  )
  g.box(ink, [0.677, 0.807, 0.839], [1.411, 0.111, 0.073], 0.013)
  for (let i = 0; i < 12; i++)
    g.box(zinc, [0.371 + i * 0.066, 0.808, 0.876], [0.043, 0.084, 0.019], 0.005)
  // A small warming grille and a row of heat cans in a recessed well.
  const p: V = [0.321, 0.934, 0.307]
  g.box(blue, add(p, [0, 0.023, 0]), [0.346, 0.068, 0.579], 0.014)
  for (let i = -3; i <= 3; i++) g.box(iron, add(p, [0, 0.057, 0.061 * i]), [0.297, 0.021, 0.038], 0.004)
  dishes(b, [0.338, 1.0015, 0.24], 0.127, 3)
  cup(b, [0.276, 1.0015, 0.433], liner, -1)
  // Offset drawer in the lower insulated skirt. A broad return carries
  // a frost-scarred over-centre handle below the electronics.
  g.box(ink, [0.658, 0.461, 0.547], [1.218, 0.348, 0.369], 0.072)
  block(b, blue, 0.653, 0.448, 0.696, 0.763, 1.149, 0.292, 0.076, 0.015)
  flap(b, gun, [0.431, 0.476, 0.76], 0.42, 0.123, 0.031, 0.024)
  tube(
    zinc,
    [
      [0.293, 0.471, 0.789],
      [0.293, 0.471, 0.884],
      [0.562, 0.471, 0.884],
      [0.562, 0.471, 0.789],
    ],
    0.021,
    0.043,
  )
  for (const s of sides) screw(b, [0.432 + s * 0.18, 0.476, 0.791], Z, 0.012)
  stencil(b, 'THAW', [0.936, 0.429, 0.763], front, 0.06, liner)
  if (fine) weep(g, [1.067, 0.533, 0.763], [0.004, -0.116, 0], Z, 0.013, 194)
  const back: V = [0.82, 1.523, -0.657]
  flap(b, gun, back, 1.416, 1.109, 0.124, 0.119)
  flap(b, ink, add(back, [0, 0.216, 0.117]), 1.251, 0.426, 0.044, 0.046)
  for (let j = 0; j < 12; j++)
    g.box(blue, [0.38 + j * 0.074, 1.72, -0.493], [0.056, 0.292, 0.084], 0.008)
  gauge(b, [1.288, 1.759, -0.492], 0.132, 0.35)
  g.box(iron, [0.679, 1.51, -0.377], [1.119, 0.089, 0.403], 0.015)
  g.box(wick, [0.714, 1.471, -0.191], [0.917, 0.02, 0.02], 0.004)
  for (let j = 0; j < 3; j++) {
    const q: V = [0.437 + 0.315 * j, 1.033, -0.282]
    g.band(ink, q, -0.103, 0.017, 0.123, 0, 0.008, n, vertical)
    tinware(b, add(q, [0, 0.017, 0]), 0.097, 0.317, ['TEA', 'RYE', 'OAT'][j], j === 0 ? casing : liner)
    g.band(blue, q, 0.315, 0.362, 0.109, 0, 0.011, n, vertical)
    if (fine) g.band(oxide, q, 0.344, 0.351, 0.112, 0.101, 0.002, n, vertical)
  }
  stencil(b, '16', [0.178, 0.808, 0.8755], front, 0.053, bone)
  tube(
    blue,
    [
      [1.332, 1.989, -0.584],
      [1.629, 1.912, -0.417],
      [1.81, 1.587, -0.309],
      [1.81, 0.92, -0.32],
      [1.31, 0.668, -0.516],
    ],
    0.084,
    0.192,
  )
  for (const y of [1.181, 1.381]) {
    g.band(iron, [1.81, y, -0.315], -0.041, 0.043, 0.101, 0.077, 0.007, n, vertical)
    g.box(ink, [1.629, y, -0.336], [0.33, 0.087, 0.111], 0.012)
  }
}
