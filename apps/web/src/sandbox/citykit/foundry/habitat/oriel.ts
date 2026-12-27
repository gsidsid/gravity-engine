import { Y, Z, add, mul, unit, cross, sub, type V, type Axes } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { bezier, front, shade, sides, strand, vertical } from '../form.ts'
import { cast, basalt, marl, slag } from '../mineral.ts'
import {
  bone,
  copper,
  gun,
  ink,
  iron,
  oil,
  rust,
  screw,
  stencil,
  tin,
  union,
} from '../household/hardware.ts'
import { scuff, weep } from '../wear.ts'
import { basin, board, cup, cupboard, dishes, tinware } from './galley.ts'
import { block, flap, pine, spruce, ticket, timber, wick, zinc, type Bench } from './trim.ts'
import { wipe } from './tools.ts'

const putty = metal.grit(0x676358)
const glaze = metal.glass(0x324441)

/** A pair of skewed side windows in the projecting bow. Their transoms
 * turn on the outer frame and double as catch points for the sill rods. */
function turn(b: Bench, s: number) {
  const { g, fine, n } = b
  const a: V = [s * 1.676, 0.875, 0.341],
    q: V = [s * 1.242, 0.875, 0.896]
  const u = mul(unit(sub(a, q)), s),
    normal = cross(u, Y)
  const frame: Axes = [u, Y, normal],
    span = Math.hypot(...sub(a, q))
  const at = (t: number, y: number, z: number) =>
    add(add(q, mul(u, s * span * t)), add([0, y, 0], mul(normal, z)))
  g.box(ink, at(0.49, 0.017, 0), [span + 0.089, 0.148, 0.136], 0.013, frame)
  g.box(gun, at(0.5, 1.543, 0), [span + 0.097, 0.107, 0.133], 0.009, frame)
  for (const k of [0, 0.58, 1]) {
    g.box(spruce, at(k, 0.794, 0), [0.075, 1.591, 0.095], 0.009, frame)
    for (const t of [0.142, 0.895, 1.419]) screw(b, at(k, t, 0.0475), normal, 0.009)
  }
  for (const [t, d] of [
    [0.29, 0.58],
    [0.79, 0.42],
  ]) {
    g.box(glaze, at(t, 0.784, -0.016), [span * d - 0.053, 1.445, 0.021], 0.005, frame)
    for (const y of [0.366, 1.229])
      g.box(zinc, at(t, y, 0.012), [span * d - 0.037, 0.03, 0.061], 0.005, frame)
  }
  // Folded wood shutters, inside face revealed in the open position.
  for (let j = 0; j < 3; j++) {
    const y = 0.377 + j * 0.453
    g.box(
      shade(pine, 0.831 + 0.068 * j),
      at(0.603, y, -0.077),
      [span * 0.714, 0.437, 0.081],
      0.011,
      frame,
    )
    if (fine)
      for (let k = 0; k < 4; k++)
        g.box(
          putty,
          at(0.603, y + 0.089 * (k - 1.5), -0.119),
          [span * 0.656, 0.019, 0.01],
          0.002,
          frame,
        )
  }
  for (const y of [0.191, 1.353]) {
    const pin = at(0.949, y, -0.116)
    g.band(tin, pin, -0.067, 0.067, 0.028, 0, 0.002, n, vertical)
    g.box(gun, at(0.837, y, -0.124), [0.131, 0.057, 0.031], 0.003, frame)
  }
}

