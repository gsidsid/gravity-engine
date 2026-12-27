import { X, Z, add, along, mul, sub, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { front, lateral, shade, sides, strand, tau, vertical } from '../form.ts'
import { cast } from '../mineral.ts'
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
} from '../household/hardware.ts'
import { scuff, weep } from '../wear.ts'
import {
  block,
  blue,
  flap,
  ironstone,
  paper,
  pine,
  rub,
  spruce,
  ticket,
  timber,
  wick,
  zinc,
  type Bench,
} from './trim.ts'

export const lamp: V = [-0.59, 0.785, 0.046]
export const adder: V = [0.009, 0.785, 0.075]
export const pocket: V = [0.615, 0.785, 0.067]
const fibre = metal.grit(0x726953)
const aged = metal.enamel(0x443833)

/** Post and chain on a pin-ended drop leaf. Form each alternating link
 * in its own plane. The end links pass through actual clevis pins. */
function chain(b: Bench, s: number) {
  const { g, fine, n } = b
  const a: V = [s * 0.876, 1.266, -0.307],
    z: V = [s * 0.876, 0.744, 0.328]
  const length = Math.hypot(...sub(z, a)),
    axis = along(a, z)
  const count = 18,
    step = length / count
  if (fine)
    for (let j = 0; j <= count; j++) {
      const p = add(a, mul(axis[0], step * j))
      const around = j % 2 ? axis[1] : axis[2]
      const pts = Array.from({ length: 21 }, (_, i) => {
        const t = (tau * i) / 20
        return add(add(p, mul(axis[0], step * 0.584 * Math.cos(t))), mul(around, 0.014 * Math.sin(t)))
      })
      strand(g, iron, pts, 0.004, 7)
    }
  else {
    g.pipe(gun, a, z, 0.009, n)
    for (let j = 1; j < count; j += 2)
      g.band(tin, a, step * j - 0.013, step * j + 0.014, 0.014, 0.006, 0.001, n, axis)
  }
  for (const p of [a, z]) {
    g.box(gun, add(p, [-s * 0.037, 0, 0]), [0.072, 0.061, 0.076], 0.005)
    g.band(bronze, p, -0.038, 0.038, 0.015, 0, 0.003, n, lateral)
    screw(b, add(p, [s * 0.038, 0, 0]), mul(X, s), 0.009)
  }
}

export function dropLeaf(b: Bench) {
  const { g, n, fine } = b
  g.box(ink, [0, 0.043, -0.346], [1.711, 0.086, 0.163], 0.012)
  block(b, spruce, 0, 0.734, -0.483, -0.357, 1.739, 1.348, 0.054)
  for (const s of sides) {
    const x = s * 0.787
    g.box(gun, [x, 0.394, -0.046], [0.11, 0.731, 0.147], 0.009)
    g.box(ink, [x, 0.052, 0.014], [0.136, 0.094, 0.827], 0.012)
    g.beam(iron, [x, 0.098, 0.321], [x, 0.684, -0.413], 0.064, 0.077, 0.011)
    g.box(ink, [x, 0.859, -0.386], [0.122, 1.129, 0.173], 0.011)
    g.box(pine, [x, 0.273, -0.059], [0.167, 0.16, 0.184], 0.011)
    g.band(tin, [x, 0.273, 0.041], -0.026, 0.046, 0.057, 0, 0.005, n, front)
    screw(b, [x, 0.273, 0.087], Z, 0.019)
    chain(b, s)
  }
  // The top bearing is one plane across the laminated writing surface.
  g.box(ink, [0, 0.721, 0.058], [1.736, 0.059, 0.802], 0.007)
  g.box(shade(pine, 0.84), [0, 0.759, 0.069], [1.713, 0.052, 0.787], 0.007)
  g.box(iron, [0.003, 0.754, 0.463], [1.62, 0.047, 0.017], 0.004)
  for (const s of sides) {
    g.box(spruce, [s * 0.416, 0.636, 0.061], [0.781, 0.156, 0.659], 0.011)
    flap(b, gun, [s * 0.416, 0.64, 0.378], 0.751, 0.143, 0.032, 0.011)
    flap(b, pine, [s * 0.416, 0.64, 0.407], 0.693, 0.107, 0.022, 0.008)
    g.box(ink, [s * 0.416, 0.643, 0.432], [0.214, 0.051, 0.026], 0.007)
    for (const t of sides) screw(b, [s * 0.416 + t * 0.296, 0.641, 0.429], Z, 0.009)
  }
  // An occupied rack shows uneven stacks of tickets, a loose receipt
  // and a worn return lip at the place most often handled.
  for (let i = 0; i < 5; i++) {
    const x = -0.573 + 0.282 * i
    const p: V = [x, 1.143, -0.341]
    timber(b, p, 0.264, 0.447, 0.026, i + 19)
    web(b, ink, x, 0.249, 0.013, [
      [1.176, -0.346],
      [0.962, -0.339],
      [0.971, -0.213],
      [1.051, -0.207],
    ])
    for (let j = 0; j < 3 + (i % 3); j++) {
      const h = 0.165 + 0.123 * hash(j, i, 117)
      const q: V = [x + 0.027 * (hash(j, i) - 0.5), 0.963 + 0.5 * h, -0.307 + j * 0.017]
      g.box(
        j === 1 ? fibre : shade(paper, 0.792 + 0.187 * hash(i, j)),
        q,
        [0.209 - 0.007 * j, h, 0.013],
        0.002,
      )
      if (fine)
        for (let k = 0; k < 3; k++)
          g.box(ink, add(q, [0.021 * k, h * 0.37 - 0.014 * k, 0.0065]), [
            0.079 - 0.017 * k,
            0.003,
            0.001,
          ])
    }
    flap(b, bronze, [x, 1.013, -0.204], 0.121, 0.046, 0.009, 0.006)
    stencil(b, ['01', '02', '03', '04', '05'][i], [x, 1.013, -0.195], front, 0.024, ink)
  }
  ticket(b, [0.281, 1.019, -0.195], 0.162, 0.19, 231)
  g.box(pine, [0, 1.387, -0.336], [1.593, 0.049, 0.249], 0.007)
  g.box(gun, [0, 1.366, -0.243], [1.591, 0.044, 0.073], 0.005)
  g.box(wick, [0, 1.35, -0.206], [1.428, 0.015, 0.009], 0.002)
  if (fine) scuff(g, [0.115, 0.766, 0.4715], [0.614, 0.76, 0.4715], Z, 0.006, 18)
}

