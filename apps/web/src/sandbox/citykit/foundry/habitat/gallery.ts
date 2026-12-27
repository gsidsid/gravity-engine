import { X, Z, add, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { front, shade, sides, vertical } from '../form.ts'
import { weep, scuff } from '../wear.ts'
import { cast, basalt, marl } from '../mineral.ts'
import {
  bone,
  copper,
  gauge,
  gun,
  ink,
  iron,
  oil,
  oxide,
  screw,
  stencil,
  tin,
  union,
} from '../household/hardware.ts'
import { block, blue, flap, flange, pilot, wick, zinc, type Bench } from './trim.ts'
import { canvas, linen, rag, towel, tray } from './cloth.ts'

const shell = metal.enamel(0x546374)
const cement = metal.grit(0x697073)
const glaze = metal.glass(0x263646)

/** Folded shell surrounding an enlarged octagonal reveal. The drawer
 * rails project through the mouth into the open part of the gallery. */
function drum(b: Bench) {
  const { g, n, fine } = b
  const c: V = [-0.601, 1.704, 0]
  block(b, ink, c[0], 1.703, -1.045, -0.716, 2.493, 2.836, 0.433, 0.025)
  flange(b, c, shell, [
    [-0.946, 1.211, 1.414, 0.44],
    [-0.684, 1.388, 1.593, 0.43],
    [-0.461, 1.391, 1.619, 0.484],
    [0.398, 1.371, 1.536, 0.417],
    [0.788, 1.297, 1.44, 0.389],
    [0.894, 1.229, 1.391, 0.354, zinc],
    [0.894, 1.149, 1.347, 0.342],
    [0.843, 1.081, 1.298, 0.331, gun],
    [0.654, 1.037, 1.244, 0.309, ink],
    [-0.823, 1.038, 1.247, 0.302, blue],
  ])
  flange(b, c, oil, [
    [0.628, 1.08, 1.296, 0.323],
    [0.826, 1.116, 1.303, 0.344],
    [0.86, 1.086, 1.282, 0.327],
    [0.86, 1.057, 1.251, 0.306],
    [0.83, 1.031, 1.218, 0.283, iron],
    [0.753, 1.047, 1.231, 0.307, ink],
  ])
  for (const z of [-0.497, 0.146, 0.532]) {
    const v = z < 0 ? 1.014 : 1 - z * 0.053
    flange(b, c, zinc, [
      [z - 0.052, 1.36 * v, 1.551 * v, 0.426],
      [z - 0.037, 1.429 * v, 1.652 * v, 0.449],
      [z + 0.037, 1.425 * v, 1.648 * v, 0.446],
      [z + 0.057, 1.381 * v, 1.535 * v, 0.431],
    ])
  }
  for (const s of sides) {
    const x = c[0] + s * 1.176
    for (const y of [0.846, 1.872, 2.497]) {
      g.box(ink, [x, y, 0.889], [0.136, 0.194, 0.034], 0.014)
      screw(b, [x, y, 0.906], Z, 0.022)
      if (fine) weep(g, [x, y - 0.028, 0.906], [0.011, -0.062, 0], Z, 0.02, 227)
    }
    g.pipe(gun, [x, 1.064, 0.922], [x, 1.691, 0.922], 0.027, n)
    for (const y of [1.039, 1.696]) g.box(iron, [x, y, 0.911], [0.111, 0.073, 0.093], 0.011)
  }
  for (let j = -4; j <= 4; j++) {
    const x = -0.582 + j * 0.186
    g.box(ink, [x, 3.042, 0.877], [0.139, 0.088, 0.068], 0.006)
    g.box(gun, [x, 3.044, 0.912], [0.091, 0.059, 0.021], 0.003)
    if (fine) scuff(g, [x - 0.031, 3.054, 0.9225], [x + 0.021, 3.053, 0.9225], Z, 0.003, 421 + j)
  }
  // A hot-air plenum at the back, operated from the accessible right jamb.
  g.box(gun, [-0.59, 1.691, -0.677], [1.656, 2.247, 0.278], 0.052)
  for (let j = 0; j < 12; j++) {
    const x = -1.321 + j * 0.135
    g.loft(
      shade(iron, 0.893 + 0.04 * (j % 3)),
      [
        [0.798, 0.058, 0.137, 0.027],
        [0.871, 0.049, 0.177, 0.028],
        [2.396, 0.049, 0.174, 0.031],
        [2.486, 0.056, 0.137, 0.027],
      ],
      [x, 0, -0.504],
      vertical,
    )
    if (fine) g.box(ink, [x, 1.607, -0.331], [0.031, 1.397, 0.041], 0.004)
  }
  for (const s of sides) {
    const y = 1.638 + s * 0.838
    g.pipe(blue, [-1.453, y, -0.389], [0.312, y, -0.389], 0.092, n)
    g.box(gun, [-0.58, y, -0.278], [1.594, 0.123, 0.089], 0.008)
    g.box(wick, [-0.579, y, -0.228], [1.143, 0.026, 0.018], 0.004)
  }
  // Three telescoping stages. Draw the longest one fully forward.
  for (let j = 0; j < 3; j++) {
    const z = 0.012 + j * 0.357
    const y = 2.584 - 0.083 * j
    for (const s of sides) {
      const x = c[0] + s * 0.927
      g.box(ink, [x, y, -0.513 + z * 0.5], [0.118, 0.08, z + 0.379], 0.012)
      g.pipe(iron, [x, y, -0.33], [x, y, z + 0.033], 0.027, n)
      g.band(blue, [x, y, z], -0.151, 0.053, 0.043, 0, 0.004, n, front)
      screw(b, [x, y, z + 0.053], Z, 0.017)
      if (j === 1) g.box(gun, [x + s * 0.076, y, -0.313], [0.181, 0.303, 0.067], 0.012)
    }
    const at = (t: number): V => [c[0] + (t - 0.5) * 1.858, y, z]
    g.pipe(tin, at(0), at(1), 0.016, n)
    if (j === 0) towel(b, at, 0.219, 0.823, 1.544, linen, 7)
    if (j === 1) towel(b, at, 0.061, 0.351, 1.259, canvas, 11)
    if (j === 2) towel(b, at, 0.488, 0.906, 1.154, rag, 9)
  }
  // The lower baffle keeps meltwater off the sill.
  g.box(blue, [-0.594, 0.718, 0.682], [2.204, 0.454, 0.241], 0.046)
  g.box(glaze, [-0.597, 0.757, 0.794], [2.023, 0.293, 0.07], 0.016)
  for (let j = -3; j <= 3; j++)
    g.box(gun, [-0.592 + j * 0.303, 0.731, 0.831], [0.037, 0.39, 0.047], 0.004)
  g.pipe(tin, [-1.639, 0.948, 0.838], [0.423, 0.948, 0.838], 0.027, n)
}

export function dryer(b: Bench) {
  const { g, n, fine, tube } = b
  // Wall bearings are distributed around a deep cast spine. The forward
  // return carries the drawer reactions and guard shelf back to the spine.
  block(b, basalt, 0, 1.466, -1.185, -0.876, 0.501, 2.334, 0.119)
  for (const y of [0.517, 1.717, 2.714]) {
    g.box(ink, [-0.17, y, -0.983], [3.438, 0.206, 0.171], 0.022)
    for (const x of [-1.566, 0.541, 1.284]) {
      g.box(gun, [x, y, -1.052], [0.163, 0.362, 0.161], 0.014)
      screw(b, [x, y, -1.1325], [0, 0, -1], 0.029)
    }
  }
  cast(g, cement, [-0.298, 0.183, 0.271], front, 2.711, 0.366, 1.18, fine, {
    lot: 49,
    ties: [4, 1],
    batter: [0.084, -0.271],
  })
  g.loft(
    ink,
    [
      [0.058, 1.104, 0.434, 0.151],
      [0.214, 1.417, 0.816, 0.214],
      [0.331, 1.446, 0.927, 0.244],
    ],
    [-0.542, 0, 0.061],
    vertical,
  )
  drum(b)
  g.loft(
    blue,
    [
      [0.169, 0.396, 0.377, 0.111],
      [0.487, 0.589, 0.844, 0.166],
      [0.714, 0.582, 0.893, 0.144],
      [0.836, 0.52, 0.778, 0.121],
    ],
    [1.234, 0, 0.101],
    vertical,
  )
  cast(g, marl, [1.119, 1.576, -0.368], front, 0.969, 2.562, 0.588, fine, {
    lot: 324,
    ties: [2, 3],
    batter: [0.053, 0.237],
  })
  block(b, ink, 1.23, 1.693, -0.524, 0.057, 0.812, 1.714, 0.116)
  block(b, shell, 1.235, 1.719, 0.041, 0.191, 0.726, 1.598, 0.089, 0.028)
  const dial: V = [1.178, 2.047, 0.193]
  flap(b, gun, add(dial, [0, 0, -0.008]), 0.451, 0.493, 0.03, 0.047)
  gauge(b, add(dial, [0, 0.036, 0.022]), 0.178, -0.473, false)
  stencil(b, 'AIR', add(dial, [0, -0.18, 0.022]), front, 0.052, bone)
  g.box(ink, [1.174, 1.557, 0.198], [0.447, 0.232, 0.121], 0.021)
  for (let j = -2; j <= 2; j++)
    g.box(j === 1 ? oxide : iron, [1.174 + 0.074 * j, 1.571, 0.266], [0.054, 0.124, 0.054], 0.009)
  g.box(pilot, [1.144, 1.478, 0.259], [0.211, 0.014, 0.012], 0.002)
  for (const x of [1.059, 1.489]) {
    g.box(ink, [x, 0.743, 0.878], [0.112, 0.619, 0.114], 0.014)
    g.box(gun, [x, 0.511, 0.921], [0.173, 0.184, 0.125], 0.011)
    screw(b, [x, 0.511, 0.9835], Z, 0.019)
  }
  tray(b, zinc, gun)
  tube(
    iron,
    [
      [0.391, 0.854, 0.926],
      [0.514, 1.026, 1.091],
      [1.759, 1.026, 1.091],
      [1.765, 0.455, 0.618],
    ],
    0.038,
    0.123,
  )
  for (const y of [0.624, 0.762, 0.902]) {
    g.pipe(gun, [0.319, y, 1.043], [1.749, y, 1.043], 0.018, n)
    for (const x of [0.474, 1.694]) g.box(blue, [x, y, 0.95], [0.119, 0.058, 0.254], 0.008)
  }
  tube(
    gun,
    [
      [1.248, 0.553, -0.443],
      [1.808, 0.716, -0.346],
      [1.856, 2.343, -0.344],
      [1.521, 2.78, -0.437],
      [0.435, 2.815, -0.491],
    ],
    0.117,
    0.274,
  )
  for (const y of [0.992, 1.437, 2.193]) {
    const p: V = [1.816 + 0.032 * (y - 1), y, -0.344]
    g.band(iron, p, -0.064, 0.062, 0.142, 0.092, 0.006, n, vertical)
    g.box(ink, add(p, [-0.199, 0, 0.008]), [0.314, 0.084, 0.121], 0.008)
  }
  tube(
    copper,
    [
      [1.338, 2.408, 0.063],
      [1.414, 2.833, -0.071],
      [1.221, 3.042, -0.174],
      [0.293, 3.067, -0.284],
    ],
    0.039,
    0.111,
  )
  union(b, [0.823, 3.051, -0.221], X, 0.041)
  cast(g, cement, [1.639, 0.553, 0.503], front, 0.537, 1.106, 0.994, fine, {
    lot: 137,
    batter: [0.279, -0.036],
    ties: [1, 2],
  })
  g.box(ink, [1.508, 1.757, 0.089], [0.131, 1.006, 0.31], 0.014)
  tube(
    iron,
    [
      [1.521, 1.229, 0.067],
      [1.521, 1.303, 0.387],
      [1.521, 2.062, 0.388],
      [1.521, 2.124, 0.088],
    ],
    0.025,
    0.061,
  )
  g.pipe(ink, [1.521, 1.481, 0.387], [1.521, 1.87, 0.387], 0.032, n)
  if (fine) weep(g, [1.051, 2.211, 0.215], [0.009, -0.089, 0], Z, 0.009, 14)
  for (let j = 0; j < 5; j++)
    g.box(blue, [-1.117 + j * 0.258, 3.303, -0.194], [0.188, 0.143, 0.581], 0.037)
}
