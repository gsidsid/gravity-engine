import { Y, Z, add, mul, roll, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { bezier, front, shade, sides, strand, vertical } from '../form.ts'
import { stuffed } from '../household/fabrics.ts'
import {
  bone,
  copper,
  gauge,
  gun,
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
import { ash, blue, flap, ironstone, pine, rub, spruce, zinc, type Bench } from './trim.ts'
import { wipe } from './tools.ts'

export const rest: V = [0.524, 0.899, 0.012]

/** Separate, replaceable ceramic rest. Recess the screws in the fore
 * and aft lips so the entire middle remains a flat, unobstructed seat. */
function heel(b: Bench) {
  const { g, m } = b
  g.box(ink, add(rest, [0, -0.052, 0]), [0.521, 0.051, 0.381], 0.009)
  g.box(metal.ceramic(0x989287), add(rest, [0, -0.019, 0]), [0.49, 0.038, 0.337], 0.009)
  for (const s of sides) {
    const p = add(rest, [0, -0.027, 0.195 * s])
    g.box(m.frame, p, [0.47, 0.042, 0.038], 0.006)
    for (const i of sides) screw(b, add(p, [0.175 * i, 0.021, 0]), Y, 0.007)
  }
}

/** Folding X-frame on a locking foot runner. One link is offset just
 * far enough to clear the other at the bronze shoulder pin. */
export function trestle(b: Bench) {
  const { g, n, fine, tube } = b
  g.box(ink, [0, 0.029, 0], [1.123, 0.058, 0.111], 0.009)
  for (const s of sides) {
    const x = s * 0.544
    g.pipe(spruce, [x, 0.046, -0.341], [x, 0.046, 0.341], 0.033, n)
    for (const t of sides) {
      const p: V = [x, 0.046, 0.297 * t]
      g.band(oil, p, -0.056, 0.057, 0.046, 0.026, 0.004, n, front)
      g.band(iron, add(p, [0, 0, -0.057 * t]), -0.012, 0.016, 0.045, 0.028, 0.003, n, front)
    }
    const z = s * 0.188
    for (const t of sides) {
      const p: V = [t * 0.541, 0.049, z + t * 0.039]
      const q: V = [-t * 0.47, 0.782, z + t * 0.039]
      g.beam(t < 0 ? spruce : gun, p, q, 0.087, 0.064, 0.009)
      g.pipe(ink, add(p, [0, 0, -0.053]), add(p, [0, 0, 0.051]), 0.024, n)
      screw(b, add(p, [0, 0, 0.051]), Z, 0.013)
    }
    g.band(ink, [0, 0.442, z], -0.116, 0.116, 0.066, 0, 0.008, n + 4, front)
    g.band(tin, [0, 0.442, z + s * 0.107], -0.035, 0.035, 0.029, 0, 0.004, n, front)
    screw(b, [0, 0.442, z + s * 0.142], mul(Z, s), 0.017)
    g.box(gun, [0.04, 0.788, z], [1.36, 0.058, 0.086], 0.008)
  }
  g.loft(
    pine,
    [
      [-0.807, 0.024, 0.092, 0.018],
      [-0.662, 0.032, 0.186, 0.021],
      [-0.386, 0.035, 0.229, 0.023],
      [0.19, 0.035, 0.229, 0.024],
      [0.273, 0.033, 0.189, 0.017],
    ],
    [0, 0.821, 0],
  )
  const pad = stuffed(b, ash, {
    center: [-0.238, 0.862, 0],
    size: [1.124, 0.063, 0.43],
    quality: [36, 40],
    round: 3.9,
    height(u, v, h) {
      return h * 0.002 * Math.cos(8 * u + v)
    },
    dye(u, v) {
      return 1 - 0.16 * Math.abs(u * v)
    },
  })
  for (const s of sides) pad.welt((pad.n * s) / 4, hide, 0.005)
  // Cable release and cantilever heel keep the scissors positively locked.
  for (const s of sides) {
    const z = s * 0.188
    g.box(ink, [0.383, 0.757, z], [0.291, 0.068, 0.083], 0.007)
    g.box(gun, [0.482, 0.741, z], [0.067, 0.126, 0.177], 0.009)
    screw(b, [0.482, 0.741, z + 0.0885], Z, 0.016)
    g.beam(spruce, [0.057, 0.461, z], [0.614, 0.804, z], 0.051, 0.041, 0.006)
    g.pipe(gun, [0.297, 0.722, z], [0.297, 0.778, z], 0.017, n)
  }
  tube(
    iron,
    [
      [0.266, 0.757, 0.241],
      [0.416, 0.684, 0.307],
      [0.604, 0.688, 0.29],
      [0.642, 0.784, 0.181],
    ],
    0.011,
    0.048,
  )
  g.pipe(ink, [0.391, 0.689, 0.295], [0.58, 0.686, 0.301], 0.018, n)
  // Sliding sleeve board above the folded cloth.
  tube(
    gun,
    [
      [-0.554, 0.789, -0.216],
      [-0.554, 0.796, -0.31],
      [-0.554, 0.989, -0.31],
      [-0.713, 0.989, -0.282],
    ],
    0.017,
    0.044,
  )
  g.loft(
    shade(ash, 1.116),
    [
      [-0.793, 0.012, 0.024, 0.009],
      [-0.738, 0.019, 0.051, 0.007],
      [-0.341, 0.019, 0.057, 0.011],
    ],
    [0, 1.006, -0.289],
  )
  for (let j = 0; j < 3; j++) {
    const fold = stuffed(b, j === 2 ? metal.cord(0x4a4d51) : shade(ash, 0.79 + 0.043 * j), {
      center: [-0.427 + j * 0.019, 0.906 + 0.039 * j, 0.02],
      size: [0.471, 0.054, 0.271],
      quality: [21, 28],
      height(u, v) {
        return 0.009 * Math.sin(4 * u + 1.17 * v) + 0.004 * Math.sin(12 * v)
      },
      dye(u, v) {
        return Math.abs(v) > 0.73 ? 1.14 : 1 - 0.12 * Math.abs(u)
      },
    })
    fold.welt(fold.n / 4, hide, 0.003)
  }
  g.box(spruce, [0.496, 0.818, 0.005], [0.531, 0.044, 0.328], 0.009)
  heel(b)
  if (fine) scuff(g, [0.419, 0.811, 0.169], [0.658, 0.813, 0.169], Z, 0.003, 441)
}

/** Pressurised single-column steam buck. Condensate enters the foot
 * tank through the side hose. A separate plenum heats the perforated top. */
export function buck(b: Bench) {
  const { g, n, fine, tube } = b
  g.loft(
    blue,
    [
      [0, 0.292, 0.324, 0.114],
      [0.079, 0.364, 0.363, 0.113],
      [0.123, 0.247, 0.311, 0.086],
      [0.172, 0.19, 0.222, 0.081],
    ],
    [0, 0, -0.016],
    vertical,
  )
  g.loft(
    ink,
    [
      [0.108, 0.206, 0.244, 0.054],
      [0.268, 0.129, 0.204, 0.04],
      [0.587, 0.144, 0.237, 0.071],
      [0.714, 0.354, 0.277, 0.069],
    ],
    [0, 0, -0.017],
    vertical,
  )
  for (const s of sides) {
    g.box(gun, [0.162 * s, 0.389, -0.021], [0.073, 0.402, 0.371], 0.026)
    for (let j = 0; j < 7; j++)
      g.box(zinc, [0.192 * s, 0.232 + j * 0.052, -0.018], [0.041, 0.024, 0.281], 0.006)
    tube(
      tin,
      [
        [s * 0.139, 0.081, 0.254],
        [s * 0.229, 0.159, 0.225],
        [s * 0.231, 0.609, 0.241],
        [s * 0.356, 0.78, 0.181],
      ],
      0.022,
      0.067,
    )
    union(b, [s * 0.23, 0.337, 0.238], Y, 0.023)
  }
  const face: V = [0.008, 0.421, 0.174]
  flap(b, blue, face, 0.316, 0.381, 0.08, 0.031)
  gauge(b, add(face, [0, 0.06, 0.08]), 0.101, 0.731)
  stencil(b, 'STEAM', add(face, [0, -0.112, 0.08]), front, 0.038, bone)
  g.loft(
    blue,
    [
      [-0.737, 0.051, 0.254, 0.031],
      [-0.599, 0.094, 0.292, 0.057],
      [0.278, 0.101, 0.301, 0.067],
      [0.742, 0.057, 0.201, 0.031],
    ],
    [0, 0.739, 0],
  )
  g.box(ink, [-0.143, 0.748, 0.289], [0.761, 0.107, 0.047], 0.008)
  for (let i = -4; i <= 4; i++)
    g.box(gun, [-0.138 + i * 0.074, 0.747, 0.315], [0.054, 0.067, 0.016], 0.004)
  g.box(oxide, [-0.443, 0.744, 0.319], [0.046, 0.041, 0.023], 0.004)
  g.loft(
    gun,
    [
      [-0.778, 0.022, 0.244, 0.012],
      [-0.664, 0.028, 0.316, 0.017],
      [0.203, 0.028, 0.321, 0.017],
      [0.278, 0.024, 0.243, 0.017],
    ],
    [0, 0.85, 0],
  )
  for (let i = 0; i < 12; i++) {
    const x = -0.622 + i * 0.069
    g.box(ink, [x, 0.878, -0.007], [0.046, 0.014, 0.557], 0.005)
    for (let j = -4; j <= 4; j++)
      g.box(metal.grit(0x848784), [x, 0.8825, j * 0.058], [0.038, 0.018, 0.033], 0.006)
  }
  const path = bezier(
    [-0.112, 0.247, -0.127],
    [-0.88, 0.082, -0.121],
    [-0.612, 0.633, -0.328],
    [-0.486, 0.771, -0.176],
    fine ? 28 : 9,
  )
  strand(g, oil, path, 0.036, n)
  for (const x of [-0.164, -0.457]) g.box(zinc, [x, 0.703, -0.224], [0.116, 0.163, 0.109], 0.012)
  g.box(gun, [0.517, 0.804, 0.049], [0.459, 0.073, 0.37], 0.012)
  heel(b)
  if (fine) weep(g, add(face, [0.124, 0.132, 0.08]), [0.003, -0.16, 0], Z, 0.017, 482)
}

/** A rocking foot stirrup tensions the stretched press cover. The pot
 * counterweight also forms the bearing housing for the long crease roll. */
export function mangle(b: Bench) {
  const { g, n, fine, tube } = b
  const c: V = [0.093, 0, -0.044]
  g.turn(
    ironstone,
    c,
    [
      [0, 0],
      [0, 0.215],
      [0.026, 0.276],
      [0.084, 0.278],
      [0.163, 0.221],
      [0.287, 0.212],
      [0.483, 0.273],
      [0.554, 0.304],
      [0.617, 0.282],
      [0.669, 0.183],
      [0.696, 0.163],
      [0.703, 0],
    ],
    n + 4,
    vertical,
  )
  g.band(hide, c, 0.482, 0.538, 0.297, 0.256, 0.007, n + 4, vertical)
  g.band(gun, c, 0.566, 0.631, 0.302, 0.237, 0.006, n + 4, vertical)
  g.band(ink, c, 0.651, 0.762, 0.217, 0, 0.009, n, vertical)
  g.box(gun, [0.084, 0.764, -0.014], [1.152, 0.078, 0.287], 0.008)
  for (const s of sides) {
    const z = 0.206 * s
    g.beam(iron, [0.113, 0.619, z], [-0.701, 0.812, z], 0.061, 0.063, 0.009)
    g.box(ink, [-0.209, 0.797, z], [1.068, 0.048, 0.062], 0.006)
    g.beam(gun, [0.059, 0.533, z], [-0.492, 0.128, z], 0.041, 0.039, 0.006)
    g.band(gun, [0.063, 0.539, z + s * 0.038], -0.061, 0.061, 0.061, 0, 0.005, n, front)
    screw(b, [0.063, 0.539, z + s * 0.099], mul(Z, s), 0.022)
    g.box(ink, [-0.709, 0.876, z], [0.036, 0.184, 0.064], 0.006)
  }
  g.box(pine, [-0.495, 0.132, 0.026], [0.156, 0.052, 0.533], 0.009, roll(0.079))
  for (let j = -2; j <= 2; j++)
    g.box(ink, [-0.493 + j * 0.026, 0.163, 0.021], [0.012, 0.019, 0.347], 0.003, roll(0.079))
  web(b, metal.cord(0x846749), -0.219, 1.021, 0.028, [
    [0.788, -0.179],
    [0.864, -0.229],
    [0.893, 0.203],
    [0.832, 0.227],
    [0.774, 0.161],
  ])
  for (const x of [-0.556, -0.217, 0.161]) {
    web(b, hide, x, 0.061, 0.009, [
      [0.78, -0.194],
      [0.87, -0.229],
      [0.9, 0.202],
      [0.813, 0.22],
      [0.795, 0.172],
    ])
    g.box(ink, [x, 0.814, 0.216], [0.084, 0.069, 0.022], 0.006)
    screw(b, [x, 0.815, 0.227], Z, 0.008)
  }
  for (let i = 0; i < 7; i++)
    g.box(ironstone, [0.18, 0.253 + i * 0.028, 0.153], [0.156, 0.017, 0.061], 0.003)
  const rollAt: V = [-0.699, 0.948, 0]
  g.band(pine, rollAt, -0.211, 0.216, 0.069, 0, 0.005, n + 4, front)
  for (const s of sides) {
    g.band(iron, rollAt, s * 0.216 - 0.029, s * 0.216 + 0.029, 0.079, 0.039, 0.005, n + 4, front)
    g.band(ink, rollAt, s * 0.219 - 0.044, s * 0.219 + 0.043, 0.044, 0, 0.004, n, front)
  }
  tube(
    iron,
    [
      [-0.698, 0.948, 0.226],
      [-0.698, 0.948, 0.308],
      [-0.617, 0.84, 0.328],
      [-0.617, 0.84, 0.392],
    ],
    0.013,
    0.022,
  )
  g.pipe(hide, [-0.617, 0.84, 0.341], [-0.617, 0.84, 0.411], 0.019, n)
  g.box(gun, [0.502, 0.804, 0.022], [0.496, 0.063, 0.221], 0.01)
  g.pipe(copper, [0.392, 0.783, 0.054], [0.191, 0.647, 0.042], 0.024, n)
  wipe(b, [0.083, 0.819, 0.213], 0.319, 0.296, ash)
  heel(b)
  if (fine) rub(b, [0.49, 0.799, 0.1325], 0.156, 78)
}
