import { metal, milled, press } from '../../../port/metalwork'
import { X, Y, Z, add, mul, unit, cross, sub, type V, type Axes } from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { sides, vertical, front, tau, shade, skin, strand } from '../form.ts'
import { basalt, cast, marl } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  bone,
  bronze,
  copper,
  gauge,
  gun,
  hash,
  ink,
  iron,
  legend,
  oil,
  oxide,
  screw,
  tin,
  union,
} from './hardware.ts'
import { aerator, bowl, drainBase, grate, soapTray, valve } from './sanitary.ts'

const verdigris = metal.enamel(0x3c5651)
const vitreous = metal.enamel(0xb1b2a0)
const shard = metal.glass(0x59635f)

// A bay of board shuttered service wall carries the entire cantilever.
// The P-trap leaves the centre free for the low mixing cock.
function anchor(b: Bench) {
  const { g, fine } = b
  cast(g, basalt, [-0.302, 0.038, -0.087], front, 0.431, 0.076, 0.295, fine, {
    batter: [0.014, 0.01],
    lot: 449,
  })
  cast(g, basalt, [0.135, 0.042, -0.133], front, 0.115, 0.084, 0.248, fine, {
    batter: [0.003, 0.005],
    lot: 451,
  })
  cast(g, marl, [-0.272, 0.141, -0.179], front, 0.372, 0.154, 0.196, fine, { ties: [1, 1], lot: 28 })
  cast(g, marl, [0.13, 0.142, -0.178], front, 0.098, 0.148, 0.197, fine, { ties: [1, 1], lot: 912 })
  cast(g, marl, [-0.141, 1, -0.176], front, 0.636, 1.62, 0.203, fine, {
    batter: [0.026, 0.033],
    ties: [2, 5],
    lot: 19,
  })
  cast(g, metal.grit(0x6a6a61), [-0.418, 0.452, 0.198], front, 0.143, 0.772, 0.462, fine, {
    batter: [0.053, -0.018],
    ties: [1, 3],
    lot: 98,
  })
  g.loft(
    gun,
    [
      [0.053, 0.074, 0.184, 0.011, -0.41, 0.029],
      [0.069, 0.077, 0.188, 0.015, -0.41, 0.029],
      [0.082, 0.078, 0.18, 0.012, -0.41, 0.026],
    ],
    [0, 0, 0],
    vertical,
  )
  g.box(ink, [-0.403, 0.837, -0.021], [0.172, 0.023, 0.492], 0.005)
  g.box(verdigris, [-0.422, 0.881, 0.02], [0.177, 0.073, 0.419], 0.006)
  g.box(gun, [-0.32, 0.855, 0.032], [0.074, 0.027, 0.391], 0.004)
  for (const s of sides) {
    const x = s * 0.281
    g.box(ink, [x, 0.69, -0.138], [0.062, 0.32, 0.052], 0.006)
    // Long right side of wall is picked up by a separate steel corbel.
    if (s > 0) {
      g.box(gun, [0.173, 0.68, -0.166], [0.294, 0.292, 0.049], 0.009)
      g.beam(gun, [0.07, 0.541, -0.116], [0.274, 0.767, -0.117], 0.042, 0.041, 0.006)
    } else g.box(gun, [x, 0.69, -0.171], [0.092, 0.344, 0.037], 0.007)
    g.beam(ink, [x, 0.576, -0.139], [x, 0.818, 0.235], 0.036, 0.044, 0.005)
    g.box(gun, [x, 0.819, 0.066], [0.053, 0.026, 0.436], 0.004)
    g.box(oil, [x, 0.835, 0.064], [0.047, 0.011, 0.429], 0.003)
    if (fine) {
      for (const y of [0.577, 0.751])
        screw(b, [s > 0 ? 0.094 : x, y, s > 0 ? -0.1415 : -0.112], Z, 0.008)
      weld(g, [x - 0.018, 0.806, 0.226], [x + 0.018, 0.806, 0.226], mul(Y, -1), 0.0031, s * 27)
      weep(g, [x, 0.816, 0.284], [0.01, -0.007, 0], Z, 0.008, 54)
    }
  }
  // Arched service cover, recessed at its four corner plates
  milled(g, gun, [-0.121, 0.37, -0.15], 0.344, 0.438, 0.062, 0.036, 0.005, fine ? 5 : 1)
  milled(g, oil, [-0.121, 0.37, -0.118], 0.307, 0.399, 0.011, 0.029, 0.003, fine ? 4 : 1)
  milled(g, verdigris, [-0.121, 0.37, -0.111], 0.293, 0.382, 0.014, 0.024, 0.005, fine ? 6 : 1)
  legend(b, 'GREY  92', [-0.143, 0.263, -0.104], 0.015)
  for (const s of sides)
    for (const t of sides) screw(b, [-0.121 + s * 0.122, 0.37 + t * 0.165, -0.104], Z, 0.007)
  for (let k = 0; k < 5; k++) {
    const p: V = [-0.163, 0.355 + k * 0.028, -0.103]
    g.box(oil, p, [0.151, 0.014, 0.005], 0.001)
    g.beam(gun, add(p, [-0.077, 0.007, 0.002]), add(p, [0.077, 0.007, 0.002]), 0.008, 0.016, 0.0015)
    if (fine && k === 1) weep(g, add(p, [0.071, 0, -0.001]), [-0.002, -0.094, 0], Z, 0.012, 91)
  }
  if (fine) {
    scuff(g, [-0.239, 0.458, -0.104], [-0.212, 0.531, -0.104], Z, 0.0058, 754)
    scuff(g, [-0.257, 0.298, -0.104], [-0.235, 0.309, -0.104], Z, 0.0031, 132)
    for (const [u, v] of [
      [-0.284, 1.208],
      [-0.282, 1.643],
      [-0.315, 1.386],
      [-0.298, 1.491],
      [0.071, 1.224],
    ])
      weep(g, [u, v, -0.176], [0.005, -0.17, 0], Z, 0.018, 31)
  }
}

