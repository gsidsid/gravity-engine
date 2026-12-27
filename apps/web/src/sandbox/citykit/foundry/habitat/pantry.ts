import { X, Z, add, roll, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { front, sides, strand, tau, vertical } from '../form.ts'
import { cast } from '../mineral.ts'
import {
  bone,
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
import { weep } from '../wear.ts'
import { cup, cupboard, dishes, tinware } from './galley.ts'
import {
  block,
  blue,
  flap,
  flange,
  ironstone,
  pine,
  rub,
  spruce,
  ticket,
  timber,
  wick,
  zinc,
  type Bench,
} from './trim.ts'

export const cellar: V = [-0.278, 0.738, 0.114]

/** Slatted pantry with a wire safety screen occupying only the right
 * sliding track. Upper shelves are cool and the lower bin takes sacks. */
export function safe(b: Bench) {
  const { g, n, fine, tube } = b
  block(b, ink, 0, 0.061, -0.365, 0.305, 1.016, 0.122, 0.024)
  block(b, gun, 0, 0.979, -0.398, -0.317, 1.132, 1.831, 0.033)
  cupboard(b, [0.014, 0.103, 0.317], 1.026, 0.561, 0.675, spruce)
  g.box(iron, [0, 0.695, -0.019], [1.137, 0.086, 0.764], 0.008)
  for (const s of sides) {
    const x = 0.523 * s
    g.box(gun, [x, 0.978, -0.049], [0.079, 1.801, 0.64], 0.012)
    g.box(spruce, [x, 0.955, 0.29], [0.093, 1.843, 0.073], 0.009)
    timber(b, [x, 1.155, 0.338], 0.073, 1.177, 0.028, s + 23)
    for (const y of [0.771, 1.613]) {
      g.box(ink, [x, y, 0.342], [0.11, 0.124, 0.023], 0.004)
      screw(b, [x, y, 0.3535], Z, 0.015)
    }
    for (const y of [1.034, 1.574]) g.box(tin, [x, y, -0.296], [0.127, 0.173, 0.189], 0.009)
    tube(
      gun,
      [
        [x, 0.771, -0.188],
        [s * 0.586, 0.81, -0.154],
        [s * 0.586, 1.761, -0.15],
        [x, 1.838, -0.261],
      ],
      0.018,
      0.052,
    )
  }
  for (let j = 0; j < 2; j++) {
    const y = 1.274 + j * 0.314
    g.box(pine, [0, y, -0.037], [1.033, 0.033, 0.609], 0.005)
    g.pipe(tin, [-0.537, y + 0.074, 0.242], [0.538, y + 0.074, 0.242], 0.009, n)
    for (const s of sides) g.box(ink, [s * 0.444, y + 0.043, 0.239], [0.022, 0.114, 0.063], 0.003)
    for (let i = 0; i < 3; i++)
      tinware(
        b,
        [0.056 + i * 0.165, y + 0.0165, 0.058],
        0.073,
        0.173 + 0.033 * i,
        ['PEA', '30', 'MIL'][i],
        j ? tin : metal.ceramic(0x675847),
      )
  }
  dishes(b, [-0.308, 1.2905, 0.013], 0.143, 6)
  dishes(b, [-0.179, 1.6045, -0.11], 0.126, 3)
  cup(b, [-0.303, 1.6045, 0.132], spruce, -1)
  // Woven wire over the right half. An offset crossover leaves a
  // measurable parallax gap and keeps the two axes from z-fighting.
  const c: V = [0.228, 1.289, 0.346]
  flange(b, c, gun, [
    [-0.022, 0.248, 0.555, 0.019],
    [0.021, 0.248, 0.555, 0.019],
    [0.021, 0.209, 0.511, 0.013],
    [-0.019, 0.209, 0.511, 0.013],
  ])
  const count = fine ? 17 : 9
  for (let i = 0; i < count; i++) {
    const x = 0.024 + (0.404 * i) / (count - 1)
    g.pipe(iron, [x, 0.764, 0.342], [x, 1.82, 0.342], 0.0035, 6)
  }
  for (let i = 0; i < count * 2; i++) {
    const y = 0.789 + (1.002 * i) / (2 * count - 1)
    g.pipe(gun, [0.002, y, 0.348], [0.456, y, 0.348], 0.0035, 6)
  }
  for (const y of [0.814, 1.294, 1.789]) {
    g.box(spruce, [0.228, y, 0.361], [0.449, 0.058, 0.026], 0.003)
    for (const s of sides) screw(b, [0.228 + s * 0.18, y, 0.374], Z, 0.007)
  }
  g.box(ink, [0.006, 1.12, 0.368], [0.083, 0.274, 0.029], 0.004)
  tube(
    iron,
    [
      [0.007, 1.038, 0.371],
      [0.007, 1.038, 0.408],
      [0.007, 1.198, 0.408],
      [0.007, 1.198, 0.371],
    ],
    0.009,
    0.016,
  )
  // The blade at the top projects beyond the folded channel.
  web(b, ink, 0, 1.178, 0.036, [
    [1.768, -0.357],
    [1.904, -0.358],
    [1.887, 0.359],
    [1.795, 0.374],
  ])
  g.box(gun, [-0.007, 1.845, 0.365], [1.126, 0.094, 0.055], 0.006)
  for (let i = 0; i < 18; i++)
    g.box(oil, [-0.418 + i * 0.048, 1.849, 0.393], [0.031, 0.054, 0.011], 0.003)
  {
    const q: V = [-0.267, 0.522, 0.349]
    flap(b, tin, q, 0.241, 0.139, 0.013, 0.013)
    stencil(b, '12A', add(q, [0, 0.018, 0.013]), front, 0.042, ink)
    ticket(b, add(q, [0, -0.022, 0.013]), 0.116, 0.157, 309)
  }
  for (const s of sides) {
    const x = s * 0.556
    g.box(ink, [x, 0.56, -0.036], [0.039, 0.496, 0.426], 0.007)
    for (let j = 0; j < 10; j++)
      g.box(gun, [x + s * 0.024, 0.381 + j * 0.039, -0.041], [0.029, 0.021, 0.384], 0.003)
    const p: V = [x, 1.901, -0.075]
    g.box(spruce, p, [0.059, 0.056, 0.534], 0.006)
  }
  if (fine) weep(g, [-0.222, 0.524, 0.362], [0.004, -0.056, 0], Z, 0.009, 118)
}

/** Cold chest with a stepped condensate shelf and partially open door.
 * The shallow basket hangs in the liner on two removable wire lips. */
export function chest(b: Bench) {
  const { g, n, fine, tube } = b
  g.loft(
    ink,
    [
      [0, 0.471, 0.261, 0.123],
      [0.073, 0.531, 0.311, 0.11],
      [0.138, 0.518, 0.32, 0.104],
    ],
    [0, 0, -0.026],
    vertical,
  )
  g.loft(
    blue,
    [
      [0.109, 0.514, 0.31, 0.089],
      [0.278, 0.591, 0.376, 0.077],
      [0.514, 0.58, 0.38, 0.097],
      [0.606, 0.512, 0.35, 0.061],
    ],
    [0, 0, -0.014],
    vertical,
  )
  flange(
    b,
    [0, 0.562, -0.019],
    zinc,
    [
      [0, 0.561, 0.375, 0.097],
      [0.067, 0.562, 0.37, 0.09],
      [0.072, 0.481, 0.299, 0.06],
      [0.011, 0.466, 0.283, 0.053],
    ],
    vertical,
  )
  g.box(ink, [0, 0.601, 0.009], [0.946, 0.063, 0.594], 0.021)
  g.loft(
    metal.ceramic(0x8d9996),
    [
      [0.621, 0.296, 0.294, 0.061],
      [0.682, 0.304, 0.308, 0.049],
      [0.738, 0.281, 0.281, 0.041],
    ],
    [-0.227, 0, 0.054],
    vertical,
  )
  g.box(blue, [0.321, 0.727, -0.256], [0.461, 0.317, 0.236], 0.053)
  for (const s of sides) {
    const x = s * 0.446
    g.box(ink, [x, 0.345, 0.321], [0.123, 0.307, 0.108], 0.022)
    g.box(gun, [x, 0.356, 0.365], [0.092, 0.178, 0.049], 0.014)
    g.pipe(tin, [x, 0.363, 0.369], [x, 0.497, 0.389], 0.019, n)
    screw(b, [x, 0.3, 0.3895], Z, 0.009)
  }
  block(b, ink, 0, 0.353, 0.327, 0.368, 0.627, 0.191, 0.035)
  for (let j = -4; j <= 4; j++) g.box(zinc, [j * 0.062, 0.353, 0.373], [0.048, 0.124, 0.021], 0.004)
  g.box(wick, [0.172, 0.349, 0.384], [0.012, 0.09, 0.004], 0.002)
  const lid: V = [0.315, 0.901, -0.226]
  g.box(gun, lid, [0.532, 0.731, 0.121], 0.034, roll(-0.28))
  g.box(blue, add(lid, [0, 0, 0.041]), [0.493, 0.658, 0.096], 0.023, roll(-0.28))
  g.box(ink, add(lid, [0, 0.12, 0.081]), [0.386, 0.245, 0.062], 0.022, roll(-0.28))
  tube(
    iron,
    [
      [0.171, 1.121, -0.226],
      [0.171, 1.086, -0.081],
      [0.476, 1.086, -0.081],
      [0.476, 1.12, -0.226],
    ],
    0.018,
    0.044,
  )
  for (const y of [0.795, 0.954, 1.134])
    g.box(tin, [0.317, y, -0.205 - (y - 0.92) * 0.28], [0.318, 0.022, 0.17], 0.003, roll(-0.28))
  const c: V = [0.313, 0.672, 0.134]
  g.box(gun, add(c, [0, -0.026, 0]), [0.422, 0.081, 0.337], 0.021)
  g.box(ink, add(c, [0, 0.007, 0]), [0.384, 0.026, 0.315], 0.013)
  for (let j = -2; j <= 2; j++) {
    const x = 0.314 + j * 0.079
    tube(
      tin,
      [
        [x, 0.816, -0.067],
        [x, 0.654, -0.053],
        [x, 0.659, 0.309],
        [x, 0.823, 0.321],
      ],
      0.008,
      0.029,
    )
  }
  for (const z of [-0.052, 0.319]) {
    g.pipe(gun, [0.097, 0.811, z], [0.529, 0.811, z], 0.011, n)
    g.pipe(iron, [0.106, 0.772, z], [0.521, 0.772, z], 0.007, n)
  }
  for (let i = -1; i <= 1; i++) {
    const q = add(c, [i * 0.118, 0.02, -0.05 + 0.078 * Math.abs(i)])
    tinware(b, q, 0.054, i ? 0.145 : 0.167, ['A', 'B', 'L'][i + 1], i < 0 ? oxide : blue)
  }
  // The recirculating air path is external to the vacuum bin. A pair
  // of removable side strips protect the condenser during loading.
  for (const s of sides) {
    const x = s * 0.574
    g.box(ink, [x, 0.396, -0.041], [0.072, 0.281, 0.461], 0.023)
    for (let j = 0; j < 6; j++)
      g.box(gun, [0.607 * s, 0.287 + j * 0.042, -0.039], [0.026, 0.029, 0.414], 0.006)
    for (const z of [-0.181, 0.098]) {
      g.box(blue, [x, 0.421, z], [0.073, 0.34, 0.064], 0.008)
      screw(b, [s * 0.61, 0.529, z], [s, 0, 0], 0.014)
    }
    tube(
      zinc,
      [
        [s * 0.411, 0.56, -0.217],
        [s * 0.537, 0.618, -0.217],
        [s * 0.541, 0.674, 0.09],
        [s * 0.419, 0.531, 0.184],
      ],
      0.021,
      0.047,
    )
  }
  g.band(gun, [-0.184, 0.354, 0.317], 0.018, 0.071, 0.055, 0, 0.005, n, front)
  g.band(ink, [-0.184, 0.354, 0.317], 0.063, 0.084, 0.043, 0, 0.004, n, front)
  g.box(tin, [-0.184, 0.37, 0.402], [0.012, 0.034, 0.011], 0.002)
  flap(b, gun, [0.314, 0.944, -0.18], 0.143, 0.067, 0.075, 0.012)
  stencil(b, '07', [0.314, 0.944, -0.105], front, 0.03, bone)
  if (fine) rub(b, [0.106, 0.292, 0.368], 0.114, 14)
}

/** A porous storage vessel is cooled by evaporation through its wall.
 * A copper bypass keeps the outer wick damp. The tray is offset west
 * so a second ferment can be lifted without disturbing the bridle. */
export function crock(b: Bench) {
  const { g, n, fine, tube } = b
  const c: V = [0.279, 0, -0.012]
  cast(g, ironstone, [0.051, 0.116, 0.294], front, 1.057, 0.232, 0.682, fine, {
    lot: 713,
    ties: [3, 1],
    batter: [0.109, 0.041],
  })
  g.turn(
    ink,
    c,
    [
      [0.186, 0],
      [0.186, 0.259],
      [0.247, 0.323],
      [0.315, 0.336],
      [0.348, 0.301],
      [0.292, 0.266],
      [0.287, 0],
    ],
    n * 2,
    vertical,
  )
  g.turn(
    metal.grit(0x8c6445),
    c,
    [
      [0.268, 0],
      [0.271, 0.161],
      [0.339, 0.236],
      [0.479, 0.303],
      [0.671, 0.329],
      [0.894, 0.323],
      [1.087, 0.282],
      [1.194, 0.19],
      [1.244, 0.137],
      [1.307, 0.149],
      [1.345, 0.168],
      [1.39, 0.158],
      [1.394, 0.116],
      [1.337, 0.104],
      [1.209, 0.097],
      [1.186, 0],
    ],
    n * 2,
    vertical,
  )
  // Bias-woven wick net with a dry band at the inspection plate.
  for (const s of sides)
    for (let j = 0; j < 12; j++) {
      const phase = (tau * j) / 12
      const count = fine ? 21 : 7
      const path = Array.from({ length: count }, (_, i): V => {
        const t = i / (count - 1),
          a = s * t * 0.85 + phase
        const r = 0.311 + 0.023 * Math.sin(Math.PI * t)
        return add(c, [r * Math.sin(a), 0.502 + 0.512 * t, r * Math.cos(a)])
      })
      strand(g, s > 0 ? hide : ironstone, path, 0.0065, fine ? 6 : 5)
    }
  for (const y of [0.479, 0.964]) g.band(hide, c, y, y + 0.071, 0.331, 0.28, 0.005, n * 2, vertical)
  g.band(ink, c, 1.33, 1.409, 0.124, 0, 0.005, n, vertical)
  g.band(pine, c, 1.391, 1.437, 0.174, 0, 0.007, n + 4, vertical)
  g.band(gun, c, 1.413, 1.529, 0.041, 0, 0.008, n, vertical)
  g.pipe(hide, add(c, [-0.128, 1.501, 0]), add(c, [0.128, 1.501, 0]), 0.026, n)
  for (const s of sides) {
    const x = 0.279 + 0.264 * s
    g.beam(gun, [x, 0.315, 0.171], [x, 1.07, 0.171], 0.036, 0.059, 0.006)
    g.beam(zinc, [x, 0.316, -0.171], [x, 1.038, -0.171], 0.038, 0.042, 0.005)
    tube(
      gun,
      [
        [x, 0.278, -0.171],
        [x, 1.124, -0.171],
        [0.279 + s * 0.127, 1.417, 0],
      ],
      0.019,
      0.075,
    )
  }
  const tray: V = [-0.29, 0.719, 0.077]
  g.box(ink, tray, [0.521, 0.038, 0.513], 0.008)
  for (const z of [-0.127, 0.222]) {
    g.beam(iron, [-0.396, 0.244, z], [-0.488, 0.699, z], 0.061, 0.061, 0.006)
    g.beam(ink, [-0.449, 0.701, z], [-0.099, 0.262, z], 0.039, 0.057, 0.006)
  }
  const q: V = [-0.389, 0.782, -0.243]
  g.band(gun, q, -0.589, 0.269, 0.074, 0, 0.005, n + 4, vertical)
  g.band(metal.ceramic(0x835b3b), q, 0.239, 0.574, 0.146, 0, 0.014, n + 5, vertical)
  g.band(ink, q, 0.556, 0.591, 0.158, 0, 0.006, n + 5, vertical)
  g.band(copper, q, 0.58, 0.631, 0.079, 0, 0.004, n, vertical)
  tube(
    copper,
    [add(q, [0, 0.601, 0]), [-0.389, 1.532, -0.243], [-0.079, 1.527, -0.243], [0.061, 1.033, -0.131]],
    0.019,
    0.071,
  )
  union(b, [-0.237, 1.531, -0.243], X, 0.019)
  tube(
    gun,
    [
      [-0.419, 0.699, 0.218],
      [-0.431, 0.446, 0.318],
      [-0.199, 0.352, 0.319],
      [-0.044, 0.352, 0.187],
    ],
    0.021,
    0.077,
  )
  g.band(iron, q, 0.321, 0.346, 0.148, 0.141, 0.002, n + 5, vertical)
  g.band(gun, q, 0.49, 0.532, 0.15, 0.14, 0.004, n + 5, vertical)
  g.box(ink, [-0.39, 1.209, -0.104], [0.089, 0.151, 0.031], 0.005)
  screw(b, [-0.39, 1.211, -0.0885], Z, 0.013)
  const tap: V = [0.284, 0.492, 0.286]
  g.band(ink, tap, -0.027, 0.046, 0.068, 0, 0.007, n, front)
  g.band(copper, tap, 0.02, 0.102, 0.026, 0, 0.003, n, front)
  tube(
    gun,
    [
      [0.283, 0.489, 0.367],
      [0.283, 0.488, 0.4],
      [0.283, 0.444, 0.397],
    ],
    0.014,
    0.021,
  )
  g.pipe(iron, [0.216, 0.536, 0.362], [0.358, 0.536, 0.362], 0.011, n)
  g.pipe(oxide, [0.283, 0.492, 0.362], [0.283, 0.545, 0.362], 0.016, n)
  const plate: V = [0.277, 0.779, 0.297]
  flap(b, ironstone, plate, 0.202, 0.155, 0.038, 0.018)
  stencil(b, '25 L', add(plate, [0, 0.027, 0.038]), front, 0.036, bone)
  for (const s of sides) screw(b, add(plate, [s * 0.066, -0.033, 0.038]), Z, 0.009)
  if (fine) weep(g, add(plate, [0.066, -0.031, 0.038]), [-0.006, -0.039, 0], Z, 0.013)
}