/** Warm knee recess under a deep convex edge. The insulated screen
 * behind the work surface acts as a heated map drawer and line warmer. */
export function scriptor(b: Bench) {
  const { g, n, fine, tube } = b
  const shell = metal.enamel(0x64747c)
  g.loft(
    ink,
    [
      [0, 0.563, 0.138, 0.043],
      [0.042, 0.649, 0.143, 0.049],
      [0.191, 0.627, 0.107, 0.061],
    ],
    [0, 0, -0.348],
    vertical,
  )
  g.loft(
    blue,
    [
      [0.11, 0.64, 0.114, 0.047],
      [0.417, 0.707, 0.143, 0.077],
      [0.711, 0.791, 0.143, 0.069],
    ],
    [0, 0, -0.329],
    vertical,
  )
  for (const s of sides) {
    const x = s * 0.614
    g.loft(
      shell,
      [
        [0.011, 0.224, 0.323, 0.147],
        [0.106, 0.198, 0.38, 0.147],
        [0.309, 0.088, 0.194, 0.073, 0, 0.078],
        [0.609, 0.142, 0.266, 0.093, 0.032 * s, 0.057],
        [0.698, 0.211, 0.353, 0.12],
      ],
      [x, 0, -0.041],
      vertical,
    )
    for (const y of [0.174, 0.481]) {
      g.box(ink, [x, y, 0.039], [0.184, 0.071, 0.264], 0.013)
      g.box(gun, [x, y, 0.159], [0.164, 0.053, 0.092], 0.013)
      screw(b, [x, y, 0.205], Z, 0.015)
    }
    tube(
      gun,
      [
        [x, 0.097, -0.172],
        [x, 0.613, 0.171],
        [x, 0.697, 0.214],
      ],
      0.036,
      0.141,
    )
    g.box(oil, [s * 0.659, 0.033, 0.197], [0.25, 0.066, 0.257], 0.018)
  }
  for (let j = -5; j <= 5; j++) {
    const x = j * 0.077
    g.box(gun, [x, 0.435, -0.164], [0.048, 0.351, 0.101], 0.009)
    g.box(j === 2 ? wick : ink, [x, 0.438, -0.108], [0.021, 0.221, 0.024], 0.003)
  }
  g.loft(
    blue,
    [
      [0.542, 0.708, 0.269, 0.121],
      [0.636, 0.848, 0.389, 0.104],
      [0.737, 0.892, 0.432, 0.113],
    ],
    [0, 0, 0.021],
    vertical,
  )
  g.loft(
    zinc,
    [
      [0.715, 0.891, 0.423, 0.092],
      [0.769, 0.903, 0.431, 0.087],
      [0.785, 0.882, 0.413, 0.077],
    ],
    [0, 0, 0.021],
    vertical,
  )
  block(b, ink, 0.047, 0.662, 0.368, 0.461, 0.889, 0.143, 0.049)
  flap(b, shell, [0.048, 0.662, 0.449], 0.792, 0.104, 0.021, 0.028)
  for (const s of sides) screw(b, [0.049 + s * 0.336, 0.662, 0.47], Z, 0.011)
  g.box(ink, [0.043, 0.67, 0.469], [0.297, 0.044, 0.023], 0.008)
  g.box(iron, [0.044, 0.666, 0.481], [0.261, 0.031, 0.016], 0.004)
  // Rolled chart and pressure bar above a heated drawer.
  block(b, ink, 0.27, 0.941, -0.466, -0.261, 1.051, 0.486, 0.073)
  block(b, blue, 0.257, 0.963, -0.291, -0.218, 1.008, 0.371, 0.045)
  for (let j = 0; j < 4; j++) {
    const y = 0.849 + j * 0.078
    g.box(gun, [0.266, y, -0.211], [0.91, 0.069, 0.062], 0.008)
    g.box(j === 1 ? oxide : tin, [0.413, y, -0.181], [0.17, 0.03, 0.031], 0.005)
    stencil(b, ['12', '9', '1', '4'][j], [-0.021, y, -0.18], front, 0.031, bone)
  }
  const p: V = [0.315, 1.2, -0.334]
  g.band(paper, p, -0.388, 0.39, 0.069, 0.033, 0.003, n + 8, lateral)
  g.band(iron, p, -0.451, 0.452, 0.031, 0, 0.004, n, lateral)
  for (const s of sides) {
    const x = 0.316 + 0.411 * s
    g.box(shell, [x, 1.141, -0.342], [0.067, 0.246, 0.111], 0.019)
    screw(b, [x, 1.212, -0.2865], Z, 0.011)
    g.band(hide, p, s * 0.248 - 0.017, s * 0.248 + 0.017, 0.072, 0.065, 0.002, n + 4, lateral)
  }
  // The thermal circuit turns up through the bent desk pedestal. The
  // flow tabs remain below the writing plane and clear of the knee box.
  for (const s of sides) {
    const x = s * 0.673
    g.box(ink, [x, 0.442, 0.17], [0.132, 0.408, 0.107], 0.019)
    for (let j = 0; j < 5; j++) g.box(gun, [x, 0.291 + j * 0.061, 0.225], [0.107, 0.039, 0.028], 0.006)
    tube(
      zinc,
      [
        [x, 0.615, 0.126],
        [s * 0.771, 0.439, 0.184],
        [s * 0.764, 0.133, 0.204],
        [s * 0.676, 0.093, 0.166],
      ],
      0.017,
      0.067,
    )
    g.band(gun, [s * 0.769, 0.332, 0.188], -0.034, 0.028, 0.032, 0.013, 0.004, n, [[0, 1, 0], Z, X])
    g.box(blue, [s * 0.581, 0.671, 0.381], [0.203, 0.101, 0.079], 0.011)
    for (const t of sides) screw(b, [s * 0.581 + t * 0.064, 0.672, 0.4205], Z, 0.009)
  }
  g.box(gun, [-0.528, 0.936, -0.347], [0.334, 0.379, 0.164], 0.032)
  for (let j = 0; j < 8; j++)
    g.box(ink, [-0.522, 0.822 + j * 0.034, -0.248], [0.263, 0.021, 0.074], 0.004)
  g.box(blue, [-0.514, 1.14, -0.346], [0.386, 0.058, 0.204], 0.006)
  g.box(wick, [-0.514, 1.143, -0.242], [0.198, 0.014, 0.019], 0.003)
  if (fine) rub(b, [0.106, 0.667, 0.489], 0.128, 94)
}

