import { X, Y, Z, add, mul, type V } from '../../../vessel/geometry'
import { web } from '../../market/craft.ts'
import { bezier, front, shade, sides, strand, vertical } from '../form.ts'
import { cast, basalt, marl, slag } from '../mineral.ts'
import { copper, gun, hide, ink, iron, oil, screw, stencil, tin, union } from '../household/hardware.ts'
import { block, flange, pine, spruce, ticket, wick, zinc, type Bench } from './trim.ts'
import { canvas, linen, pulley, rag, stay, towel, tray } from './cloth.ts'
import { wipe } from './tools.ts'

/** Open rain gallery with the support structure in tension. The sloped
 * roof has a skylight strip and a dressed seam over a deep rear chase. */
export function lineDry(b: Bench) {
  const { g, n, fine, tube, m } = b
  const rear: V = [0, 1.48, -1.185]
  block(b, basalt, 0, 1.542, -1.073, -0.826, 3.631, 2.976, 0.083)
  g.box(ink, add(rear, [0, 0, 0.069]), [0.29, 2.69, 0.138], 0.014)
  for (const y of [0.362, 2.73]) g.box(gun, [0, y, -1.067], [3.782, 0.171, 0.146], 0.019)
  // At the landing, the framing carries the slab all the way back to the
  // stainless shoulder. A rail shelf projects toward the occupied edge.
  g.loft(
    ink,
    [
      [0, 1.826, 0.806, 0.186],
      [0.077, 1.974, 1.017, 0.189],
      [0.116, 2.041, 1.078, 0.241],
    ],
    [0, 0, -0.051],
    vertical,
  )
  cast(g, slag, [0, 0.109, 1.064], front, 3.727, 0.218, 0.221, fine, { lot: 39, ties: [7, 1] })
  for (let j = -7; j <= 7; j++)
    g.box(
      shade(pine, 0.57 + 0.09 * Math.cos(j)),
      [j * 0.245, 0.142, 0.021],
      [0.234, 0.063, 1.684],
      0.006,
    )
  for (const s of sides) {
    const x = 1.833 * s
    cast(g, marl, [x, 1.743, -0.493], front, 0.475, 3.236, 0.614, fine, {
      lot: 89 + s,
      batter: s < 0 ? [0.071, 0.126] : [0.132, 0.017],
      ties: [1, 3],
    })
    g.box(gun, [x, 0.419, -0.986], [0.436, 0.682, 0.306], 0.018)
    for (const z of [-0.642, 0.763]) {
      g.box(ink, [x, 0.176, z], [0.279, 0.218, 0.312], 0.032)
      g.box(spruce, [x, 0.202, z], [0.243, 0.173, 0.323], 0.015)
      for (const y of [0.217, 0.75, 1.065]) {
        g.box(gun, [x, y, z], [0.104, 0.079, 0.131], 0.006)
        screw(b, [x + 0.052 * s, y, z], mul(X, s), 0.014)
      }
      g.pipe(iron, [x, 0.162, z], [x, 1.103, z], 0.036, n)
    }
    tube(
      iron,
      [
        [x, 1.101, -0.733],
        [x, 1.101, 0.94],
        [x, 0.162, 0.94],
      ],
      0.037,
      0.116,
    )
    for (let j = 0; j < 5; j++) {
      const y = 0.312 + j * 0.136
      g.pipe(gun, [x, y, -0.652], [x, y, 0.944], 0.011, 6)
    }
    const a: V = [x, 3.036, -0.512],
      z: V = [x, 0.194, 0.846]
    stay(b, a, z, 0.029)
    for (const p of [a, z]) {
      g.box(ink, p, [0.168, 0.208, 0.22], 0.018)
      g.band(iron, p, -0.118, 0.117, 0.073, 0, 0.004, n, [X, Y, Z])
      screw(b, add(p, [s * 0.117, 0, 0]), mul(X, s), 0.033)
    }
    const air: V = [s * 1.623, 2.519, -0.167]
    g.beam(spruce, [x, 2.514, -0.547], air, 0.086, 0.086, 0.008)
    pulley(b, air, 0.106)
    g.box(ink, [x, 2.623, -0.469], [0.207, 0.417, 0.196], 0.021)
    g.pipe(ink, [s * 1.39, 0.171, -1.101], [s * 1.39, 2.897, -1.101], 0.042, n)
    for (const y of [0.526, 1.814, 2.631]) union(b, [s * 1.39, y, -1.101], Y, 0.036)
  }
  // The glazed apartment has a shutter on one side and an opaque patch
  // over a damaged lower light. The handle is inside the weather rebate.
  for (const s of sides) {
    const x = 0.702 * s
    flange(b, [x, 1.428, 0], spruce, [
      [-0.849, 0.701, 1.27, 0.036],
      [-0.662, 0.701, 1.27, 0.043],
      [-0.643, 0.667, 1.232, 0.032, zinc],
      [-0.643, 0.615, 1.19, 0.03],
      [-0.804, 0.608, 1.18, 0.023, ink],
    ])
    for (let i = 0; i < 3; i++) {
      const y = 0.654 + i * 0.762
      block(b, s < 0 && i === 0 ? pine : m.glass, x, y, -0.84, -0.739, 1.269, 0.753, 0.016)
      for (const t of sides) g.box(gun, [x + 0.238 * t, y, -0.73], [0.031, 0.743, 0.034], 0.004)
      if (s > 0)
        for (let j = 0; j < 5; j++)
          g.box(
            shade(pine, 0.74 + 0.05 * Math.cos(i + j)),
            [x, y - 0.274 + j * 0.138, -0.719],
            [1.214, 0.103, 0.048],
            0.005,
          )
    }
    tube(
      tin,
      [
        [s * 0.097, 1.058, -0.732],
        [s * 0.097, 1.058, -0.584],
        [s * 0.097, 1.414, -0.584],
        [s * 0.097, 1.414, -0.732],
      ],
      0.018,
      0.043,
    )
  }
  g.box(ink, [-1.458, 1.406, -0.671], [0.293, 0.741, 0.343], 0.021)
  g.box(spruce, [-1.464, 1.403, -0.49], [0.25, 0.676, 0.086], 0.023)
  stencil(b, 'A7', [-1.461, 1.584, -0.447], front, 0.083, zinc)
  ticket(b, [-1.446, 1.394, -0.447], 0.101, 0.182, 173)
  // Twin traveller lines share one pulley. Only the loaded line sags.
  const line = (t: number): V => [
    -1.62 + t * 3.24,
    2.418 - 0.146 * Math.sin(t * Math.PI),
    -0.167 + 0.027 * Math.sin(t * 5.38),
  ]
  strand(
    g,
    hide,
    Array.from({ length: 38 }, (_, i) => line(i / 37)),
    0.011,
    n,
  )
  g.pipe(hide, [-1.63, 2.621, -0.167], [1.634, 2.621, -0.167], 0.009, n)
  towel(b, line, 0.072, 0.323, 1.397, linen, 6)
  towel(b, line, 0.342, 0.504, 0.923, rag, 2)
  towel(b, line, 0.623, 0.888, 1.234, canvas, 4)
  const end = bezier(
    [-1.717, 2.52, -0.167],
    [-1.822, 1.836, 0.108],
    [-1.65, 0.881, 0.021],
    [-1.68, 0.729, -0.477],
    fine ? 32 : 11,
  )
  strand(g, oil, end, 0.012, n)
  // Guard with a folded concrete toe, centre infill and staggered returns.
  cast(g, basalt, [-0.436, 0.407, 1.017], front, 2.612, 0.429, 0.172, fine, { lot: 442, ties: [4, 1] })
  for (const x of [-1.701, -0.718, 0.236, 0.891, 1.673]) {
    g.box(ink, [x, 0.64, 0.94], [0.069, 0.93, 0.087], 0.006)
    g.box(iron, [x, 0.369, 0.988], [0.125, 0.209, 0.082], 0.006)
    screw(b, [x, 0.358, 1.029], Z, 0.014)
  }
  g.pipe(iron, [-1.849, 1.074, 0.949], [1.845, 1.074, 0.949], 0.035, n)
  for (const y of [0.679, 0.809, 0.943]) g.pipe(gun, [-1.812, y, 0.954], [1.834, y, 0.954], 0.012, n)
  for (let j = 0; j < 7; j++)
    g.box(spruce, [1.012 + j * 0.108, 0.438, 0.946], [0.047, 0.557, 0.061], 0.003)
  // Collected condensate drains into a reused steel scrubbing drum.
  const p: V = [0.429, 0.164, 0.454]
  g.turn(
    spruce,
    p,
    [
      [0, 0],
      [0, 0.154],
      [0.077, 0.188],
      [0.516, 0.177],
      [0.571, 0.19],
      [0.593, 0.179],
      [0.598, 0.153],
      [0.56, 0.148],
      [0.518, 0.148],
      [0.517, 0],
    ],
    n + 6,
    vertical,
  )
  for (const y of [0.126, 0.449]) g.band(gun, p, y, y + 0.032, 0.193, 0.164, 0.004, n + 6, vertical)
  tube(
    copper,
    [
      [0.437, 0.63, 0.491],
      [0.437, 0.851, 0.491],
      [0.791, 0.877, 0.478],
      [0.856, 0.91, -0.666],
    ],
    0.016,
    0.067,
  )
  for (const x of [-1.631, -0.279, 0.71]) {
    g.box(spruce, [x, 0.563, 1.013], [0.163, 0.101, 0.047], 0.006)
    screw(b, [x, 0.563, 1.0365], Z, 0.014)
  }
  tray(b, spruce, gun)
  wipe(b, [-0.937, 1.076, 0.991], 0.611, 0.712, linen, 0.117)
  // A dark gutter at the rain edge carries the downpipe.
  cast(g, slag, [0, 3.173, -0.114], front, 3.976, 0.324, 0.942, fine, {
    lot: 512,
    batter: [0.071, -0.016],
    ties: [5, 1],
  })
  web(b, spruce, 0, 3.694, 0.059, [
    [3.332, -0.943],
    [3.284, 0.059],
    [3.073, 0.722],
    [3.046, 0.811],
    [3.093, 0.879],
  ])
  for (let j = -3; j <= 3; j++) {
    const x = 0.559 * j
    g.loft(
      ink,
      [
        [-0.773, 0.213, 0.046, 0.012, 0, 3.382],
        [0.075, 0.213, 0.047, 0.01, 0, 3.309],
        [0.689, 0.213, 0.04, 0.009, 0, 3.112],
      ],
      [x, 0, 0],
      front,
    )
    if (fine) g.beam(j % 3 ? zinc : m.glass, [x, 3.431, -0.773], [x, 3.356, 0.038], 0.013, 0.326, 0.004)
  }
  g.box(ink, [0.058, 3.042, 0.173], [2.749, 0.128, 0.659], 0.02)
  g.box(wick, [0.127, 2.991, 0.501], [1.051, 0.023, 0.019], 0.002)
  tube(
    copper,
    [
      [1.815, 3.049, 0.773],
      [1.904, 2.978, 0.681],
      [1.904, 2.264, -0.156],
      [1.904, 1.012, -0.253],
      [1.904, 0.214, -0.223],
    ],
    0.041,
    0.153,
  )
  for (const y of [1.07, 1.68]) {
    union(b, [1.904, y, -0.23], Y, 0.044)
    g.box(ink, [1.896, y, -0.379], [0.101, 0.072, 0.317], 0.009)
  }
}