function trap(b: Bench) {
  const { g, n, tube, fine } = b
  bowl(
    b,
    vitreous,
    [
      [0.663, 0.029, 0.029],
      [0.672, 0.112, 0.096, 2.4],
      [0.689, 0.173, 0.12, 2.86],
      [0.716, 0.221, 0.157, 3],
      [0.753, 0.241, 0.182, 3.24],
      [0.802, 0.256, 0.191, 4.27],
      [0.83, 0.262, 0.201, 5.39],
      [0.839, 0.279, 0.218, 6.8],
      [0.84, 0.316, 0.233, 7.1],
      [0.844, 0.324, 0.24, 7.21],
      [0.867, 0.326, 0.241, 7.24],
      [0.874, 0.322, 0.238, 7.3],
      [0.876, 0.306, 0.227, 6.94],
      [0.876, 0.27, 0.214, 6.44],
      [0.865, 0.253, 0.196, 5.79],
      [0.852, 0.248, 0.191, 5.24],
      [0.802, 0.239, 0.173, 4.12],
      [0.768, 0.221, 0.164, 3.13],
      [0.742, 0.197, 0.138, 2.72],
      [0.728, 0.175, 0.112, 2.66],
      [0.703, 0.083, 0.062, 2.38],
      [0.692, 0.036, 0.036],
    ],
    11,
  )
  g.band(oil, grate, -0.038, -0.021, 0.041, 0.02, 0.001, n, vertical)
  g.band(tin, grate, -0.065, -0.033, 0.036, 0.023, 0.002, n, vertical)
  // Bent chromium trap. Rear horizontal leg discharges into the floor stack.
  tube(
    iron,
    [
      [0, 0.644, 0.055],
      [0, 0.41, 0.055],
      [0.137, 0.41, 0.055],
      [0.137, 0.543, 0.055],
      [0.137, 0.543, -0.246],
      [0, 0.543, -0.246],
      [0, 0.158, -0.246],
    ],
    0.024,
    0.055,
  )
  for (const [x, y] of [
    [0, 0.607],
    [0, 0.503],
    [0.137, 0.479],
  ])
    union(b, [x, y, 0.055], Y, 0.024)
  g.band(gun, [0.137, 0.543, -0.145], -0.032, 0.045, 0.056, 0.022, 0.007, n, front)
  drainBase(b, 0.158)
  if (fine) {
    union(b, [0.137, 0.543, -0.034], Z, 0.024)
    for (const s of sides) screw(b, [0.137, 0.543 + s * 0.043, -0.1], Z, 0.006)
  }
  g.box(tin, [-0.415, 0.93, 0.081], [0.147, 0.034, 0.153], 0.004)
  soapTray(b, [-0.414, 0.962, 0.083])
}