/** An open overhead pan rail and the shallow shelf for washed dishes. */
function crockery(b: Bench) {
  const { g, n, fine, tube } = b
  g.box(ink, [-0.709, 2.038, -0.268], [1.185, 0.042, 0.561], 0.009)
  g.box(iron, [-0.709, 2.071, -0.005], [1.223, 0.072, 0.031], 0.004)
  for (const x of [-1.217, -0.201]) {
    g.box(spruce, [x, 2.298, -0.154], [0.079, 0.573, 0.164], 0.005)
    web(b, tin, x, 0.064, 0.01, [
      [2.443, -0.24],
      [2.443, -0.062],
      [2.013, -0.002],
      [2.011, -0.371],
    ])
    g.box(ink, [x, 2.17, -0.009], [0.05, 0.047, 0.143], 0.004)
    screw(b, [x, 2.071, 0.0105], Z, 0.009)
  }
  g.pipe(gun, [-1.269, 2.17, 0.051], [-0.163, 2.17, 0.051], 0.013, n)
  dishes(b, [-0.924, 2.059, -0.197], 0.133, 4)
  dishes(b, [-0.501, 2.059, -0.216], 0.152, 2, metal.ceramic(0x707a6f))
  for (let j = 0; j < 3; j++) {
    const c: V = [-1.094 + j * 0.347, 1.719 - 0.093 * (j % 2), -0.022]
    const r = j === 1 ? 0.127 : 0.098
    const k = fine ? 31 : 14
    g.turn(
      j === 1 ? spruce : ink,
      c,
      [
        [-0.035, 0],
        [-0.035, r * 0.714],
        [-0.03, r * 0.854],
        [-0.006, r * 0.914],
        [0.035, r],
        [0.039, r * 0.94],
        [0.007, r * 0.857],
        [-0.016, r * 0.719],
        [-0.016, 0],
      ],
      k,
      front,
    )
    g.band(tin, c, 0.027, 0.036, r * 1.014, r * 0.962, 0.001, k, front)
    g.box(gun, add(c, [0, 0.178, -0.012]), [0.034, 0.232, 0.039], 0.005)
    g.box(pine, add(c, [0, 0.226, -0.012]), [0.041, 0.106, 0.044], 0.01)
    tube(
      iron,
      [add(c, [0, 0.26, -0.013]), [c[0], 2.014, 0.049], [c[0], 2.06, 0.025], [c[0], 2.047, 0.003]],
      0.008,
      0.018,
    )
    screw(b, add(c, [0, 0.259, 0.01]), Z, 0.005)
  }
}

