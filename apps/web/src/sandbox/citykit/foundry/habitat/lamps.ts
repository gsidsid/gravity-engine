import { X, Y, Z, add, along, mul, sub, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { bezier, front, lateral, sides, strand, tau, vertical } from '../form.ts'
import {
  bronze,
  copper,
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
import { scuff } from '../wear.ts'
import { blue, flap, ironstone, pine, rub, spruce, wick, zinc, type Bench } from './trim.ts'

/** A pin-ended pull spring. The coil follows the actual bracket axis. */
function spring(b: Bench, a: V, z: V, r: number, turns: number) {
  const { g, fine } = b,
    frame = along(a, z)
  const count = (fine ? 11 : 6) * turns
  const d = sub(z, a)
  const path = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count,
      k = t * tau * turns
    const radius = r * Math.min(1, 16 * t, 16 * (1 - t))
    return add(
      add(a, mul(d, t)),
      add(mul(frame[1], radius * Math.cos(k)), mul(frame[2], radius * Math.sin(k))),
    )
  })
  strand(g, tin, path, 0.0019, fine ? 7 : 5)
}

export function elbow(b: Bench) {
  const { g, n, fine } = b,
    p: V = [-0.073, 0, -0.037]
  g.turn(
    ink,
    p,
    [
      [0, 0],
      [0, 0.123],
      [0.008, 0.143],
      [0.041, 0.134],
      [0.058, 0.119],
      [0.073, 0.066],
      [0.073, 0],
    ],
    n + 8,
    vertical,
  )
  g.band(spruce, p, 0.039, 0.059, 0.137, 0.088, 0.003, n + 8, vertical)
  g.band(iron, p, 0.043, 0.086, 0.042, 0, 0.003, n, vertical)
  const pins: V[] = [
    [-0.073, 0.096, -0.037],
    [-0.187, 0.401, -0.037],
    [0.094, 0.599, -0.037],
  ]
  for (const q of pins) {
    g.band(gun, q, -0.054, 0.054, 0.031, 0, 0.004, n, front)
    for (const s of sides) screw(b, add(q, [0, 0, s * 0.054]), mul(Z, s), 0.014)
  }
  for (const s of sides) {
    const [a, z, t] = pins.map((q) => add(q, [0, 0, 0.033 * s]))
    g.beam(spruce, a, z, 0.033, 0.019, 0.004)
    g.beam(gun, z, t, 0.033, 0.017, 0.005)
    const hinge = add(z, [0.021, -0.052, 0]),
      seat = add(a, [0.043, 0.04, 0])
    g.beam(ink, add(a, [0, 0.004, 0]), seat, 0.017, 0.013, 0.003)
    g.band(bronze, seat, -0.013, 0.013, 0.013, 0, 0.002, n, front)
    spring(b, seat, hinge, 0.01, 15)
    if (s > 0) {
      const q = add(z, [0.046, 0.034, 0]),
        d = add(t, [-0.06, -0.042, 0])
      g.band(ink, q, -0.017, 0.015, 0.014, 0, 0.002, n, front)
      spring(b, q, d, 0.009, 11)
    }
  }
  const c = pins[2]
  g.turn(
    spruce,
    c,
    [
      [-0.139, 0.139],
      [-0.122, 0.14],
      [-0.087, 0.128],
      [-0.041, 0.073],
      [-0.016, 0.051],
      [0.038, 0.048],
      [0.071, 0.038],
      [0.073, 0],
    ],
    n + 13,
    vertical,
  )
  g.turn(
    zinc,
    c,
    [
      [-0.033, 0.043],
      [-0.09, 0.119],
      [-0.134, 0.134],
      [-0.139, 0.139],
    ],
    n + 13,
    vertical,
  )
  g.band(ink, c, -0.14, -0.125, 0.143, 0.136, 0.002, n + 13, vertical)
  g.band(ink, c, -0.088, 0.02, 0.037, 0, 0.003, n, vertical)
  g.band(wick, c, -0.111, -0.078, 0.089, 0, 0.009, n + 6, vertical)
  g.band(gun, c, 0.062, 0.088, 0.037, 0, 0.004, n, vertical)
  for (let j = 0; j < 6; j++) {
    const a = (tau * j) / 6
    g.pipe(
      ink,
      add(c, [0.048 * Math.sin(a), 0.013, 0.048 * Math.cos(a)]),
      add(c, [0.048 * Math.sin(a), 0.035, 0.048 * Math.cos(a)]),
      0.005,
      6,
    )
  }
  strand(
    g,
    oil,
    bezier(
      [-0.065, 0.054, -0.077],
      [-0.202, 0.142, -0.114],
      [-0.174, 0.484, -0.159],
      [-0.173, 0.417, -0.042],
      fine ? 24 : 8,
    ),
    0.006,
    n,
  )
  strand(
    g,
    oil,
    bezier(
      [-0.183, 0.406, -0.043],
      [-0.151, 0.512, -0.073],
      [0.001, 0.687, -0.103],
      [0.072, 0.676, -0.044],
      fine ? 24 : 8,
    ),
    0.006,
    n,
  )
  g.band(oxide, add(p, [0, 0.058, 0.094]), -0.018, 0.013, 0.019, 0, 0.002, n, vertical)
}