function tank(b: Bench) {
  const { g, n, fine, tube } = b
  const c: V = [0.31, 1.257, -0.087]
  for (const y of [1.361, 1.662]) {
    g.box(ink, [0.228, y, -0.212], [0.282, 0.059, 0.12], 0.005)
    g.box(verdigris, [0.132, y, -0.161], [0.102, 0.119, 0.039], 0.007)
    for (const s of sides) screw(b, [0.116, y + s * 0.037, -0.1415], Z, 0.007)
  }
  const count = fine ? 48 : 16
  g.turn(
    copper,
    c,
    [
      [0, 0],
      [0, 0.041],
      [0.009, 0.076],
      [0.024, 0.104],
      [0.045, 0.122],
      [0.06, 0.128],
      [0.072, 0.132],
      [0.501, 0.132],
      [0.518, 0.127],
      [0.542, 0.112],
      [0.561, 0.082],
      [0.571, 0.054],
      [0.574, 0],
    ],
    count,
    vertical,
  )
  for (const t of [0.104, 0.405]) {
    g.band(oil, c, t - 0.033, t + 0.033, 0.136, 0.131, 0.002, count, vertical)
    g.turn(
      gun,
      c,
      [
        [t - 0.024, 0.134],
        [t - 0.023, 0.14],
        [t - 0.019, 0.142],
        [t + 0.019, 0.142],
        [t + 0.023, 0.14],
        [t + 0.024, 0.134],
      ],
      count,
      vertical,
    )
    g.box(tin, add(c, [0.095, t, 0.095]), [0.066, 0.053, 0.029], 0.003)
    for (const s of sides) screw(b, add(c, [0.095 + s * 0.019, t, 0.1095]), Z, 0.006)
  }
  g.band(ink, c, 0.562, 0.591, 0.047, 0, 0.003, n, vertical)
  g.band(bronze, c, 0.59, 0.622, 0.051, 0, 0.004, 10, vertical)
  g.band(iron, c, 0.62, 0.631, 0.033, 0, 0.003, 14, vertical)
  g.box(gun, [0.31, 1.544, 0.05], [0.116, 0.193, 0.041], 0.008)
  gauge(b, [0.31, 1.566, 0.069], 0.046, 0.765)
  legend(b, 'CISTERN', [0.31, 1.489, 0.0705], 0.013)
  // Side-lit sight tube between two swage taps.
  for (const y of [1.411, 1.618]) g.pipe(bronze, [0.43, y, -0.087], [0.493, y, -0.087], 0.018, n)
  g.band(metal.glass(0x335151), [0.481, 0, -0.087], 1.412, 1.62, 0.012, 0, 0.001, n, vertical)
  g.box(gun, [0.467, 1.519, -0.098], [0.061, 0.173, 0.014], 0.003)
  for (let k = 0; k < 11; k++)
    g.box(
      k === 6 ? oxide : bone,
      [0.461, 1.439 + 0.016 * k, -0.09],
      [k % 5 ? 0.009 : 0.014, 0.002, 0.004],
    )
  g.band(amberRing, [0.481, 1.535, -0.087], -0.005, 0.005, 0.013, 0.011, 0.001, n, vertical)
  // The lower cock sits on a side-draft tee before the high loop.
  tube(
    bronze,
    [
      [0.31, 1.26, -0.087],
      [0.31, 1.069, -0.087],
      [0, 1.069, -0.087],
      [0, 1.207, -0.087],
      [0, 1.207, 0.055],
      [0, 1.149, 0.055],
    ],
    0.012,
    0.035,
  )
  g.band(copper, [0.31, 1.065, -0.087], -0.036, 0.07, 0.036, 0, 0.005, n, front)
  valve(b, [0.31, 1.065, -0.021], 0.074, oxide)
  for (const y of [1.228, 1.154]) union(b, [0.31, y, -0.087], Y, 0.012)
  for (const x of [0.07, 0.239]) union(b, [x, 1.069, -0.087], X, 0.012)
  union(b, [0, 1.207, -0.006], Z, 0.012)
  aerator(b, bronze)
  if (fine) {
    for (let k = 0; k < 12; k++) {
      const a = (tau * k) / 12
      const p = add(c, [0.129 * Math.cos(a), 0.218, 0.129 * Math.sin(a)])
      if (k % 4 === 2) g.pipe(iron, add(p, [0, -0.066, 0]), add(p, [0, 0.157, 0]), 0.0042, 7)
    }
    for (let j = 0; j < 5; j++) {
      const t = 0.09 + j * 0.065
      g.band(shade(copper, 0.7), c, t, t + 0.002, 0.1324, 0.1311, 0, 48, vertical)
    }
    scuff(g, [0.272, 1.466, 0.0705], [0.311, 1.452, 0.0705], Z, 0.0031, 91)
  }
}
const amberRing = metal.amber(0x9c6331)