/** Shear pins hold a recycled slab on two braced stone trestles. The
 * ledger roll unwinds through a brass brake bar behind the writing area. */
export function tally(b: Bench) {
  const { g, n, fine, tube } = b
  cast(g, ironstone, [0, 0.114, -0.231], front, 1.194, 0.228, 0.241, fine, {
    lot: 63,
    batter: [0.11, 0.069],
    ties: [2, 1],
  })
  for (const s of sides) {
    const x = s * 0.583
    for (const t of sides) {
      g.beam(
        aged,
        [x + s * 0.169, 0.042, t * 0.29],
        [x - s * 0.087, 0.713, t * 0.183],
        0.108,
        0.097,
        0.009,
      )
      g.box(ink, [x + s * 0.158, 0.042, t * 0.296], [0.209, 0.084, 0.184], 0.014)
      g.beam(
        gun,
        [x + s * 0.136, 0.097, t * 0.271],
        [x - s * 0.113, 0.613, -t * 0.174],
        0.053,
        0.054,
        0.009,
      )
    }
    g.box(pine, [x, 0.428, 0], [0.173, 0.108, 0.552], 0.013)
    g.band(ink, [x, 0.428, 0], -0.329, 0.33, 0.058, 0, 0.004, n, front)
    g.band(bronze, [x, 0.428, 0], 0.303, 0.356, 0.045, 0, 0.003, n, front)
    screw(b, [x, 0.428, 0.356], Z, 0.021)
    g.box(hide, [x, 0.71, -0.03], [0.306, 0.079, 0.808], 0.008)
  }
  g.box(aged, [0, 0.748, 0.023], [1.801, 0.074, 0.884], 0.009)
  g.box(ink, [0.028, 0.731, 0.468], [1.686, 0.066, 0.014], 0.004)
  for (const x of [-0.76, -0.316, 0.327, 0.726]) {
    g.box(iron, [x, 0.729, 0.465], [0.091, 0.117, 0.032], 0.006)
    screw(b, [x, 0.728, 0.481], Z, 0.013)
  }
  // The floor rail is tied through each trestle by a shoe and two pins.
  for (const s of sides) {
    g.box(ink, [0.577 * s, 0.163, -0.301], [0.347, 0.097, 0.146], 0.012)
    g.beam(iron, [0.467 * s, 0.191, -0.307], [0.246 * s, 0.706, -0.267], 0.049, 0.054, 0.006)
    g.box(gun, [0.473 * s, 0.172, -0.236], [0.116, 0.091, 0.049], 0.005)
    screw(b, [0.473 * s, 0.172, -0.2115], Z, 0.014)
    g.beam(hide, [0.43 * s, 0.196, -0.302], [0.697 * s, 0.613, 0.097], 0.061, 0.033, 0.007)
  }
  g.box(pine, [-0.012, 0.68, 0.049], [0.701, 0.093, 0.658], 0.009)
  flap(b, aged, [-0.012, 0.674, 0.367], 0.674, 0.092, 0.049, 0.013)
  web(b, hide, -0.112, 0.069, 0.011, [
    [0.657, 0.421],
    [0.596, 0.432],
    [0.6, 0.385],
    [0.678, 0.372],
  ])
  for (const x of [-0.146, -0.08]) screw(b, [x, 0.675, 0.416], Z, 0.008)
  stencil(b, '09', [0.138, 0.681, 0.416], front, 0.047, bone)
  const p: V = [-0.287, 0.89, -0.271]
  g.band(paper, p, -0.483, 0.481, 0.094, 0.042, 0.006, n + 4, lateral)
  g.band(ink, p, -0.556, 0.543, 0.037, 0, 0.003, n, lateral)
  for (const s of sides) {
    const x = -0.291 + 0.491 * s
    g.box(gun, [x, 0.864, -0.28], [0.042, 0.187, 0.114], 0.008)
    g.band(bronze, [x, 0.89, -0.271], -0.026, 0.026, 0.069, 0.029, 0.003, n, lateral)
    g.band(hide, p, s * 0.332 - 0.026, s * 0.332 + 0.022, 0.099, 0.086, 0.003, n + 4, lateral)
  }
  tube(
    zinc,
    [
      [-0.44, 0.757, -0.229],
      [-0.44, 0.983, -0.191],
      [0.015, 0.98, -0.191],
      [0.015, 0.759, -0.212],
    ],
    0.011,
    0.036,
  )
  g.box(gun, [0.539, 0.855, -0.304], [0.459, 0.179, 0.207], 0.021)
  g.box(ink, [0.539, 0.932, -0.304], [0.422, 0.062, 0.171], 0.009)
  for (let i = 0; i < 5; i++)
    g.box(ironstone, [0.367 + i * 0.086, 0.876, -0.194], [0.047, 0.083, 0.045], 0.007)
  if (fine) weep(g, [0.724, 0.746, 0.481], [0.006, -0.061, 0], Z, 0.009)
}