/** Broad heat-spreader under a folded reflector. The cantilever turns
 * light down onto a paper ledger without warming the thermal stylus. */
export function strip(b: Bench) {
  const { g, n, fine } = b
  g.loft(
    blue,
    [
      [0, 0.136, 0.122, 0.043],
      [0.017, 0.155, 0.139, 0.048],
      [0.055, 0.148, 0.131, 0.047],
      [0.072, 0.116, 0.109, 0.032],
    ],
    [0, 0, -0.032],
    vertical,
  )
  g.box(ink, [0, 0.041, -0.102], [0.273, 0.057, 0.147], 0.017)
  for (const s of sides) {
    const x = s * 0.067
    web(b, gun, x, 0.073, 0.022, [
      [0.048, -0.068],
      [0.159, -0.119],
      [0.338, -0.101],
      [0.412, 0.027],
    ])
    web(b, zinc, x, 0.046, 0.018, [
      [0.039, -0.101],
      [0.174, -0.164],
      [0.314, -0.136],
      [0.417, 0.057],
    ])
    for (const y of [0.146, 0.321]) {
      const q: V = [x, y, -0.123]
      g.band(ink, q, -0.053, 0.053, 0.046, 0, 0.005, n, lateral)
      screw(b, add(q, [s * 0.053, 0, 0]), mul(X, s), 0.019)
    }
  }
  for (let j = -4; j <= 4; j++)
    g.box(j === 1 ? oxide : ink, [j * 0.022, 0.066, 0.035], [0.013, 0.023, 0.059], 0.003)
  const p: V = [0, 0.398, 0.052]
  g.loft(
    blue,
    [
      [-0.229, 0.028, 0.078, 0.013],
      [-0.205, 0.046, 0.086, 0.014],
      [0.207, 0.046, 0.086, 0.014],
      [0.234, 0.028, 0.073, 0.009],
    ],
    p,
  )
  g.box(ink, add(p, [0, -0.04, 0.018]), [0.423, 0.039, 0.143], 0.009)
  g.box(wick, add(p, [0, -0.057, 0.016]), [0.391, 0.019, 0.112], 0.006)
  for (let i = -7; i <= 7; i++) {
    g.box(gun, add(p, [0.026 * i, 0.048, -0.011]), [0.012, 0.023, 0.128], 0.002)
    if (fine) g.box(tin, add(p, [0.026 * i, 0.058, -0.011]), [0.009, 0.009, 0.097], 0.001)
  }
  g.box(gun, add(p, [0, 0.009, 0.08]), [0.206, 0.056, 0.021], 0.005)
  stencil(b, '18W', add(p, [-0.027, 0.01, 0.0905]), front, 0.018, zinc)
  for (let j = 0; j < 4; j++)
    g.box(j === 2 ? wick : ink, add(p, [0.024 + j * 0.014, 0.012, 0.091]), [0.007, 0.021, 0.003], 0.001)
  for (const s of sides) {
    screw(b, add(p, [s * 0.092, 0.009, 0.0905]), Z, 0.004)
    const x = 0.178 * s
    for (let j = -1; j <= 1; j++)
      g.box(ink, add(p, [x + 0.019 * j, 0.004, 0.086]), [0.009, 0.047, 0.006], 0.001)
    g.box(gun, [0.093 * s, 0.237, -0.109], [0.033, 0.132, 0.054], 0.005)
    screw(b, [0.093 * s, 0.237, -0.082], Z, 0.007)
  }
  const feed = bezier(
    [0.08, 0.059, -0.124],
    [0.178, 0.144, -0.217],
    [0.13, 0.339, -0.198],
    [0.074, 0.386, 0.007],
    fine ? 19 : 8,
  )
  strand(g, oil, feed, 0.009, n)
  g.box(ink, [0.009, 0.055, 0.083], [0.119, 0.029, 0.036], 0.004)
  g.box(gun, [0.021, 0.051, 0.1], [0.036, 0.014, 0.023], 0.003)
  if (fine) rub(b, add(p, [-0.049, -0.01, 0.0905]), 0.066, 42)
}

