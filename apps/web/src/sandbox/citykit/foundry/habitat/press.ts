import { Z, add, mul, tilt, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { front, sides, strand, tau, vertical } from '../form.ts'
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
} from '../household/hardware.ts'
import { scuff, weep } from '../wear.ts'
import {
  ash,
  block,
  blue,
  flap,
  ironstone,
  paper,
  pine,
  rub,
  spruce,
  zinc,
  type Bench,
} from './trim.ts'

const glaze = metal.ceramic(0x796654)

/** Threaded maple follower on a ceramic salt crock with a spring bail. */
export function barrel(b: Bench) {
  const { g, n, fine, tube } = b,
    c: V = [0, 0, 0],
    k = fine ? 42 : 16
  g.turn(
    glaze,
    c,
    [
      [0, 0],
      [0, 0.088],
      [0.007, 0.103],
      [0.019, 0.114],
      [0.087, 0.125],
      [0.161, 0.128],
      [0.218, 0.119],
      [0.232, 0.102],
      [0.241, 0.106],
      [0.253, 0.124],
      [0.265, 0.126],
      [0.273, 0.118],
      [0.275, 0.096],
      [0.255, 0.089],
      [0.211, 0.091],
      [0.022, 0.091],
      [0.022, 0],
    ],
    k,
    vertical,
  )
  for (const y of [0.031, 0.045, 0.172, 0.184, 0.196, 0.245]) {
    const r = y > 0.213 ? 0.117 : y > 0.13 ? 0.126 : 0.118
    g.band(y === 0.184 ? oxide : spruce, c, y, y + 0.006, r + 0.003, r - 0.009, 0.001, k, vertical)
  }
  g.band(oil, c, 0.234, 0.266, 0.092, 0, 0.005, k, vertical)
  g.band(pine, c, 0.26, 0.303, 0.101, 0, 0.004, k, vertical)
  g.band(iron, c, 0.284, 0.306, 0.103, 0.094, 0.002, k, vertical)
  g.band(gun, c, 0.301, 0.329, 0.047, 0, 0.002, n + 4, vertical)
  g.band(bronze, c, 0.312, 0.407, 0.016, 0, 0.003, n, vertical)
  const thread = Array.from({ length: fine ? 176 : 49 }, (_, i): V => {
    const u = i / (fine ? 175 : 48)
    return [0.016 * Math.sin(u * 8 * tau), 0.322 + 0.072 * u, 0.016 * Math.cos(u * 8 * tau)]
  })
  strand(g, tin, thread, 0.0022, fine ? 8 : 5)
  g.box(ink, [0, 0.35, 0], [0.292, 0.034, 0.064], 0.005)
  g.band(iron, c, 0.325, 0.377, 0.03, 0.012, 0.003, n, vertical)
  g.pipe(gun, [-0.095, 0.402, 0], [0.095, 0.402, 0], 0.009, n)
  g.pipe(pine, [-0.119, 0.402, 0], [-0.037, 0.402, 0], 0.016, n)
  for (const s of sides) {
    const x = 0.134 * s
    g.band(gun, [x, 0.195, 0], -0.033, 0.034, 0.032, 0, 0.004, n, front)
    screw(b, [x, 0.195, 0.034], Z, 0.012)
    tube(
      iron,
      [
        [x, 0.194, 0.021],
        [x, 0.356, 0.021],
        [x, 0.356, -0.021],
        [x, 0.194, -0.021],
      ],
      0.008,
      0.014,
    )
    g.box(spruce, [x, 0.241, 0.005], [0.036, 0.068, 0.074], 0.008)
    g.box(zinc, [x, 0.209, 0.039], [0.021, 0.086, 0.012], 0.003)
    screw(b, [x, 0.228, 0.045], Z, 0.006)
  }
  const p: V = [0, 0.117, 0.108]
  flap(b, paper, p, 0.14, 0.079, 0.018, 0.008)
  stencil(b, 'SALT', [0, 0.118, 0.126], front, 0.022, ink)
  if (fine) weep(g, [0.053, 0.138, 0.126], [-0.009, -0.051, 0], Z, 0.006, 47)
}

/** Ice expansion dome above a brine jacket. Two over-centre yokes
 * compress the gasket. The high pipe carries excess liquor back down. */