export function spring(b: Bench) {
  anchor(b)
  trap(b)
  tank(b)
  service(b)
  mirror(b)
  rag(b)
  mains(b)
}

/** Reversible shop towel. Its heavy hem hangs lower under the longer
 * free side. Broad folds relax at the rail and gather towards the cut. */
function rag(b: Bench) {
  const { g, tube, fine } = b
  const c: V = [-0.388, 0.716, 0.259]
  const face = (u: number, v: number): V => {
    const radius = 0.0104
    const rise = v < 0 ? -v / 0.157 : v > 1 ? (v - 1) / 0.344 : 0
    const arc = Math.max(0, Math.min(1, v)) * Math.PI
    const fold =
      0.049 * Math.sin(5 * Math.PI * u + 0.5) + 0.022 * Math.cos(11 * Math.PI * u + 1.26 * rise)
    const lower = 0.019 * Math.sin(2 * Math.PI * u + 0.21) + 0.007 * Math.sin(8 * Math.PI * u)
    const h = v < 0 ? v : v > 1 ? 1 - v : 0
    return add(c, [
      (u - 0.5) * (0.132 - 0.009 * rise) + rise * (0.007 + 0.008 * fold),
      h + radius * Math.sin(arc) + lower * rise * rise,
      -radius * Math.cos(arc) + Math.min(0.01, rise * 0.015) + fold * rise * (v < 0 ? 0.148 : 0.361),
    ])
  }
  const path = (x: number, z: number) => add(c, [x, 0, z])
  g.box(gun, path(0, -0.066), [0.232, 0.057, 0.018], 0.0045)
  for (const s of sides) screw(b, path(0.057 * s, -0.057), Z, 0.007)
  tube(iron, [path(-0.09, -0.065), path(-0.09, 0), path(0.09, 0), path(0.09, -0.065)], 0.01, 0.013)
  for (const s of sides) g.band(ink, path(s * 0.09, -0.061), -0.007, 0.008, 0.019, 0, 0.002, 12, front)
  const plain = metal.cord(0x827862),
    selvage = metal.cord(0x3c4645),
    hem = metal.cord(0x77482e)
  const n = fine ? 49 : 14
  const lengths = [-0.157, -0.152, -0.132, -0.108, -0.073, -0.037, 0]
  const arc = fine ? 11 : 5
  for (let j = 1; j <= arc; j++) lengths.push(j / arc)
  const drops = fine ? 37 : 8
  for (let j = 1; j < drops; j++) lengths.push(1 + (j / drops) * 0.344)
  lengths.push(1.344)
  const cloth = lengths.map((v) => Array.from({ length: n + 1 }, (_, k) => face(k / n, v)))
  const colors = (i: number, k: number) => {
    const d = 1.344 - lengths[i],
      e = Math.min(k, n - k) / n
    const edge = d < 0.015 || e < 0.031,
      stripe = (d > 0.037 && d < 0.073) || (e > 0.067 && e < 0.104)
    const grime =
      hash(k, 14, 398) ** 3 * 0.19 + hash(k, i, 3) * 0.08 + Math.max(0, d < 0.163 ? 0.169 : 0)
    return shade(edge ? hem : stripe ? selvage : plain, 1.051 - grime)
  }
  // Back and front are a millimetre apart. Join each rolled selvage too.
  const off = cloth.map((row, j) =>
    row.map((p, k) => {
      const a = row[Math.min(n, k + 1)],
        q = row[Math.max(0, k - 1)]
      const c = cloth[Math.min(j + 1, cloth.length - 1)][k],
        d = cloth[Math.max(0, j - 1)][k]
      const out = unit(cross(sub(c, d), sub(a, q)))
      return add(p, mul(out, -0.0011))
    }),
  )
  skin(g, cloth, colors, false, true)
  skin(g, off, colors)
  const join = (i: number, k: number, j: number, l: number, out: V) => {
    g.face([cloth[i][k], off[i][k], off[j][l]], selvage, out)
    g.face([cloth[i][k], off[j][l], cloth[j][l]], selvage, out)
  }
  for (const k of [0, n])
    for (let j = 1; j < cloth.length; j++) join(j - 1, k, j, k, mul(X, k ? 1 : -1))
  for (const j of [0, cloth.length - 1]) for (let k = 1; k <= n; k++) join(j, k - 1, j, k, mul(Y, -1))
  if (fine) {
    for (const k of [1, n - 1]) {
      strand(
        g,
        selvage,
        cloth.map((row) => row[k]),
        0.00084,
        6,
      )
      for (let i = 12; i < cloth.length - 1; i += 2)
        g.pipe(plain, cloth[i][k === 1 ? 2 : n - 2], cloth[i + 1][k === 1 ? 2 : n - 2], 0.00068, 5)
    }
    for (let k = 0; k < n; k++) {
      if (hash(k, 7) < 0.4) continue
      const p = cloth[cloth.length - 1][k]
      const d = 0.003 + 0.009 * hash(k, 72)
      g.pipe(plain, add(p, [0, 0.001, 0]), add(p, [0.0014, -d, -0.001]), 0.00065, 5, 0.00044)
    }
  }
}