/** Needle-regulated oil lamp. A pinched glass throat sits inside the
 * wire harp, with a punched cone, brass wick key and counterbalance. */
export function harp(b: Bench) {
  const { g, n, fine, tube } = b,
    c: V = [0.049, 0, 0.018]
  g.turn(
    ironstone,
    c,
    [
      [0, 0],
      [0, 0.115],
      [0.016, 0.137],
      [0.056, 0.142],
      [0.118, 0.089],
      [0.134, 0.037],
      [0.134, 0],
    ],
    n + 8,
    vertical,
  )
  g.band(ink, c, 0.017, 0.037, 0.142, 0.114, 0.003, n + 8, vertical)
  g.turn(
    gun,
    c,
    [
      [0.109, 0.047],
      [0.124, 0.057],
      [0.162, 0.053],
      [0.171, 0.034],
      [0.185, 0.034],
      [0.19, 0],
    ],
    n,
    vertical,
  )
  g.turn(
    metal.glass(0x504339),
    c,
    [
      [0.168, 0],
      [0.168, 0.064],
      [0.201, 0.076],
      [0.244, 0.082],
      [0.286, 0.075],
      [0.361, 0.051],
      [0.39, 0.047],
      [0.39, 0],
    ],
    n + 8,
    vertical,
  )
  g.band(wick, c, 0.189, 0.204, 0.078, 0.057, 0.002, n + 8, vertical)
  g.band(ink, c, 0.35, 0.383, 0.061, 0.035, 0.003, n + 6, vertical)
  for (let j = 0; j < 9; j++) {
    const a = (tau * j) / 9
    const at = (y: number, r: number): V => add(c, [r * Math.cos(a), y, r * Math.sin(a)])
    strand(g, iron, [at(0.158, 0.039), at(0.201, 0.082), at(0.258, 0.084), at(0.371, 0.06)], 0.004, 6)
  }
  g.turn(
    ironstone,
    c,
    [
      [0.327, 0.176],
      [0.339, 0.17],
      [0.411, 0.097],
      [0.428, 0.058],
      [0.444, 0.057],
      [0.446, 0],
    ],
    n + 9,
    vertical,
  )
  g.turn(
    zinc,
    c,
    [
      [0.423, 0.042],
      [0.406, 0.089],
      [0.332, 0.167],
      [0.327, 0.176],
    ],
    n + 9,
    vertical,
  )
  g.band(ink, c, 0.321, 0.339, 0.177, 0.164, 0.002, n + 9, vertical)
  for (let i = 0; i < 21; i++) {
    const a = (tau * i) / 21
    const p: V = add(c, [0.148 * Math.cos(a), 0.346, 0.148 * Math.sin(a)])
    g.pipe(ink, p, add(p, [0.011 * Math.cos(a), 0.009, 0.011 * Math.sin(a)]), 0.006, 6)
  }
  g.band(copper, c, 0.421, 0.473, 0.044, 0, 0.003, n, vertical)
  g.band(ink, c, 0.458, 0.481, 0.052, 0.02, 0.003, n, vertical)
  g.pipe(bronze, add(c, [0, 0.136, 0]), add(c, [0.148, 0.136, 0]), 0.009, n)
  g.band(hide, add(c, [0.141, 0.136, 0]), -0.009, 0.018, 0.029, 0, 0.003, n, lateral)
  tube(
    iron,
    [
      [-0.054, 0.079, 0.033],
      [-0.172, 0.051, 0.033],
      [-0.172, 0.492, 0.033],
      [0.05, 0.578, 0.033],
      [0.049, 0.47, 0.033],
    ],
    0.013,
    0.052,
  )
  g.band(gun, [-0.172, 0.203, 0.033], -0.114, 0.077, 0.038, 0, 0.005, n, vertical)
  union(b, [-0.172, 0.449, 0.033], Y, 0.013)
  g.pipe(pine, [-0.172, 0.348, 0.033], [-0.172, 0.417, 0.033], 0.021, n)
  const panel: V = [-0.172, 0.196, 0.053]
  flap(b, aged, panel, 0.069, 0.089, 0.036, 0.006)
  screw(b, add(panel, [0, 0.024, 0.036]), Z, 0.006)
  if (fine)
    scuff(g, add(panel, [-0.023, -0.029, 0.036]), add(panel, [0.021, -0.031, 0.036]), Z, 0.002, 81)
}
const aged = metal.grit(0x504035)