export function flask(b: Bench) {
  const { g, n, fine, tube } = b,
    c: V = [0, 0, 0],
    k = fine ? 34 : 14
  g.band(ink, c, 0, 0.03, 0.122, 0, 0.004, k, vertical)
  g.turn(
    blue,
    c,
    [
      [0.025, 0],
      [0.025, 0.111],
      [0.049, 0.134],
      [0.17, 0.134],
      [0.185, 0.113],
      [0.206, 0.098],
      [0.216, 0.098],
      [0.216, 0],
    ],
    k,
    vertical,
  )
  for (let i = 0; i < 6; i++)
    g.band(
      i === 3 ? gun : zinc,
      c,
      0.063 + i * 0.017,
      0.071 + i * 0.017,
      0.14,
      0.13,
      0.001,
      k,
      vertical,
    )
  g.band(oil, c, 0.204, 0.229, 0.121, 0, 0.004, n, vertical)
  g.turn(
    tin,
    c,
    [
      [0.221, 0],
      [0.221, 0.126],
      [0.236, 0.128],
      [0.252, 0.116],
      [0.279, 0.073],
      [0.283, 0],
    ],
    k,
    vertical,
  )
  g.turn(
    metal.glass(0x203d4a),
    c,
    [
      [0.277, 0.063],
      [0.29, 0.075],
      [0.33, 0.078],
      [0.374, 0.067],
      [0.391, 0.046],
      [0.394, 0],
    ],
    k,
    vertical,
  )
  g.band(blue, c, 0.384, 0.421, 0.058, 0, 0.005, n, vertical)
  g.band(oxide, c, 0.416, 0.439, 0.024, 0, 0.004, n, vertical)
  g.band(iron, c, 0.422, 0.431, 0.026, 0.019, 0.001, n, vertical)
  tube(
    copper,
    [
      [0.044, 0.403, 0],
      [0.117, 0.402, 0],
      [0.117, 0.264, 0.054],
      [0.078, 0.239, 0.053],
    ],
    0.009,
    0.022,
  )
  for (const s of sides) {
    const x = 0.124 * s
    g.box(ink, [x, 0.209, 0.001], [0.057, 0.132, 0.061], 0.011)
    g.band(iron, [x, 0.198, 0], -0.055, 0.046, 0.026, 0, 0.003, n, front)
    tube(
      tin,
      [
        [x, 0.192, 0.04],
        [x, 0.271, 0.04],
        [x, 0.271, -0.04],
        [x, 0.192, -0.04],
      ],
      0.007,
      0.014,
    )
    g.box(gun, [x, 0.174, 0.046], [0.036, 0.099, 0.016], 0.005, tilt(0.27 * s))
    screw(b, [x, 0.198, 0.054], Z, 0.01)
  }
  const p: V = [0, 0.116, 0.117]
  flap(b, blue, p, 0.136, 0.122, 0.029, 0.021)
  flap(b, ink, add(p, [0, 0.018, 0.026]), 0.109, 0.053, 0.011, 0.009)
  stencil(b, '12 H', add(p, [0, 0.018, 0.037]), front, 0.022, paper)
  for (let i = -1; i <= 1; i++)
    g.box(i === 1 ? oxide : zinc, add(p, [0.034 * i, -0.028, 0.029]), [0.027, 0.016, 0.008], 0.003)
  if (fine) rub(b, add(p, [0.004, 0.048, 0.029]), 0.089, 74)
}

/** A mason's lever press. The weighted end bears down on the wooden
 * follower and liquor passes from a screened corner into a small trough. */
export function vat(b: Bench) {
  const { g, n, fine, tube } = b
  g.loft(
    ironstone,
    [
      [0, 0.091, 0.094, 0.021],
      [0.016, 0.117, 0.117, 0.028],
      [0.172, 0.124, 0.118, 0.019],
      [0.197, 0.113, 0.109, 0.021],
    ],
    [0, 0, -0.022],
    vertical,
  )
  block(b, ink, 0, 0.181, -0.145, 0.099, 0.26, 0.043, 0.012)
  g.box(pine, [0, 0.198, -0.019], [0.218, 0.039, 0.209], 0.007)
  for (let j = 0; j < 5; j++) {
    const y = 0.079 + 0.016 * j
    const corners: V[] = [
      [-0.101, y, 0.102],
      [0.102, y, 0.102],
      [0.129, y, 0.083],
      [0.129, y, -0.116],
      [0.107, y, -0.145],
      [-0.103, y, -0.145],
      [-0.13, y, -0.119],
      [-0.13, y, 0.073],
    ]
    for (let k = 0; k < 8; k++)
      g.pipe(j === 1 ? ash : hide, corners[k], corners[(k + 1) % 8], 0.0075, n)
  }
  g.box(ink, [-0.117, 0.19, -0.006], [0.051, 0.291, 0.088], 0.011)
  g.box(iron, [-0.11, 0.294, -0.006], [0.061, 0.095, 0.067], 0.008)
  g.box(hide, [0.019, 0.307, -0.009], [0.275, 0.039, 0.044], 0.005, tilt(-0.095))
  g.band(bronze, [-0.107, 0.319, -0.007], -0.058, 0.058, 0.019, 0, 0.003, n, front)
  screw(b, [-0.107, 0.319, 0.051], Z, 0.009)
  g.pipe(tin, [-0.022, 0.206, -0.009], [-0.022, 0.321, -0.009], 0.019, n)
  g.band(ink, [-0.022, 0.216, -0.009], -0.012, 0.018, 0.059, 0, 0.004, n, vertical)
  g.box(ironstone, [0.092, 0.34, -0.008], [0.113, 0.097, 0.146], 0.014, tilt(-0.097))
  g.box(ink, [0.092, 0.341, -0.01], [0.038, 0.124, 0.16], 0.011, tilt(-0.097))
  for (const s of sides) screw(b, [0.092, 0.344, -0.01 + s * 0.08], mul(Z, s), 0.008)
  g.box(gun, [0.038, 0.038, 0.099], [0.097, 0.055, 0.031], 0.007)
  g.band(copper, [0.038, 0.043, 0.097], -0.008, 0.051, 0.019, 0.008, 0.002, n, front)
  tube(
    ink,
    [
      [0.033, 0.043, 0.129],
      [0.005, 0.07, 0.131],
      [-0.043, 0.044, 0.13],
    ],
    0.006,
    0.017,
  )
  if (fine) scuff(g, [-0.057, 0.186, 0.099], [0.059, 0.186, 0.099], Z, 0.002, 13)
}