function mirror(b: Bench) {
  const { g, fine, n } = b
  // Recessed black gasket and amber silvering in a folded steel back.
  const c: V = [-0.09, 1.488, -0.115]
  milled(g, ink, add(c, [0, 0, -0.036]), 0.386, 0.469, 0.093, 0.021, 0.006, fine ? 5 : 1)
  press(
    g,
    gun,
    c,
    [
      [0, 0.389, 0.458, 0.024],
      [0.019, 0.389, 0.458, 0.024],
      [0.027, 0.383, 0.452, 0.019],
      [0.027, 0.361, 0.433, 0.017],
      [0.021, 0.352, 0.423, 0.014, tin],
      [0.009, 0.35, 0.42, 0.012, oil],
    ],
    fine ? 6 : 1,
  )
  milled(g, oil, add(c, [0, 0, 0.008]), 0.358, 0.428, 0.015, 0.022, 0.003, fine ? 4 : 1)
  milled(g, shard, add(c, [0, 0, 0.015]), 0.346, 0.416, 0.009, 0.018, 0.002, fine ? 6 : 2)
  for (const s of sides) {
    for (const j of [0, 1]) {
      const p = add(c, [s * 0.125, j ? 0.216 : -0.216, 0.028])
      g.box(verdigris, p, [0.048, 0.034, 0.008], 0.0024)
      screw(b, add(p, [0, j ? 0.005 : -0.005, 0.004]), Z, 0.0057)
    }
  }
  if (fine) {
    const oxidised = metal.satin(0x52493b)
    for (let j = 0; j < 17; j++) {
      const x = 0.155 * (2 * hash(j, 13) - 1)
      const d = 0.006 + 0.012 * hash(j, 12)
      const h = 0.015 + 0.077 * hash(j, 109)
      const top = hash(j, 22) < 0.5
      const v = top ? 0.194 : -0.198
      scuff(
        g,
        add(c, [x, v, 0.0195]),
        add(c, [x + d, v + h * (top ? -1 : 1), 0.0195]),
        Z,
        0.002 + hash(j, 23) * 0.003,
        j,
        oxidised,
      )
    }
    scuff(g, add(c, [-0.128, 0.077, 0.0195]), add(c, [-0.089, 0.135, 0.0195]), Z, 0.0009, 99, tin)
    scuff(g, add(c, [-0.111, 0.094, 0.0195]), add(c, [-0.12, 0.132, 0.0195]), Z, 0.00078, 44, tin)
  }
  // Recessed linear lamp runs laterally under the weather hood.
  g.loft(
    verdigris,
    [
      [-0.183, 0.254, 0.042, 0.009],
      [-0.092, 0.241, 0.042, 0.009],
      [0.053, 0.222, 0.026, 0.008, 0, 0.016],
      [0.059, 0.221, 0.02, 0.008, 0, 0.016],
    ],
    [-0.09, 1.779, 0],
    front,
  )
  g.box(ink, [-0.09, 1.762, -0.011], [0.413, 0.026, 0.111], 0.004)
  g.pipe(metal.optic(0xe3c290), [-0.269, 1.747, 0.001], [0.088, 1.747, 0.001], 0.011, n)
  for (const s of sides) {
    const p: V = [-0.09 + s * 0.18, 1.749, 0.001]
    g.box(tin, p, [0.02, 0.039, 0.046], 0.004)
    g.box(gun, [-0.09 + s * 0.206, 1.763, -0.049], [0.015, 0.039, 0.206], 0.0027)
    screw(b, [-0.09 + s * 0.188, 1.791, 0.059], Z, 0.0064)
  }
  g.box(ink, [-0.09, 1.251, -0.081], [0.452, 0.016, 0.178], 0.005)
  g.box(tin, [-0.09, 1.262, 0.006], [0.445, 0.022, 0.012], 0.002)
  legend(b, 'H24', [-0.21, 1.795, 0.059], 0.023)
  if (fine) {
    for (let j = 0; j < 3; j++) {
      const x = -0.233 + j * 0.039,
        y = 1.26,
        z = -0.045
      g.turn(
        j ? gun : metal.glass(0x726344),
        [x, y, z],
        [
          [-0.002, 0],
          [-0.002, 0.014],
          [0.003, 0.016],
          [0.022 + j * 0.014, 0.016],
          [0.031 + j * 0.014, 0.009],
          [0.047 + j * 0.014, 0.009],
          [0.047 + j * 0.014, 0],
        ],
        16,
        vertical,
      )
      g.band(
        j ? bronze : oil,
        [x, y, z],
        0.037 + j * 0.014,
        0.048 + j * 0.014,
        0.011,
        0.006,
        0.0006,
        14,
        vertical,
      )
      g.band(j ? bone : oxide, [x, y, z], 0.007, 0.021, 0.0165, 0.015, 0.0003, 16, vertical)
    }
  }
}

