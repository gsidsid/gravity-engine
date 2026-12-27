import { X, Y, Z, add, mul, roll, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { front, lateral, shade, sides, tau, vertical } from '../form.ts'
import {
  bronze,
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
import { block, blue, flap, ironstone, pine, rub, spruce, wick, zinc, type Bench } from './trim.ts'

const cold = metal.grit(0x46504f)

/** Steam-return panel. The narrow voids pass through the cast sections.
 * Join them with thick nipples on two mains and an exposed drain return. */
export function steamBank(b: Bench) {
  const { g, n, tube, fine } = b
  block(b, ink, 0, 0.544, -0.285, -0.189, 1.16, 0.171, 0.024)
  for (const s of sides) {
    const x = s * 0.412
    g.box(gun, [x, 0.537, -0.203], [0.116, 0.806, 0.092], 0.012)
    for (const y of [0.206, 0.877]) {
      g.box(iron, [x, y, -0.128], [0.134, 0.147, 0.276], 0.009)
      screw(b, [x, y, 0.01], Z, 0.024)
    }
    const y = 0.55 + 0.342 * s
    g.pipe(gun, [-0.62, y, 0.004], [0.614, y, 0.004], 0.065, n)
    for (let j = -5; j <= 5; j++)
      g.band(iron, [0.097 * j, y, 0.004], -0.034, 0.028, 0.082, 0.061, 0.005, n, lateral)
  }
  for (let i = -5; i <= 5; i++) {
    const x = 0.097 * i
    const stock = shade(i === 4 ? spruce : cold, 0.901 + 0.09 * Math.sin(i * 0.927))
    for (const s of sides) {
      const z = 0.004 + s * 0.079
      g.loft(
        stock,
        [
          [0.119, 0.022, 0.025, 0.019],
          [0.153, 0.041, 0.061, 0.036],
          [0.241, 0.041, 0.073, 0.034],
          [0.322, 0.034, 0.044, 0.028],
          [0.77, 0.033, 0.043, 0.027],
          [0.853, 0.042, 0.077, 0.034],
          [0.945, 0.039, 0.071, 0.027],
          [0.978, 0.021, 0.043, 0.016],
        ],
        [x, 0, z],
        vertical,
      )
      g.box(gun, [x, 0.56, z + 0.042 * s], [0.021, 0.463, 0.019], 0.004)
    }
    for (const y of [0.178, 0.943]) g.box(stock, [x, y, 0.004], [0.076, 0.083, 0.257], 0.019)
    if (fine && i % 2) scuff(g, [x, 0.39, 0.1345], [x + 0.004, 0.662, 0.1345], Z, 0.006, 241 + i)
  }
  tube(
    copper,
    [
      [-0.548, 0.208, 0],
      [-0.681, 0.208, 0],
      [-0.676, 0.068, 0.024],
      [0.676, 0.068, 0.024],
      [0.679, 0.887, 0.024],
      [0.578, 0.892, 0.004],
    ],
    0.029,
    0.056,
  )
  union(b, [0.676, 0.674, 0.024], Y, 0.028)
  union(b, [-0.437, 0.068, 0.024], X, 0.028)
  const valve: V = [0.629, 0.875, 0.027]
  g.band(bronze, valve, -0.128, 0.084, 0.063, 0, 0.005, n, vertical)
  g.band(ink, valve, 0.073, 0.134, 0.031, 0, 0.003, n, vertical)
  g.band(oxide, valve, 0.129, 0.153, 0.119, 0.094, 0.005, n + 4, vertical)
  for (let j = 0; j < 3; j++) {
    const a = (tau * j) / 3
    g.pipe(
      gun,
      add(valve, [0, 0.133, 0]),
      add(valve, [0.108 * Math.sin(a), 0.147, 0.108 * Math.cos(a)]),
      0.012,
      n,
    )
  }
  screw(b, add(valve, [0, 0.135, 0]), Y, 0.021)
  g.box(ink, [-0.589, 0.941, 0.06], [0.109, 0.093, 0.131], 0.008)
  g.band(iron, [-0.592, 0.941, 0.12], -0.017, 0.047, 0.034, 0, 0.003, n, front)
  g.box(tin, [-0.592, 0.941, 0.171], [0.09, 0.019, 0.014], 0.003)
  gauge(b, [0.641, 0.343, 0.047], 0.106, -0.76)
}

/** A ceramic radiant apron tilted down over a separate circulation
 * booster. The end caps protect hot tile edges from sliding cargo. */
export function tile(b: Bench) {
  const { g, n, fine, tube } = b
  block(b, ink, 0, 0.56, -0.285, -0.098, 1.09, 0.397, 0.071)
  g.loft(
    blue,
    [
      [-0.644, 0.251, 0.127, 0.071],
      [-0.41, 0.38, 0.144, 0.086],
      [0.397, 0.396, 0.132, 0.086],
      [0.693, 0.287, 0.116, 0.061],
    ],
    [0, 0.641, -0.036],
  )
  const tilt = 0.193,
    ax = roll(tilt),
    sin = Math.sin(tilt),
    cos = Math.cos(tilt)
  const point = (x: number, y: number, z: number): V => [
    x,
    0.68 + y * cos - z * sin,
    0.049 + y * sin + z * cos,
  ]
  g.box(gun, point(0, 0, 0), [1.368, 0.61, 0.158], 0.034, ax)
  g.box(oil, point(0, 0, 0.066), [1.31, 0.518, 0.067], 0.023, ax)
  const radiant = metal.ceramic(0xa09481)
  for (let j = -3; j <= 3; j++)
    for (let k = -1; k <= 1; k++) {
      const x = j * 0.175,
        y = k * 0.155
      g.box(
        shade(radiant, 0.86 + 0.106 * Math.cos(j + k)),
        point(x, y, 0.094),
        [0.164, 0.144, 0.048],
        0.011,
        ax,
      )
      for (let i = -2; i <= 2; i++)
        g.box(
          i === 1 && k === 0 ? wick : ink,
          point(x, y + i * 0.022, 0.118),
          [0.13, 0.009, 0.009],
          0.002,
          ax,
        )
    }
  for (const s of sides) {
    const x = 0.668 * s
    g.box(blue, point(x, 0, 0.021), [0.092, 0.648, 0.204], 0.026, ax)
    for (const y of [-0.246, 0.231]) screw(b, point(x, y, 0.123), ax[2], 0.019)
    tube(
      gun,
      [
        [x, 0.432, -0.037],
        [s * 0.733, 0.301, -0.096],
        [s * 0.665, 0.221, -0.154],
        [s * 0.359, 0.23, -0.16],
      ],
      0.021,
      0.049,
    )
  }
  block(b, gun, 0.129, 0.239, -0.17, 0.146, 0.989, 0.271, 0.081)
  flap(b, ink, [0.195, 0.251, 0.118], 0.779, 0.191, 0.052, 0.019)
  for (let i = 0; i < 14; i++)
    g.box(zinc, [-0.136 + 0.05 * i, 0.251, 0.17], [0.027, 0.143, 0.081], 0.006)
  g.box(blue, [-0.302, 0.236, 0.124], [0.172, 0.161, 0.147], 0.016)
  stencil(b, 'HEAT', [-0.302, 0.262, 0.1975], front, 0.031, tin)
  g.box(oxide, [-0.303, 0.214, 0.198], [0.091, 0.026, 0.009], 0.003)
  if (fine) rub(b, [-0.287, 0.181, 0.1975], 0.083, 18)
  g.band(ink, [-0.611, 0.313, -0.105], -0.047, 0.047, 0.031, 0, 0.003, n, vertical)
}

/** Masonry storage core with radial brick fins on the shaft. Close
 * the fold-out reflector with a hand lever at the cool end. */
export function store(b: Bench) {
  const { g, n, fine, tube } = b
  block(b, ironstone, 0, 0.544, -0.285, -0.157, 1.209, 0.313, 0.046)
  const c: V = [0, 0.61, 0.004]
  g.band(ink, c, -0.658, 0.69, 0.122, 0, 0.011, n + 5, lateral)
  for (let j = 0; j < 15; j++) {
    const a = (tau * j) / 15
    const frame = roll(a)
    const radial = (d: number) => add(c, mul(frame[1], d))
    g.box(j % 3 ? ironstone : metal.grit(0x85573b), radial(0.164), [1.126, 0.111, 0.055], 0.009, frame)
    g.box(gun, radial(0.226), [1.037, 0.022, 0.043], 0.004, frame)
  }
  for (const s of sides) {
    const x = s * 0.553
    g.band(gun, add(c, [x, 0, 0]), -0.041, 0.041, 0.256, 0.111, 0.008, n + 6, lateral)
    g.band(ink, add(c, [x + 0.026 * s, 0, 0]), -0.024, 0.024, 0.264, 0.251, 0.003, n + 6, lateral)
    g.beam(gun, [s * 0.493, 0.628, -0.164], [s * 0.619, 0.204, -0.182], 0.107, 0.09, 0.007)
    g.box(iron, [s * 0.619, 0.223, -0.156], [0.116, 0.194, 0.14], 0.017)
    screw(b, [s * 0.619, 0.223, -0.086], Z, 0.023)
    g.pipe(tin, [s * 0.529, 0.295, 0.117], [s * 0.579, 0.217, -0.113], 0.022, n)
  }
  web(b, metal.satin(0x75604a), 0, 1.344, 0.022, [
    [0.413, -0.11],
    [0.248, -0.073],
    [0.194, 0.095],
    [0.263, 0.167],
    [0.301, 0.156],
  ])
  for (const x of [-0.526, -0.063, 0.48])
    web(b, gun, x, 0.045, 0.016, [
      [0.41, -0.121],
      [0.24, -0.084],
      [0.174, 0.087],
      [0.253, 0.181],
      [0.309, 0.172],
    ])
  // A sliding band couples the damper shaft to the rotating screen.
  const q: V = [-0.197, 0.61, 0.004]
  g.band(gun, q, -0.044, 0.064, 0.247, 0.212, 0.006, n + 8, lateral)
  for (const s of sides) {
    g.band(ink, q, -0.009 + s * 0.036, 0.009 + s * 0.036, 0.25, 0.24, 0.002, n + 8, lateral)
    const lock: V = [0.556 * s, 0.613, 0.233]
    g.box(iron, lock, [0.109, 0.134, 0.057], 0.008)
    screw(b, add(lock, [0, 0, 0.0285]), Z, 0.019)
  }
  g.band(zinc, q, -0.013, 0.012, 0.253, 0.238, 0.002, n + 8, lateral)
  g.pipe(gun, [-0.211, 0.338, 0.163], [0.651, 0.338, 0.163], 0.023, n)
  g.box(ink, [-0.182, 0.394, 0.151], [0.062, 0.173, 0.056], 0.008)
  g.beam(zinc, [0.651, 0.339, 0.163], [0.667, 0.583, 0.056], 0.028, 0.027, 0.004)
  for (let j = 0; j < 9; j++)
    g.band(copper, [0.369 + j * 0.022, 0.338, 0.163], -0.004, 0.004, 0.031, 0.021, 0.001, n, lateral)
  g.band(gun, [0.669, 0.61, 0.004], -0.024, 0.043, 0.116, 0, 0.012, n, lateral)
  g.beam(ink, [0.709, 0.618, 0.002], [0.71, 0.903, 0.123], 0.052, 0.052, 0.007)
  g.pipe(hide, [0.709, 0.853, 0.102], [0.706, 1.031, 0.173], 0.033, n)
  tube(
    copper,
    [
      [-0.588, 0.672, 0.021],
      [-0.694, 0.688, 0.031],
      [-0.701, 0.34, 0.013],
      [-0.61, 0.245, -0.117],
    ],
    0.021,
    0.041,
  )
  const p: V = [-0.084, 0.266, 0.143]
  g.box(ink, p, [0.267, 0.13, 0.053], 0.011)
  flap(b, pine, add(p, [0, 0, 0.021]), 0.221, 0.088, 0.018, 0.011)
  stencil(b, 'VI', add(p, [0, 0, 0.039]), front, 0.047, ink)
  if (fine) weep(g, add(p, [0.052, 0.018, 0.039]), [0.003, -0.036, 0], Z, 0.005, 404)
}
