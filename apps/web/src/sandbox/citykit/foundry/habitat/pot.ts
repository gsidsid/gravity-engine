import { X, Y, Z, add, unit, sub, mul, along, type V, type Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { bezier, forge, front, shade, sides, skin, strand, tau, vertical } from '../form.ts'
import {
  bone,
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
import { blue, flap, pilot, rub, zinc, type Bench } from './trim.ts'

/** Open, swaged spout with a rolled return, wall and dark throat.
 * Transport sections along the pour line, varying both radius and taper. */
function neck(b: Bench, m: Coating, points: V[], r: number, throat: number) {
  const { g, n, fine } = b
  const last = points.length - 1
  const frame = points.map((_, i) => along(points[Math.max(0, i - 1)], points[Math.min(i + 1, last)]))
  const ring = (i: number, offset: number, radius: number) =>
    Array.from({ length: n }, (_, j) => {
      const [u, v, w] = frame[i],
        a = (tau * j) / n
      return add(
        add(points[i], mul(u, offset)),
        add(mul(v, Math.cos(a) * radius), mul(w, Math.sin(a) * radius)),
      )
    })
  const rows = points.map((_, i) => ring(i, 0, throat + (r - throat) * (1 - i / last) ** 2))
  skin(g, rows, (i) => shade(m, 0.96 + 0.07 * Math.sin(i * 0.828)), true)
  const p = points[last]
  g.turn(
    zinc,
    p,
    [
      [0, throat - 0.001],
      [0, throat + 0.002],
      [0.003, throat + 0.004],
      [0.006, throat + 0.003],
      [0.007, throat - 0.001],
      [0.005, throat - 0.003],
      [0, throat - 0.003],
    ],
    fine ? n * 2 : n,
    frame[last],
  )
  const inner = points.map((_, i) => ring(i, 0, throat - 0.003 + (r - throat) * (1 - i / last) ** 2))
  skin(g, inner, ink, true, true)
  if (fine) g.band(bronze, p, -0.014, -0.01, throat + 0.002, throat - 0.002, 0.0007, n, frame[last])
}

/** Spun steel kettle with a hollow beak, pivoting whistle and friction
 * bail. The shoe is inside the retaining fingers on all three stoves. */
export function whistle(b: Bench) {
  const { g, n, fine } = b,
    p: V = [0, 0, 0],
    k = fine ? 49 : 18
  g.turn(
    gun,
    p,
    [
      [0, 0],
      [0, 0.083],
      [0.004, 0.091],
      [0.012, 0.096],
      [0.016, 0.096],
      [0.019, 0.089],
      [0.019, 0],
    ],
    k,
    vertical,
  )
  g.turn(
    metal.satin(0x868577),
    p,
    [
      [0.012, 0],
      [0.012, 0.092],
      [0.021, 0.101],
      [0.035, 0.11],
      [0.069, 0.114],
      [0.088, 0.113],
      [0.123, 0.109],
      [0.141, 0.104],
      [0.157, 0.095],
      [0.163, 0.085],
      [0.17, 0.079],
      [0.177, 0.079],
      [0.179, 0.073],
      [0.175, 0.064],
      [0.162, 0.064],
      [0.16, 0.076],
      [0.138, 0.093],
      [0.033, 0.1],
      [0.02, 0.084],
      [0.02, 0],
    ],
    k,
    vertical,
  )
  g.band(oil, p, 0.161, 0.18, 0.076, 0, 0.003, k, vertical)
  g.turn(
    metal.enamel(0x474940),
    p,
    [
      [0.174, 0.068],
      [0.177, 0.083],
      [0.183, 0.084],
      [0.185, 0.073],
      [0.196, 0.054],
      [0.203, 0.026],
      [0.204, 0],
    ],
    k,
    vertical,
  )
  g.band(iron, p, 0.189, 0.219, 0.021, 0, 0.004, n, vertical)
  g.turn(
    ink,
    p,
    [
      [0.212, 0.013],
      [0.215, 0.018],
      [0.228, 0.026],
      [0.236, 0.028],
      [0.239, 0.026],
      [0.24, 0],
    ],
    n + 6,
    vertical,
  )
  g.band(copper, p, 0.117, 0.121, 0.112, 0.106, 0.0008, k, vertical)
  const pour = bezier(
    [0.089, 0.089, 0],
    [0.151, 0.096, 0],
    [0.152, 0.17, 0],
    [0.179, 0.219, 0],
    fine ? 24 : 9,
  )
  neck(b, zinc, pour, 0.037, 0.017)
  const tip = pour.at(-1)!
  const axis = along(pour.at(-2)!, tip)
  g.turn(
    gun,
    tip,
    [
      [-0.005, 0.018],
      [0.001, 0.025],
      [0.013, 0.025],
      [0.019, 0.02],
      [0.019, 0.009],
      [0.016, 0.009],
      [0.016, 0.019],
    ],
    n + 6,
    axis,
  )
  g.band(oxide, tip, -0.023, 0.022, 0.014, 0.006, 0.003, n, axis)
  g.pipe(tin, [0.153, 0.215, -0.028], [0.153, 0.215, 0.028], 0.006, n)
  for (const s of sides) {
    const z = s * 0.02
    g.beam(ink, [0.177, 0.218, z], [0.132, 0.233, z], 0.009, 0.008, 0.003)
    g.pipe(iron, [0.154, 0.204, z], [0.153, 0.219, z], 0.004, n)
  }
  g.box(hide, [0.132, 0.233, 0], [0.024, 0.014, 0.052], 0.004)
  for (const s of sides) {
    const q: V = [0, 0.144, 0.091 * s]
    g.box(gun, q, [0.056, 0.053, 0.028], 0.005)
    g.band(bronze, q, -0.024, 0.024, 0.018, 0, 0.003, n, front)
    g.band(oil, q, 0.022 * s - 0.004, 0.022 * s + 0.004, 0.014, 0.006, 0.001, n, front)
    screw(b, add(q, [0, 0, 0.026 * s]), mul(Z, s), 0.008)
    const leg = bezier(
      [0, 0.146, 0.113 * s],
      [-0.044, 0.287, 0.136 * s],
      [-0.058, 0.329, 0.097 * s],
      [-0.054, 0.342, 0.057 * s],
      fine ? 19 : 8,
    )
    strand(g, iron, leg, 0.007, n)
    union(b, leg[3], unit(sub(leg[4], leg[2])), 0.007)
  }
  g.turn(
    hide,
    [-0.054, 0.342, 0],
    [
      [-0.066, 0],
      [-0.066, 0.008],
      [-0.061, 0.015],
      [-0.049, 0.017],
      [0, 0.015],
      [0.048, 0.017],
      [0.061, 0.015],
      [0.066, 0.008],
      [0.066, 0],
    ],
    n,
    front,
  )
  for (const s of sides)
    g.band(zinc, [-0.054, 0.342, s * 0.055], -0.005, 0.005, 0.017, 0.013, 0.001, n, front)
  if (fine)
    for (let i = -7; i <= 7; i++) {
      const v = i * 0.0062
      g.band(
        shade(hide, 0.68),
        [-0.054, 0.342, v],
        -0.001,
        0.001,
        0.0157 + Math.abs(v) * 0.041,
        0.014,
        0.0003,
        n,
        front,
      )
    }
}

/** Vacuum boiler with a replaceable metering head and clip-on cold handle.
 * A sight strip and graduated tabs remain readable above the splash boot. */
export function boiler(b: Bench) {
  const { g, n, fine, tube } = b,
    c: V = [0, 0, 0],
    k = fine ? 36 : 16
  g.turn(
    ink,
    c,
    [
      [0, 0],
      [0, 0.068],
      [0.009, 0.079],
      [0.029, 0.085],
      [0.037, 0.084],
      [0.056, 0.08],
      [0.056, 0],
    ],
    k,
    vertical,
  )
  g.turn(
    metal.ceramic(0x9da6a5),
    c,
    [
      [0.044, 0],
      [0.044, 0.081],
      [0.055, 0.086],
      [0.217, 0.086],
      [0.241, 0.081],
      [0.253, 0.068],
      [0.283, 0.067],
      [0.283, 0],
    ],
    k,
    vertical,
  )
  g.band(zinc, c, 0.032, 0.047, 0.088, 0.074, 0.002, k, vertical)
  g.band(blue, c, 0.234, 0.276, 0.082, 0.061, 0.006, k, vertical)
  g.turn(
    ink,
    c,
    [
      [0.266, 0],
      [0.266, 0.076],
      [0.277, 0.084],
      [0.296, 0.084],
      [0.31, 0.076],
      [0.31, 0],
    ],
    k,
    vertical,
  )
  g.band(zinc, c, 0.302, 0.314, 0.077, 0.063, 0.003, k, vertical)
  g.band(blue, c, 0.303, 0.347, 0.069, 0, 0.007, k, vertical)
  g.band(iron, c, 0.332, 0.357, 0.042, 0, 0.003, n + 4, vertical)
  g.band(ink, c, 0.354, 0.373, 0.033, 0, 0.005, n + 4, vertical)
  g.band(oxide, c, 0.367, 0.376, 0.026, 0, 0.003, n + 4, vertical)
  g.band(blue, c, 0.373, 0.381, 0.023, 0, 0.002, n + 4, vertical)
  if (fine)
    for (let j = 0; j < 20; j++) {
      const a = (tau * j) / 20
      const at = (y: number): V => [0.033 * Math.cos(a), y, 0.033 * Math.sin(a)]
      g.pipe(ink, at(0.358), at(0.376), 0.002, 5)
    }
  tube(
    blue,
    [
      [-0.059, 0.269, 0],
      [-0.177, 0.285, 0],
      [-0.167, 0.066, 0],
      [-0.069, 0.084, 0],
    ],
    0.021,
    0.032,
  )
  g.pipe(oil, [-0.175, 0.241, 0], [-0.17, 0.101, 0], 0.027, n)
  for (const end of [
    [-0.126, 0.278, 0],
    [-0.117, 0.075, 0],
  ] as V[])
    union(b, end, X, 0.02)
  g.loft(
    gun,
    [
      [0.031, 0.031, 0.037, 0.014, 0, 0],
      [0.146, 0.026, 0.033, 0.011, 0, 0],
      [0.173, 0.022, 0.027, 0.009, 0.007, 0],
    ],
    [0, 0.287, 0],
  )
  g.band(zinc, [0.149, 0.281, 0], -0.042, 0.011, 0.023, 0, 0.002, n, vertical)
  g.band(ink, [0.149, 0.281, 0], -0.047, -0.038, 0.02, 0.009, 0.001, n, vertical)
  g.band(blue, [0.149, 0.281, 0], -0.044, -0.035, 0.016, 0.011, 0.001, n, vertical)
  web(b, oxide, 0.102, 0.03, 0.009, [
    [0.307, 0.006],
    [0.337, 0.002],
    [0.354, -0.029],
    [0.359, -0.047],
  ])
  const p: V = [-0.008, 0.147, 0.077]
  flap(b, ink, p, 0.059, 0.155, 0.016, 0.014)
  flap(b, metal.glass(0x3c5157), add(p, [0, 0, 0.013]), 0.026, 0.132, 0.009, 0.01)
  g.box(pilot, add(p, [0, -0.021, 0.022]), [0.008, 0.074, 0.002], 0.001)
  for (let j = -3; j <= 3; j++)
    g.box(iron, add(p, [0.021, j * 0.018, 0.016]), [j % 2 ? 0.009 : 0.014, 0.003, 0.003], 0.0005)
  stencil(b, 'L', add(p, [-0.021, 0.045, 0.016]), front, 0.011, bone)
  rub(b, add(p, [-0.014, -0.07, 0.016]), 0.018, 8, 0.0014)
}

/** Pottery saddle vessel with two narrow fills, a long neck and a
 * woven carrier grip. Form the ridged body with oval thrown sections. */
export function saddle(b: Bench) {
  const { g, n, fine, tube } = b,
    c: V = [0, 0, 0]
  const earthen = metal.ceramic(0x513d32)
  g.band(ink, c, 0, 0.024, 0.081, 0, 0.003, n + 6, vertical)
  forge(
    g,
    earthen,
    c,
    vertical,
    [
      [0.017, 0.073, 0.069],
      [0.023, 0.091, 0.083],
      [0.044, 0.104, 0.096],
      [0.069, 0.109, 0.096],
      [0.101, 0.119, 0.093, -0.009],
      [0.128, 0.116, 0.087, -0.012],
      [0.152, 0.106, 0.074, -0.009],
      [0.171, 0.087, 0.059, -0.006],
      [0.177, 0.069, 0.051],
    ],
    fine ? 40 : 16,
  )
  g.band(bronze, c, 0.164, 0.191, 0.068, 0, 0.004, n + 8, vertical)
  // A field repair strap carries the load down to the sole. Rivets
  // enter the strap connector instead of penetrating the water chamber.
  for (const z of [-0.077, 0.077]) {
    const s = Math.sign(z)
    web(b, gun, -0.054, 0.028, 0.004, [
      [0.022, 0.058 * s],
      [0.062, 0.094 * s],
      [0.116, 0.098 * s],
      [0.152, 0.081 * s],
      [0.172, 0.054 * s],
      [0.174, 0.008 * s],
    ])
    g.box(iron, [-0.054, 0.084, 0.096 * s], [0.044, 0.049, 0.01], 0.004)
    screw(b, [-0.054, 0.084, 0.101 * s], mul(Z, s), 0.006)
  }
  const shield: V = [0.006, 0.062, 0.095]
  web(b, ink, 0.021, 0.074, 0.004, [
    [0.039, 0.087],
    [0.056, 0.101],
    [0.094, 0.099],
    [0.112, 0.087],
  ])
  flap(b, zinc, shield, 0.066, 0.038, 0.012, 0.006)
  stencil(b, '48', add(shield, [0, 0.002, 0.012]), front, 0.017, ink)
  for (const s of sides) screw(b, add(shield, [s * 0.026, 0, 0.012]), Z, 0.0031)
  union(b, [-0.162, 0.091, 0], Y, 0.011)
  for (const s of sides) {
    const p: V = [s * 0.032, 0.184, 0]
    g.band(hide, p, 0.002, 0.024, 0.029, 0, 0.003, n, vertical)
    g.band(iron, p, 0.018, 0.03, 0.031, 0.022, 0.002, n, vertical)
    g.band(ink, p, 0.02, 0.038, 0.023, 0, 0.003, n, vertical)
    screw(b, add(p, [0, 0.038, 0]), Y, 0.008)
    g.box(gun, [s * 0.031, 0.195, 0.051], [0.031, 0.021, 0.048], 0.004)
  }
  const pour = bezier(
    [0.071, 0.11, 0],
    [0.182, 0.127, -0.022],
    [0.144, 0.202, -0.027],
    [0.173, 0.297, -0.038],
    fine ? 24 : 10,
  )
  neck(b, earthen, pour, 0.032, 0.014)
  tube(
    iron,
    [
      [-0.091, 0.095, 0],
      [-0.16, 0.075, 0],
      [-0.173, 0.24, 0],
      [-0.091, 0.302, 0],
      [-0.064, 0.169, 0],
    ],
    0.012,
    0.037,
  )
  const q: V = [-0.163, 0.11, 0],
    toward: V = [-0.172, 0.214, 0]
  g.pipe(hide, q, toward, 0.019, n)
  const axis = along(q, toward)
  const steps = fine ? 19 : 8
  const spiral = Array.from({ length: steps * 9 + 1 }, (_, i): V => {
    const u = i / (steps * 9)
    return add(
      add(q, mul(sub(toward, q), u)),
      add(
        mul(axis[1], 0.019 * Math.cos(u * steps * tau)),
        mul(axis[2], 0.019 * Math.sin(u * steps * tau)),
      ),
    )
  })
  strand(g, metal.cord(0x987651), spiral, fine ? 0.0022 : 0.0048, 6)
  for (const z of [-0.077, 0.077]) {
    tube(
      copper,
      [
        [-0.078, 0.092, z * 0.61],
        [-0.063, 0.134, z],
        [0.069, 0.131, z],
        [0.072, 0.088, z * 0.61],
      ],
      0.006,
      0.017,
    )
  }
  if (fine)
    for (const i of sides)
      scuff(g, [i * 0.032 - 0.01, 0.196, 0.075], [i * 0.032 + 0.01, 0.195, 0.075], Z, 0.002, 33 + i)
}