export function breakfast(b: Bench) {
  const { g, n, tube, fine } = b
  // Mounting block and folded steel soffit. Deep splayed ribs take the
  // weight of the projecting table back to the core in compression.
  block(b, basalt, 0, 1.409, -0.989, -0.824, 3.172, 2.69, 0.114, 0.026)
  for (const x of [-1.201, 0, 1.201]) {
    const frame: Axes = [[0, 0, -1], [-1, 0, 0], Y]
    cast(g, slag, [x, 1.526, x === 0 ? -1.069 : -1.09], frame, 0.189, 2.167, 0.14, fine, {
      lot: 97 + Math.round(90 * x),
      ties: [1, 2],
    })
    for (const y of [0.534, 2.44]) {
      g.box(gun, [x, y, -1.002], [0.409, 0.111, 0.108], 0.012)
      for (const s of sides) screw(b, [x + s * 0.168, y, -1.056], [0, 0, -1], 0.013)
    }
  }
  for (const y of [0.32, 1.063, 1.983, 2.653]) g.box(ink, [0, y, -1.01], [3.016, 0.093, 0.083], 0.012)
  for (const x of [-0.782, 0.843]) {
    g.pipe(copper, [x, 0.23, -1.021], [x, 2.66, -1.021], 0.037, n)
    for (const y of [0.621, 1.831, 2.542]) union(b, [x, y, -1.021], Y, 0.035)
  }
  g.box(gun, [0, 1.48, -1.078], [0.194, 0.19, 0.024], 0.004)
  g.loft(
    ink,
    [
      [0.019, 1.358, 0.517, 0.149],
      [0.184, 1.489, 0.666, 0.191],
      [0.319, 1.729, 0.929, 0.41],
      [0.378, 1.719, 0.922, 0.409],
    ],
    [0, 0, -0.133],
    vertical,
  )
  for (const x of [-1.276, -0.39, 0.43, 1.211]) {
    g.loft(
      putty,
      [
        [-1.029, 0.113, 0.161, 0.021, 0, 0.183],
        [-0.442, 0.104, 0.169, 0.024, 0, 0.21],
        [0.678, 0.082, 0.072, 0.011, 0, 0.312],
      ],
      [x, 0, 0],
      front,
    )
    g.box(ink, [x, 0.182, -0.914], [0.264, 0.347, 0.21], 0.023)
    g.box(gun, [x, 0.019, -0.938], [0.29, 0.038, 0.244], 0.006)
    for (const s of sides) screw(b, [x + 0.086 * s, 0.109, -0.809], Z, 0.011)
  }
  for (const s of sides) {
    cast(g, s > 0 ? marl : slag, [1.604 * s, 1.453, 0.324], front, 0.419, 2.644, 1.267, fine, {
      lot: 211 + s,
      batter: s > 0 ? [0.058, -0.022] : [-0.037, 0.052],
      ties: [1, 4],
    })
    turn(b, s)
    for (const z of [-0.714, -0.558]) {
      const p: V = [1.827 * s, 0, z]
      g.pipe(z < -0.6 ? copper : zinc, add(p, [0, 0.184, 0]), add(p, [0, 2.803, 0]), 0.032, n)
      for (const y of [0.237, 1.057, 2.381]) {
        union(b, add(p, [0, y, 0]), Y, 0.032)
        g.box(ink, add(p, [-0.067 * s, y, 0.002]), [0.136, 0.056, 0.116], 0.007)
      }
    }
  }
  // Floor cabinets and the true basin cutout.
  cupboard(b, [0.689, 0.327, 0.737], 1.381, 0.536, 1.603, metal.enamel(0x4a574b))
  cupboard(b, [-0.665, 0.353, 0.691], 1.308, 0.374, 1.389, metal.enamel(0x5b5b4f))
  g.box(slag, [-0.676, 0.811, -0.353], [1.232, 0.181, 0.865], 0.013)
  g.box(ink, [-0.661, 0.784, 0.723], [1.275, 0.151, 0.143], 0.009)
  // Cut the top around the sink. The fillers end under the rolled lip.
  for (const [x, z, w, d] of [
    [-0.658, -0.314, 1.3, 1.064],
    [-1.1925, 0.431, 0.231, 0.426],
    [-0.3065, 0.431, 0.597, 0.426],
    [-0.658, 0.7365, 1.3, 0.185],
  ]) {
    g.box(spruce, [x, 0.888, z], [w, 0.09, d], 0.008)
  }
  g.box(zinc, [0.656, 0.895, 0.329], [1.289, 0.078, 1.016], 0.016)
  g.box(iron, [0.691, 0.892, 0.824], [1.228, 0.056, 0.052], 0.007)
  basin(b, [-0.84, 0.93, 0.423], 0.528, 0.482)
  board(b, [0.253, 0.934, 0.513], 0.346, 0.386)
  dishes(b, [0.233, 0.964, 0.52], 0.118, 3)
  cup(b, [-0.26, 0.933, 0.412], metal.enamel(0x826453), 1)
  cup(b, [-0.37, 0.933, 0.578], bone, 1)
  for (let i = 0; i < 3; i++)
    tinware(
      b,
      [0.152 + i * 0.198, 0.934, 0.041 - 0.038 * i],
      0.071 + 0.007 * i,
      0.153 + 0.059 * i,
      ['S', 'B', '03'][i],
      i === 1 ? ink : zinc,
    )
  dishes(b, [1.027, 0.934, -0.015], 0.125, 4, metal.ceramic(0x686456))
  g.pipe(gun, [-1.258, 0.658, 0.77], [-0.103, 0.658, 0.77], 0.016, n)
  for (const x of [-1.22, -0.142]) g.box(iron, [x, 0.658, 0.735], [0.053, 0.064, 0.119], 0.006)
  wipe(b, [-0.295, 0.656, 0.786], 0.316, 0.417, metal.cord(0x79776c), 0.37)
  ticket(b, [0.382, 0.704, 0.769], 0.113, 0.182, 771)
  // Deep wall lining, night-charge cupboards and roof exhaust.
  for (let j = 0; j < 13; j++) {
    const x = -1.297 + j * 0.217
    timber(b, [x, 1.578, -0.779], 0.21, 1.746, 0.062, 117 + j, shade(pine, 0.63))
  }
  cupboard(b, [0.591, 1.877, -0.467], 1.225, 0.513, 0.416, spruce)
  for (const s of sides) g.box(ink, [s * 1.224, 1.576, -0.638], [0.117, 1.393, 0.316], 0.01)
  g.box(zinc, [0.604, 1.879, -0.274], [1.218, 0.069, 0.495], 0.009)
  g.box(wick, [0.701, 1.841, -0.201], [0.821, 0.02, 0.166], 0.006)
  g.box(ink, [0.603, 1.871, -0.026], [1.179, 0.066, 0.084], 0.007)
  g.box(wick, [0.647, 1.857, 0.015], [0.916, 0.019, 0.013], 0.002)
  for (const x of [0.149, 0.389, 0.915, 1.079])
    g.box(gun, [x, 1.861, 0.016], [0.022, 0.065, 0.016], 0.002)
  for (let j = 0; j < 4; j++) {
    const x = 0.219 + j * 0.229
    g.box(iron, [x, 1.072, -0.632], [0.202, 0.298, 0.351], 0.009)
    flap(b, shade(spruce, 0.861 + 0.059 * j), [x, 1.111, -0.458], 0.19, 0.317, 0.022, 0.015)
    stencil(b, ['13', '20', 'C', '07'][j], [x, 1.139, -0.436], front, 0.037, bone)
    g.box(gun, [x, 1.209, -0.431], [0.074, 0.023, 0.022], 0.004)
  }
  g.box(zinc, [0.575, 1.292, -0.494], [1.091, 0.034, 0.216], 0.004)
  tube(
    ink,
    [
      [0.608, 1.299, -0.57],
      [0.617, 1.541, -0.555],
      [1.042, 1.594, -0.61],
      [1.085, 1.939, -0.589],
    ],
    0.018,
    0.046,
  )
  union(b, [0.614, 1.404, -0.558], Y, 0.018)
  g.box(ink, [-0.238, 1.393, -0.747], [0.364, 0.489, 0.107], 0.014)
  flap(b, spruce, [-0.238, 1.39, -0.697], 0.333, 0.411, 0.049, 0.014)
  stencil(b, 'REV', [-0.238, 1.493, -0.648], front, 0.046, bone)
  tube(
    gun,
    [
      [-0.36, 1.206, -0.662],
      [-0.36, 0.792, -0.539],
      [-0.727, 0.753, -0.47],
    ],
    0.021,
    0.086,
  )
  crockery(b)
  // Rain-shedding roof with a gravel stop, stepped coping and cowl.
  g.loft(
    slag,
    [
      [2.446, 1.734, 0.888, 0.316],
      [2.557, 1.876, 1.044, 0.422],
      [2.764, 1.91, 1.057, 0.417],
      [2.784, 1.879, 1.021, 0.403],
    ],
    [0, 0, -0.016],
    vertical,
  )
  g.loft(
    ink,
    [
      [2.774, 1.84, 0.983, 0.403],
      [2.827, 1.838, 0.976, 0.397],
      [2.832, 1.818, 0.956, 0.389],
    ],
    [0, 0, -0.021],
    vertical,
  )
  cast(g, marl, [0, 2.643, 1.052], front, 2.85, 0.214, 0.328, fine, { lot: 829, ties: [4, 1] })
  for (let j = -4; j <= 4; j++) {
    const x = 0.294 * j
    web(b, zinc, x, 0.031, 0.009, [
      [2.782, -0.937],
      [2.85, -0.836],
      [2.835, 0.925],
      [2.74, 0.99],
    ])
    screw(b, [x, 2.84, 0.667], Y, 0.007)
  }
  g.box(spruce, [0.731, 2.928, -0.039], [0.967, 0.224, 0.863], 0.032)
  g.box(ink, [0.731, 3.089, -0.039], [0.798, 0.138, 0.732], 0.029)
  for (let j = -1; j <= 1; j++)
    g.box(gun, [0.731, 3.05 + 0.052 * j, -0.039], [0.985, 0.031, 0.878], 0.008)
  g.box(zinc, [0.731, 3.151, -0.039], [0.934, 0.037, 0.845], 0.009)
  g.box(ink, [0.731, 3.169, -0.039], [0.807, 0.023, 0.714], 0.006)
  for (let j = -5; j <= 5; j++)
    g.box(gun, [0.731 + j * 0.069, 3.181, -0.039], [0.057, 0.016, 0.681], 0.002)
  for (const z of [-0.263, 0.147]) g.box(tin, [0.731, 3.191, z], [0.804, 0.015, 0.027], 0.002)
  for (const x of [-1.337, -0.907, -0.453]) {
    const q: V = [x, 2.835, -0.312]
    g.box(slag, q, [0.359, 0.086, 0.678], 0.011)
    g.box(gun, add(q, [0, 0.043, -0.142]), [0.221, 0.064, 0.478], 0.007)
    for (const s of sides) screw(b, add(q, [0.056 * s, 0.075, -0.039]), Y, 0.009)
  }
  for (const s of sides) {
    g.box(gun, [0.737 + s * 0.319, 2.913, 0.394], [0.127, 0.12, 0.043], 0.006)
    screw(b, [0.737 + s * 0.319, 2.913, 0.4155], Z, 0.013)
  }
  const drain = bezier(
    [-0.969, 2.772, 0.928],
    [-1.622, 2.566, 1.023],
    [-1.849, 2.937, 0.386],
    [-1.808, 2.559, 0.014],
    fine ? 26 : 8,
  )
  strand(g, oil, drain, 0.028, n)
  if (fine) {
    weep(g, [1.201, 0.882, 0.85], [0.004, -0.016, 0], Z, 0.012, 86, rust)
    scuff(g, [-0.976, 0.671, 0.78], [-0.734, 0.672, 0.78], Z, 0.003, 324, tin)
  }
}
