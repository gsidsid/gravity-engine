import { Y, Z, add, sub, along, type V, type Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { bezier, front, shade, sides, skin, strand, vertical } from '../form.ts'
import {
  bone,
  bronze,
  gun,
  hash,
  hide,
  ink,
  iron,
  oil,
  oxide,
  screw,
  stencil,
  tin,
  union,
} from '../household/hardware.ts'
import { scuff, weep } from '../wear.ts'
import { ash, block, blue, flap, pine, rub, wick, zinc, type Bench } from './trim.ts'

/** Draped shop cloth. Draw the upper fold into the keeper, and let the
 * cloth expand again at a ragged, double-sewn bottom hem. */
export function wipe(b: Bench, p: V, width: number, h: number, m: Coating, phase = 0) {
  const { g, fine } = b
  const n = fine ? 45 : 17,
    L = fine ? 35 : 13
  const field = (u: number, v: number, t = 0): V => {
    const x = (u - 0.5) * width * (0.46 + 0.54 * Math.sqrt(v))
    const wave = Math.sin(14 * u + 2 * v + phase) + 0.41 * Math.sin(37 * u - 3 * v)
    const y = h * v * (1 - 0.087 * Math.sin(5 * u + phase) + 0.019 * wave)
    return add(p, [x - 0.11 * v * width, -y, 0.073 * width * wave + v * 0.095 * width + t])
  }
  const rows = Array.from({ length: L + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => field(j / n, i / L)),
  )
  skin(
    g,
    rows,
    (i, j) => shade(m, 0.77 + 0.23 * hash(i, j, 673) + (j / n < 0.08 || i / L > 0.94 ? 0.22 : 0.05)),
    false,
    true,
  )
  for (const i of [L - 2, L]) strand(g, shade(m, 0.73), rows[i], 0.002, 6)
  for (const j of [0, n])
    strand(
      g,
      hide,
      rows.map((r) => r[j]),
      0.002,
      6,
    )
  if (fine)
    for (let i = 0; i < n; i += 2)
      g.beam(bone, field(i / n, 0.936), field((i + 0.78) / n, 0.936), 0.0015, 0.002)
}

function grip(b: Bench, a: V, z: V, r: number, m: Coating, rag = hide) {
  const { g, n, fine } = b
  const ax = along(a, z),
    length = Math.hypot(...sub(z, a))
  g.pipe(m, a, z, r, n)
  g.turn(
    rag,
    a,
    [
      [0.12 * length, r * 0.87],
      [0.12 * length, r * 1.08],
      [0.14 * length, r * 1.36],
      [0.243 * length, r * 1.35],
      [0.266 * length, r * 1.21],
      [0.269 * length, r * 0.927],
    ],
    n,
    ax,
  )
  const turns = fine ? 13 : 5
  for (let j = 0; j < turns; j++) {
    const d = (0.147 + (0.083 * j) / turns) * length
    g.band(shade(rag, 0.69), a, d, d + (0.037 * length) / turns, r * 1.39, r * 1.31, 0, n, ax)
  }
  for (const v of [0.094, 0.297, 0.864])
    g.band(zinc, a, v * length, v * length + 0.022, r * 1.2, r * 0.91, 0.001, n, ax)
}

/** Canted wiper blade and a chamois knot, drained into an open trough. */
export function squeegee(b: Bench) {
  const { g, n, fine, tube } = b
  block(b, gun, 0, 0.717, -0.245, -0.197, 0.448, 0.186, 0.022)
  for (const s of sides) {
    const x = s * 0.215
    web(b, iron, x, 0.068, 0.011, [
      [0.763, -0.208],
      [0.062, -0.167],
      [0.058, 0.116],
      [0.199, 0.163],
    ])
    g.box(ink, [x, 0.699, -0.165], [0.079, 0.209, 0.114], 0.009)
    g.box(gun, [x, 0.696, -0.102], [0.108, 0.167, 0.027], 0.006)
    for (const t of sides) screw(b, [x, 0.696 + t * 0.055, -0.0885], Z, 0.011)
    tube(
      tin,
      [
        [x, 0.524, -0.197],
        [x, 0.209, -0.089],
        [x, 0.065, 0.087],
      ],
      0.014,
      0.085,
    )
  }
  web(b, metal.enamel(0x455450), -0.008, 0.639, 0.018, [
    [0.314, -0.154],
    [0.069, -0.15],
    [0.068, 0.126],
    [0.216, 0.166],
    [0.22, 0.136],
  ])
  for (const s of sides)
    g.loft(
      gun,
      [
        [0.06, 0.011, 0.128, 0.009],
        [0.212, 0.011, 0.164, 0.009],
      ],
      [s * 0.304, 0, 0.002],
      vertical,
    )
  for (let j = -7; j <= 7; j++) {
    const x = j * 0.039
    g.box(oil, [x, 0.079, 0.002], [0.026, 0.027, 0.232], 0.004)
    if (fine) g.box(zinc, [x, 0.093, -0.008], [0.011, 0.009, 0.177], 0.002)
  }
  for (const s of sides) {
    const x = s * 0.214
    g.box(gun, [x, 0.169, 0.157], [0.081, 0.064, 0.035], 0.006)
    screw(b, [x, 0.169, 0.1745], Z, 0.009)
  }
  // Rigid scraping shoe with a swept rubber toe.
  const c: V = [-0.039, 0.179, 0.029]
  g.box(iron, c, [0.501, 0.057, 0.057], 0.006)
  web(b, oil, c[0], 0.498, 0.012, [
    [0.184, 0.049],
    [0.161, 0.065],
    [0.111, 0.078],
    [0.093, 0.086],
  ])
  g.box(bronze, add(c, [0, 0.016, 0.027]), [0.481, 0.019, 0.008], 0.002)
  for (let i = -3; i <= 3; i++) screw(b, add(c, [i * 0.072, 0.017, 0.031]), Z, 0.006)
  g.loft(
    ink,
    [
      [0.185, 0.102, 0.031, 0.015, 0, 0],
      [0.246, 0.042, 0.029, 0.014, -0.008, 0.009],
      [0.271, 0.027, 0.027, 0.008, -0.014, 0.009],
    ],
    [-0.039, 0, 0.019],
    vertical,
  )
  grip(b, [-0.191, 1.314, -0.091], [-0.053, 0.231, 0.016], 0.022, pine)
  union(b, [-0.061, 0.297, 0.009], Y, 0.022)
  const p: V = [-0.119, 0.743, -0.03]
  g.box(ink, [-0.118, 0.743, -0.123], [0.129, 0.108, 0.166], 0.008)
  g.band(gun, p, -0.039, 0.039, 0.038, 0.019, 0.005, n, vertical)
  g.box(oxide, add(p, [0, 0, 0.034]), [0.074, 0.036, 0.017], 0.004)
  screw(b, add(p, [0, 0, 0.0425]), Z, 0.009)
  tube(
    iron,
    [
      [-0.191, 1.296, -0.091],
      [-0.248, 1.317, -0.091],
      [-0.242, 1.374, -0.091],
      [-0.147, 1.374, -0.091],
      [-0.132, 1.311, -0.091],
      [-0.191, 1.298, -0.084],
    ],
    0.011,
    0.025,
  )
  tube(
    bronze,
    [
      [0.099, 0.766, -0.188],
      [0.099, 0.766, 0.058],
      [0.235, 0.766, 0.058],
      [0.235, 0.753, -0.143],
    ],
    0.013,
    0.034,
  )
  wipe(b, [0.164, 0.757, 0.062], 0.233, 0.467, metal.cord(0x998366))
  g.box(hide, [0.158, 0.749, 0.067], [0.077, 0.071, 0.039], 0.009)
  for (const s of sides) screw(b, [0.158 + s * 0.022, 0.761, 0.0865], Z, 0.006)
  if (fine) weep(g, [0.212, 0.185, 0.1745], [0.002, -0.043, 0], Z, 0.009)
}

/** The heated trough has a side drain and guides for a clawed rasp and
 * a narrower scraper. Both instruments lift clear of the spring shoes. */
export function rasp(b: Bench) {
  const { g, n, fine, tube } = b
  block(b, ink, 0, 0.691, -0.245, -0.162, 0.363, 0.542, 0.066)
  g.loft(
    blue,
    [
      [-0.191, 0.211, 0.298, 0.084],
      [-0.102, 0.217, 0.287, 0.081],
      [-0.081, 0.19, 0.273, 0.073],
    ],
    [0, 0.706, 0],
    front,
  )
  block(b, gun, 0, 0.708, -0.095, -0.068, 0.366, 0.484, 0.077)
  g.loft(
    ink,
    [
      [0.094, 0.12, 0.106, 0.054],
      [0.198, 0.204, 0.143, 0.072],
      [0.381, 0.177, 0.11, 0.067],
      [0.643, 0.122, 0.068, 0.021],
    ],
    [0, 0, -0.095],
    vertical,
  )
  g.box(blue, [-0.015, 0.326, -0.036], [0.412, 0.127, 0.238], 0.022)
  g.box(gun, [-0.016, 0.348, 0.082], [0.377, 0.094, 0.034], 0.017)
  for (let k = -3; k <= 3; k++) {
    g.box(oil, [-0.014 + k * 0.041, 0.348, 0.099], [0.024, 0.053, 0.019], 0.004)
    g.box(k === -2 ? wick : tin, [-0.014 + k * 0.041, 0.348, 0.109], [0.013, 0.029, 0.005], 0.001)
  }
  for (const s of sides) {
    const x = s * 0.109
    const h = s < 0 ? 1.086 : 0.935
    grip(b, [x, 0.206, 0.023], [x, h, 0.023], s < 0 ? 0.019 : 0.016, tin, oil)
    g.band(s < 0 ? blue : oxide, [x, 0.319, 0.023], -0.044, 0.066, 0.051, 0.018, 0.007, n, vertical)
    for (const y of [0.538, 0.827]) {
      g.box(blue, [x, y, -0.036], [0.107, 0.099, 0.172], 0.011)
      g.band(iron, [x, y, 0.023], -0.037, 0.037, 0.049, 0.016, 0.004, n, vertical)
      g.box(gun, [x, y, 0.069], [0.092, 0.047, 0.021], 0.006)
      screw(b, [x, y, 0.0795], Z, 0.012)
    }
    tube(
      ink,
      [
        [x, 0.799, -0.183],
        [s * 0.25, 0.724, -0.088],
        [s * 0.25, 0.403, -0.104],
        [x, 0.213, -0.135],
      ],
      0.025,
      0.109,
    )
    g.band(tin, [s * 0.25, 0.64, -0.091], -0.022, 0.021, 0.032, 0.019, 0.003, n, vertical)
    g.box(iron, [s * 0.208, 0.635, -0.089], [0.131, 0.038, 0.037], 0.004)
  }
  // Broad scalloped blade with alternating carbide teeth.
  const p: V = [-0.11, 1.04, 0.024]
  g.loft(
    zinc,
    [
      [0.009, 0.033, 0.031, 0.008],
      [0.109, 0.103, 0.017, 0.011],
      [0.194, 0.127, 0.013, 0.007],
      [0.23, 0.132, 0.006, 0.003],
    ],
    p,
    vertical,
  )
  g.band(blue, p, -0.036, 0.091, 0.034, 0.019, 0.004, n, vertical)
  for (let j = -5; j <= 5; j++) {
    const x = p[0] + j * 0.023
    g.loft(
      ink,
      [
        [1.238, 0.01, 0.008, 0.003],
        [1.259, 0.011, 0.011, 0.003],
        [1.306 - 0.002 * (j % 2), 0.005, 0.005, 0.003],
      ],
      [x, 0, 0.027],
      vertical,
    )
    if (fine) {
      const z = (y: number) => 0.038 - (0.006 * (y - 1.259)) / (0.047 - 0.002 * (j % 2))
      scuff(g, [x, 1.285, z(1.285)], [x, 1.296, z(1.296)], Z, 0.0017, 442 + j)
    }
  }
  for (const s of sides) screw(b, add(p, [s * 0.058, 0.142, 0.016]), Z, 0.006)
  g.loft(
    gun,
    [
      [0.909, 0.025, 0.023, 0.007],
      [0.952, 0.032, 0.024, 0.007],
      [1.003, 0.087, 0.017, 0.007],
      [1.162, 0.073, 0.011, 0.004],
      [1.191, 0.072, 0.003, 0.002],
    ],
    [0.114, 0, 0.021],
    vertical,
  )
  g.box(blue, [0.114, 1.036, 0.039], [0.133, 0.064, 0.019], 0.008)
  stencil(b, 'R17', [0.114, 1.036, 0.0485], front, 0.031, bone)
  if (fine) rub(b, [0.114, 1.013, 0.0485], 0.093, 82)
}

/** Domestic dust pan with a high return at the rear and a heavy wedge
 * edge. The broom is a tied bundle, split down the middle by the pan rib. */
export function broom(b: Bench) {
  const { g, n, fine, tube } = b
  const earthen = metal.enamel(0x614a39)
  flap(b, gun, [0, 0.7, -0.245], 0.483, 0.128, 0.034, 0.018)
  g.box(ink, [-0.076, 0.746, -0.164], [0.194, 0.348, 0.121], 0.019)
  for (const s of sides) {
    tube(
      iron,
      [
        [0.216 * s, 0.701, -0.219],
        [0.216 * s, 0.708, -0.05],
        [0.128 * s, 0.885, -0.011],
        [0.088 * s, 0.911, -0.053],
      ],
      0.019,
      0.046,
    )
    g.box(earthen, [0.216 * s, 0.698, -0.107], [0.054, 0.11, 0.088], 0.008)
    screw(b, [0.216 * s, 0.698, -0.063], Z, 0.014)
  }
  tube(
    gun,
    [
      [-0.211, 0.649, -0.077],
      [-0.191, 0.292, -0.091],
      [0.176, 0.29, -0.091],
      [0.208, 0.673, -0.078],
    ],
    0.013,
    0.064,
  )
  web(b, earthen, 0, 0.579, 0.014, [
    [0.489, -0.112],
    [0.237, -0.112],
    [0.224, 0.073],
    [0.204, 0.196],
    [0.223, 0.217],
  ])
  g.box(iron, [0, 0.216, 0.203], [0.62, 0.021, 0.051], 0.004)
  for (const s of sides) {
    const x = 0.279 * s
    g.loft(
      gun,
      [
        [-0.117, 0.136, 0.014, 0.009, 0, 0],
        [-0.094, 0.141, 0.014, 0.008, 0, 0],
        [0.131, 0.061, 0.014, 0.009, -0.096],
        [0.211, 0.016, 0.011, 0.009, -0.137],
      ],
      [x, 0.362, 0],
      [Z, Y, [-1, 0, 0]],
    )
    web(b, iron, x - 0.023 * s, 0.028, 0.009, [
      [0.344, -0.111],
      [0.24, -0.08],
      [0.227, 0.192],
    ])
    for (const y of [0.293, 0.436]) screw(b, [s * 0.244, y, -0.105], Z, 0.012)
  }
  g.box(iron, [0.079, 0.568, -0.123], [0.067, 0.386, 0.063], 0.012)
  g.box(ink, [0.079, 0.704, -0.166], [0.098, 0.069, 0.145], 0.006)
  g.box(gun, [0.079, 0.71, -0.092], [0.111, 0.061, 0.023], 0.007)
  screw(b, [0.079, 0.71, -0.0805], Z, 0.012)
  g.box(hide, [0.079, 0.488, -0.084], [0.074, 0.091, 0.021], 0.007)
  for (const s of sides) screw(b, [0.079 + s * 0.022, 0.488, -0.0735], Z, 0.009)
  grip(b, [-0.076, 1.217, -0.016], [-0.095, 0.542, 0.082], 0.021, pine)
  g.band(iron, [-0.076, 1.209, -0.016], -0.016, 0.014, 0.026, 0, 0.004, n, vertical)
  g.band(bronze, [-0.076, 1.224, -0.016], -0.039, 0.023, 0.011, 0, 0.002, n, front)
  screw(b, [-0.076, 1.224, 0.007], Z, 0.008)
  const p: V = [-0.095, 0.588, 0.081]
  g.band(hide, p, -0.051, 0.039, 0.053, 0, 0.006, n, vertical)
  // The tuft envelope is dense right at the core. Tapered outside strands
  // bend across the mouth where a used broom has taken a permanent set.
  const fiber = metal.cord(0x9c7852)
  g.loft(
    shade(fiber, 0.69),
    [
      [0.269, 0.117, 0.047, 0.036, 0.033, 0.012],
      [0.365, 0.091, 0.042, 0.038, 0.014, 0.012],
      [0.517, 0.033, 0.023, 0.017],
      [0.572, 0.021, 0.02, 0.013],
    ],
    [-0.095, 0, 0.084],
    vertical,
  )
  const count = fine ? 123 : 41
  for (let i = 0; i < count; i++) {
    const a = i * 2.399963,
      r = Math.sqrt((i + 1) / count)
    const u = Math.sin(a) * r,
      v = Math.cos(a) * r
    const t = hash(i, 44, 38),
      y = 0.229 + 0.061 * t
    const h = add(p, [0.034 * u, -0.022, 0.028 * v])
    const q: V = [-0.069 + 0.176 * u, y, 0.088 + 0.086 * v]
    const controls = bezier(
      h,
      add(p, [0.054 * u, -0.106, 0.054 * v]),
      add(q, [-0.022 - 0.036 * u, 0.115, 0.02 * v]),
      q,
      fine ? 5 : 3,
    )
    strand(
      g,
      shade(fiber, 0.66 + 0.56 * hash(i, 33, 49)),
      controls,
      fine ? 0.0058 : 0.009,
      fine ? 5 : 4,
    )
  }
  for (let j = 0; j < 4; j++)
    g.band(
      j === 2 ? oxide : bronze,
      add(p, [0, -0.006 - j * 0.012, 0]),
      -0.005,
      0.005,
      0.057,
      0.05,
      0.001,
      n,
      vertical,
    )
  g.box(iron, [-0.084, 0.798, -0.017], [0.091, 0.117, 0.177], 0.012)
  g.box(gun, [-0.084, 0.804, 0.068], [0.122, 0.071, 0.047], 0.011)
  for (const s of sides) screw(b, [-0.084 + s * 0.034, 0.804, 0.0915], Z, 0.012)
  tube(
    bronze,
    [
      [0.127, 0.88, -0.035],
      [0.166, 0.88, 0.029],
      [0.197, 0.904, 0.068],
      [0.207, 0.993, 0.084],
    ],
    0.012,
    0.027,
  )
  wipe(b, [0.205, 0.974, 0.103], 0.186, 0.465, ash, 1.64)
  g.band(hide, [0.205, 0.928, 0.098], -0.016, 0.018, 0.05, 0.034, 0.003, n, vertical)
  const tether = bezier(
    [-0.076, 1.201, -0.016],
    [-0.302, 1.096, 0.02],
    [-0.136, 0.787, 0.081],
    [-0.082, 0.827, 0.066],
    fine ? 24 : 9,
  )
  strand(g, hide, tether, 0.008, 7)
  if (fine) {
    weep(g, [0.101, 0.49, -0.0735], [0, -0.029, 0], Z, 0.009)
    scuff(g, [-0.226, 0.221, 0.2285], [0.217, 0.22, 0.2285], Z, 0.006, 722)
  }
}