function service(b: Bench) {
  const { g, fine } = b
  const t = 0.053 / 0.772
  const frame: Axes = [unit([-1, t, 0]), Z, unit([t, 1, 0])]
  const c: V = [-0.4895 + t * (0.413 - 0.066), 0.413, -0.018]
  const normal = frame[0]
  const p = (d: number, x: number, y: number) =>
    add(c, add(mul(normal, d), add(mul(frame[1], x), mul(frame[2], y))))
  g.box(ink, p(0.001, 0, 0), [0.016, 0.338, 0.517], 0.005, frame)
  g.box(gun, p(0.009, 0.002, 0), [0.009, 0.313, 0.492], 0.002, frame)
  g.box(verdigris, p(0.014, 0.007, 0), [0.008, 0.286, 0.474], 0.0025, frame)
  for (const s of sides) {
    for (const t of sides) screw(b, p(0.018, 0.123 * s, 0.219 * t), normal, 0.0079)
    g.box(tin, p(0.018, 0.14, 0.11 * s), [0.018, 0.021, 0.061], 0.003, frame)
  }
  g.box(ink, p(0.022, -0.066, -0.071), [0.009, 0.08, 0.169], 0.003, frame)
  b.tube(
    iron,
    [
      p(0.023, -0.068, -0.142),
      p(0.053, -0.068, -0.142),
      p(0.053, -0.068, -0.02),
      p(0.023, -0.068, -0.02),
    ],
    0.007,
    0.012,
  )
  for (let j = 0; j < 4; j++) {
    const y = 0.075 + 0.029 * j
    g.box(oil, p(0.019, 0.019, y), [0.006, 0.193, 0.018], 0.002, frame)
    g.box(gun, p(0.024, 0.019, y + 0.009), [0.021, 0.208, 0.01], 0.003, frame)
  }
  if (fine) {
    weep(g, p(0.018, -0.121, 0.22), mul(frame[2], -0.207), normal, 0.012, 84)
    scuff(g, p(0.018, 0.08, -0.191), p(0.018, 0.028, -0.153), normal, 0.0043, 963)
    for (const s of sides) {
      weep(g, [-0.419 + s * 0.052, 0.891, 0.2295], [0.005, -0.04, 0], Z, 0.0047, 776)
      screw(b, [-0.413 + s * 0.062, 0.892, 0.2295], Z, 0.006)
    }
  }
}

function mains(b: Bench) {
  const { g, tube, fine, n } = b
  const back: V = [0, 0, -1]
  tube(
    copper,
    [
      [0.31, 1.761, -0.184],
      [0.31, 1.761, -0.396],
      [-0.177, 1.761, -0.396],
      [-0.177, 0.338, -0.396],
      [-0.177, 0.338, -0.338],
    ],
    0.011,
    0.044,
  )
  union(b, [0.31, 1.761, -0.291], Z, 0.011)
  union(b, [-0.177, 1.42, -0.396], Y, 0.011)
  for (const y of [0.487, 0.958, 1.586]) {
    g.box(ink, [-0.177, y, -0.386], [0.102, 0.043, 0.02], 0.002)
    g.box(iron, [-0.177, y, -0.406], [0.051, 0.024, 0.011], 0.002)
    for (const s of sides) screw(b, [-0.177 + s * 0.039, y, -0.396], back, 0.0064)
    if (fine) weep(g, [-0.214, y - 0.019, -0.379], [0, -0.12, 0], back, 0.008, Math.floor(31 * y))
  }
  const lead = metal.cord(0x262629)
  tube(
    lead,
    [
      [-0.317, 0.496, -0.351],
      [-0.317, 0.496, -0.394],
      [-0.317, 1.54, -0.394],
      [-0.273, 1.603, -0.394],
      [-0.273, 1.653, -0.394],
      [-0.273, 1.653, -0.335],
    ],
    0.007,
    0.026,
  )
  for (const x of [-0.273, -0.317])
    g.band(tin, [x, x === -0.273 ? 1.653 : 0.496, -0.379], -0.015, 0.007, 0.025, 0.005, 0.003, n, front)
  g.box(ink, [-0.052, 0.945, -0.386], [0.116, 0.746, 0.022], 0.006)
  g.box(gun, [-0.052, 0.945, -0.397], [0.098, 0.712, 0.015], 0.005)
  g.box(verdigris, [-0.052, 0.945, -0.405], [0.089, 0.703, 0.011], 0.003)
  for (const s of sides) {
    screw(b, [-0.052, 0.945 + s * 0.337, -0.4105], back, 0.0066)
    g.box(oil, [-0.052, 0.945 + s * 0.232, -0.41], [0.08, 0.011, 0.005], 0.0018)
    if (fine) weep(g, [-0.052, 0.945 + s * 0.231, -0.4105], [0.004, -0.052, 0], back, 0.006, 854)
  }
  for (let i = 0; i < 6; i++) {
    const y = 0.343 + i * 0.245
    g.band(oil, [0.102, y, -0.379], -0.002, 0.004, 0.022, 0.009, 0.001, n, front)
    g.band(tin, [0.102, y, -0.379], -0.012, 0.002, 0.014, 0, 0.001, 6, front)
    if (fine) weep(g, [0.102, y - 0.019, -0.379], [0.004, -0.131, 0], back, 0.021, 441 + i * 15)
  }
  if (fine) {
    for (const t of [0.676, 1.331]) g.box(gun, [-0.317, t, -0.392], [0.054, 0.009, 0.026], 0.001)
    scuff(g, [-0.028, 1.041, -0.4105], [-0.081, 0.997, -0.4105], back, 0.0032, 714)
  }
}
