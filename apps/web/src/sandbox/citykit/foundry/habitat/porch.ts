import { Y, Z, add, type V } from '../../../vessel/geometry'
import { metal, press } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { bezier, front, shade, sides, strand, vertical } from '../form.ts'
import { cast, basalt, marl, slag } from '../mineral.ts'
import { scuff, weep } from '../wear.ts'
import {
  bone,
  bronze,
  copper,
  gun,
  hash,
  hide,
  ink,
  iron,
  legend,
  oil,
  oxide,
  screw,
  stencil,
  tin,
  union,
} from '../household/hardware.ts'
import {
  block,
  flap,
  flange,
  pilot,
  pine,
  rub,
  shale,
  spruce,
  ticket,
  timber,
  wick,
  zinc,
  type Bench,
} from './trim.ts'
import { sockets } from './threshold.ts'

/** Suspended biparting leaves. The two trolleys roll along an exposed
 * I section. The right hand leaf has a replacement zinc kick panel. */
function slider(b: Bench) {
  const { g, n, fine, tube, m } = b
  block(b, m.frame, 0, 1.416, -0.89, -0.547, 2.82, 2.717, 0.041)
  block(b, oil, 0, 1.253, -0.556, -0.518, 1.367, 2.292, 0.035)
  flange(b, [0, 1.27, 0], gun, [
    [-0.53, 0.719, 1.182, 0.042],
    [-0.303, 0.731, 1.19, 0.046],
    [-0.282, 0.705, 1.17, 0.044, tin],
    [-0.282, 0.668, 1.147, 0.037],
    [-0.29, 0.658, 1.141, 0.031],
    [-0.528, 0.658, 1.141, 0.031, ink],
  ])
  for (const s of sides) {
    const x = 0.329 * s
    block(b, ink, x, 1.247, -0.525, -0.434, 0.653, 2.214, 0.025)
    block(b, shade(spruce, 1 + s * 0.044), x, 1.254, -0.446, -0.41, 0.624, 2.158, 0.019)
    const c: V = [x, 1.405, -0.41]
    for (let j = -1; j < 2; j++) {
      const y = j * 0.49
      const centre = add(c, [0, y, 0])
      g.box(m.frame, centre, [0.548, 0.464, 0.015], 0.005)
      for (let k = -1; k <= 1; k++) {
        const q = add(centre, [k * 0.176, 0, 0.013])
        timber(
          b,
          q,
          0.165,
          0.442,
          0.013,
          41 + (j * 3 + k) * s,
          s < 0 ? metal.grit(0x5f4d40) : metal.grit(0x694e36),
        )
      }
      for (const a of sides) {
        const face = add(centre, [a * 0.225, 0, 0.018])
        g.box(spruce, face, [0.029, 0.462, 0.02], 0.002)
        if (fine) for (const end of sides) screw(b, add(face, [0, 0.211 * end, 0.01]), Z, 0.006)
      }
    }
    flap(b, s > 0 ? zinc : shade(spruce, 0.99), [x, 0.369, -0.415], 0.576, 0.363, 0.029, 0.019)
    for (let k = 0; k < 5; k++) {
      const f = -0.384 - (k % 2) * 0.0004
      g.box(s > 0 ? gun : ink, [x, 0.327 + 0.031 * k, f], [0.416, 0.016, 0.007], 0.002)
      if (fine)
        scuff(
          g,
          [x - 0.18, 0.322 + 0.031 * k, f + 0.0035],
          [x + 0.096, 0.322 + 0.031 * k, f + 0.0035],
          Z,
          0.002,
          121 + k,
        )
    }
    for (const a of sides)
      for (const t of sides) screw(b, [x + a * 0.256, 0.369 + t * 0.147, -0.386], Z, 0.008)
    rub(b, [x, 0.216, -0.386], 0.36, s + 42)
    // Interlocking astragals, pulled apart from inside.
    g.box(s < 0 ? tin : gun, [s * 0.026, 1.253, -0.4 - s * 0.006], [0.028, 2.137, 0.057], 0.005)
    const x1 = s * 0.134
    for (const y of [1.029, 1.311]) {
      g.band(ink, [x1, y, -0.407], 0, 0.05, 0.038, 0, 0.005, n, front)
      g.band(bronze, [x1, y, -0.407], 0.049, 0.062, 0.03, 0, 0.002, n, front)
    }
    tube(
      s < 0 ? bronze : iron,
      [
        [x1, 1.029, -0.349],
        [x1, 1.029, -0.27],
        [x1, 1.311, -0.27],
        [x1, 1.311, -0.349],
      ],
      0.016,
      0.034,
    )
    g.pipe(hide, [x1, 1.086, -0.27], [x1, 1.26, -0.27], 0.019, n)
    if (fine)
      for (let k = 0; k < 13; k++)
        g.band(
          shade(hide, 0.76),
          [x1, 1.093 + 0.013 * k, -0.27],
          -0.002,
          0.002,
          0.0198,
          0.0186,
          0,
          n,
          vertical,
        )
    const q: V = [x, 2.37, -0.382]
    g.box(gun, add(q, [0, -0.084, 0.002]), [0.108, 0.196, 0.04], 0.006)
    g.band(oil, q, -0.021, 0.031, 0.061, 0.022, 0.004, n + 4, front)
    g.band(iron, q, -0.027, 0.042, 0.033, 0, 0.004, n, front)
    screw(b, add(q, [0, 0, 0.042]), Z, 0.021)
    for (const a of sides) screw(b, add(q, [a * 0.027, -0.136, 0.022]), Z, 0.009)
  }
  for (const a of sides) g.box(iron, [0, 2.374 + a * 0.074, -0.359], [2.43, 0.028, 0.186], 0.004)
  g.box(ink, [0, 2.372, -0.47], [2.465, 0.17, 0.116], 0.008)
  for (const a of sides) g.box(gun, [0, 0.113, -0.43 + a * 0.064], [2.43, 0.034, 0.029], 0.004)
  // Transom sections have deep drip seals. The short pane has been blanked off.
  for (let k = -1; k <= 1; k++) {
    const c: V = [0.417 * k, 2.584, -0.471]
    block(b, oil, c[0], c[1], -0.552, -0.432, 0.414, 0.21, 0.017)
    press(
      g,
      tin,
      c,
      [
        [0.031, 0.404, 0.203, 0.019],
        [0.071, 0.386, 0.188, 0.015],
        [0.071, 0.36, 0.162, 0.013],
        [0.042, 0.35, 0.149, 0.012, ink],
      ],
      fine ? 5 : 1,
    )
    g.box(k < 0 ? shale : m.glass, add(c, [0, 0, 0.044]), [0.367, 0.169, 0.023], 0.006)
    if (k >= 0)
      for (let j = -1; j <= 1; j++)
        g.box(gun, add(c, [j * 0.086, 0, 0.072]), [0.011, 0.188, 0.014], 0.002)
    else legend(b, '17 B', add(c, [0, 0, 0.0555]), 0.064, spruce, bone)
  }
  const q: V = [-0.38, 1.523, -0.4]
  flap(b, ink, q, 0.164, 0.227, 0.062, 0.014)
  flap(b, zinc, add(q, [0, 0, 0.061]), 0.14, 0.195, 0.016, 0.011)
  g.band(gun, q, 0.065, 0.09, 0.049, 0, 0.003, n, front)
  g.band(m.glass, q, 0.085, 0.097, 0.035, 0, 0.002, n, front)
  g.box(pilot, add(q, [0, -0.071, 0.077]), [0.061, 0.008, 0.005])
  for (const a of sides) screw(b, add(q, [a * 0.052, 0.071, 0.077]), Z, 0.005)
  const box: V = [0.365, 1.403, -0.408]
  flap(b, spruce, box, 0.218, 0.586, 0.065, 0.025)
  g.box(oil, add(box, [0, 0.079, 0.064]), [0.162, 0.103, 0.014], 0.004)
  g.box(m.glass, add(box, [0, 0.081, 0.072]), [0.148, 0.088, 0.013], 0.003)
  stencil(b, 'LOCK', add(box, [0, 0.081, 0.0785]), front, 0.027, pilot)
  for (let j = 0; j < 4; j++)
    for (let k = -1; k <= 1; k++)
      g.box(
        j === 3 && k === 1 ? oxide : gun,
        add(box, [k * 0.044, 0.007 - 0.046 * j, 0.068]),
        [0.038, 0.034, 0.021],
        0.005,
      )
  g.box(tin, add(box, [0, -0.195, 0.065]), [0.129, 0.052, 0.02], 0.003)
  g.box(oil, add(box, [0, -0.198, 0.074]), [0.092, 0.012, 0.009], 0.001)
  ticket(b, [0.269, 1.962, -0.397], 0.144, 0.211, 11)
}

/** The wet mat has a vulcanised border. Coir is combed in two directions
 * and compressed in a bypass track close to the active half of the door. */
function mat(b: Bench) {
  const { g, fine } = b
  g.box(oil, [0, 0.099, 0.092], [0.994, 0.022, 0.532], 0.006)
  const rows = fine ? 31 : 13
  for (let i = 0; i < rows; i++) {
    const v = (i + 0.5) / rows
    const z = -0.154 + v * 0.492
    for (const s of sides) {
      const dy = 0.009 + 0.005 * hash(i, s, 9)
      const width = 0.458,
        y = 0.106 + dy * 0.5
      const stock = shade(pine, 0.69 + 0.37 * hash(i, s, 15))
      g.loft(
        stock,
        [
          [-width * 0.5, dy * 0.5, 0.19 / rows, 0.001, 0, s * -0.012],
          [width * 0.5, dy * 0.5, 0.19 / rows, 0.001, 0, s * 0.012],
        ],
        [s * 0.232, y, z],
      )
      if (fine)
        for (let k = 0; k < 14; k++) {
          const x = s * (0.012 + k * 0.031)
          const h = (0.002 + 0.005 * hash(i, k, 57)) * (s > 0 ? 0.87 : 1)
          const point: V = [x, 0.106 + dy, z - 0.012 * s + 0.024 * ((x - s * 0.232) / width + 0.5) * s]
          g.beam(
            shade(stock, 0.77 + hash(k, i, 903) * 0.39),
            add(point, [0, -0.002, 0]),
            add(point, [s * 0.011, h, 0.003]),
            0.004,
            0.003,
          )
        }
    }
  }
  for (const s of sides) {
    g.box(gun, [s * 0.605, 0.095, 0.171], [0.156, 0.02, 0.803], 0.004)
    for (let i = 0; i < 20; i++)
      g.box(iron, [s * 0.605, 0.107, 0.536 - 0.038 * i], [0.134, 0.011, 0.016], 0.002)
  }
}

function runoff(b: Bench) {
  const { g, tube, n, fine } = b
  const gutter: [number, number][] = [
    [3.16, -0.809],
    [3.05, 0.641],
    [2.906, 0.674],
    [2.906, 0.801],
    [3.036, 0.831],
    [3.037, 0.851],
  ]
  web(b, zinc, -0.098, 3.425, 0.021, gutter)
  web(b, ink, -0.094, 3.486, 0.052, [
    [3.057, -0.655],
    [2.952, 0.604],
    [2.908, 0.635],
  ])
  for (const x of [-1.51, -0.947, -0.49, 0.28, 0.911, 1.443]) {
    web(b, gun, x, 0.051, 0.024, [
      [2.937, 0.529],
      [2.867, 0.654],
      [2.867, 0.83],
      [3.054, 0.864],
      [3.056, 0.787],
    ])
    screw(b, [x, 3.0674, 0.815], Y, 0.009)
  }
  const x = -1.635
  tube(
    copper,
    [
      [x, 0.131, 0.549],
      [x, 2.548, 0.549],
      [x, 2.56, 0.745],
      [x, 2.92, 0.745],
    ],
    0.059,
    0.086,
  )
  for (const y of [0.343, 1.907, 2.414]) {
    union(b, [x, y, 0.549], Y, 0.06)
    g.box(gun, [x, y, 0.382], [0.124, 0.043, 0.28], 0.007)
    g.box(ink, [x, y, 0.249], [0.183, 0.14, 0.061], 0.009)
    for (const s of sides) screw(b, [x + 0.063 * s, y, 0.2795], Z, 0.009)
  }
  g.band(gun, [x, 2.883, 0.745], -0.06, 0.022, 0.081, 0.057, 0.004, n, vertical)
  g.box(ink, [x, 0.114, 0.549], [0.295, 0.074, 0.295], 0.016)
  g.band(iron, [x, 0.156, 0.549], -0.017, 0.036, 0.108, 0.056, 0.006, n, vertical)
  const cap: V = [-1.16, 2.042, 0.23]
  block(b, ink, cap[0], cap[1], 0.201, 0.321, 0.523, 0.596, 0.018)
  block(b, spruce, cap[0], cap[1], 0.306, 0.349, 0.506, 0.518, 0.02)
  for (const s of sides)
    for (const t of sides) screw(b, add(cap, [s * 0.217, t * 0.228, 0.119]), Z, 0.0095)
  const case1: V = [-1.215, 2.066, 0.345]
  flap(b, gun, case1, 0.273, 0.269, 0.052, 0.031)
  g.band(oil, case1, 0.046, 0.081, 0.109, 0, 0.005, n * 2, front)
  g.band(ink, case1, 0.07, 0.102, 0.094, 0, 0.005, n * 2, front)
  g.band(bone, case1, 0.099, 0.109, 0.079, 0, 0.004, n * 2, front)
  g.band(bronze, case1, 0.086, 0.128, 0.101, 0.079, 0.003, n * 2, front)
  stencil(b, '0647', add(case1, [0, 0.017, 0.109]), front, 0.026, ink)
  g.box(oxide, add(case1, [0.026, -0.038, 0.11]), [0.039, 0.01, 0.005])
  legend(b, 'WATER', [-1.218, 1.879, 0.349], 0.038)
  for (const s of sides) {
    const x = -1.17 + s * 0.066
    g.pipe(tin, [x, 2.319, 0.271], [x, 2.787, 0.271], 0.023, n)
    union(b, [x, 2.453, 0.271], Y, 0.023)
  }
  if (fine) {
    weep(g, [-1.377, 1.814, 0.349], [0.001, -0.023, 0], Z, 0.019)
    rub(b, [-1.224, 2.26, 0.349], 0.309, 31)
  }
}

export function rain(b: Bench) {
  const { g, fine, m } = b
  g.loft(
    slag,
    [
      [0, 1.741, 0.781, 0.12],
      [0.024, 1.784, 0.827, 0.138],
      [0.083, 1.799, 0.837, 0.142],
      [0.093, 1.779, 0.817, 0.154],
    ],
    [0, 0, -0.047],
    vertical,
  )
  g.box(iron, [-0.176, 0.041, 0.785], [2.431, 0.069, 0.036], 0.006)
  for (const z of [-0.828, -0.731]) g.box(ink, [0, 2.721, z], [3.237, 0.276, 0.086], 0.011)
  cast(g, marl, [-1.238, 1.47, 0.24], front, 1.081, 2.815, 1.075, fine, {
    lot: 183,
    batter: [0.076, 0.068],
    ties: [2, 3],
  })
  cast(g, slag, [1.182, 1.412, 0.176], front, 0.995, 2.688, 0.996, fine, {
    lot: 133,
    batter: [0.096, 0.065],
    ties: [2, 2],
  })
  cast(g, basalt, [-0.074, 2.829, 0.556], front, 3.498, 0.291, 1.366, fine, {
    lot: 131,
    batter: [-0.012, 0.081],
    ties: [5, 1],
  })
  g.loft(
    ink,
    [
      [-0.838, 1.557, 0.131, 0.04, 0, 0.059],
      [-0.186, 1.49, 0.166, 0.046, -0.07, 0.08],
      [0.529, 1.448, 0.061, 0.039, -0.111, 0.12],
    ],
    [0, 2.921, 0],
    front,
  )
  g.box(m.panel, [-0.5, 3.139, -0.523], [1.476, 0.223, 0.57], 0.023)
  for (let j = -1; j < 2; j++) {
    g.box(ink, [-0.504 + j * 0.482, 3.251, -0.558], [0.435, 0.037, 0.403], 0.005)
    for (const s of sides)
      g.box(gun, [-0.504 + j * 0.482 + s * 0.132, 3.279, -0.558], [0.073, 0.034, 0.438], 0.006)
  }
  g.box(m.frame, [0.933, 3.135, -0.422], [1.249, 0.343, 0.774], 0.036)
  web(b, gun, 0.943, 1.298, 0.031, [
    [3.307, -0.817],
    [3.392, -0.026],
    [3.312, 0.025],
  ])
  for (let i = 0; i < 9; i++) g.box(zinc, [0.46 + i * 0.113, 3.21, -0.028], [0.071, 0.18, 0.052], 0.005)
  g.box(ink, [-0.063, 2.72, 0.158], [1.452, 0.148, 0.291], 0.022)
  g.box(iron, [-0.063, 2.665, 0.189], [1.387, 0.054, 0.216], 0.006)
  g.box(wick, [-0.063, 2.631, 0.198], [1.282, 0.019, 0.113], 0.007)
  for (let j = -4; j <= 4; j++)
    web(b, gun, -0.061 + j * 0.153, 0.026, 0.011, [
      [2.704, 0.064],
      [2.604, 0.098],
      [2.604, 0.286],
      [2.714, 0.297],
    ])
  // Occupied service chase, open on the right. Leave the rack pocket unobstructed.
  for (let j = 0; j < 3; j++) {
    const y = 1.927 + j * 0.22
    g.box(ink, [1.149, y, 0.185], [0.757, 0.193, 0.082], 0.014)
    g.box(shade(spruce, 1 + 0.046 * j), [1.15, y, 0.237], [0.728, 0.178, 0.076], 0.014)
    g.box(gun, [1.058, y + 0.003, 0.276], [0.244, 0.027, 0.036], 0.004)
    legend(b, '17 ' + ['A', 'B', 'C'][j], [1.383, y, 0.275], 0.033, ink, bone)
    for (const s of sides) screw(b, [1.15 + s * 0.317, y + 0.044, 0.275], Z, 0.007)
    if (j === 1) ticket(b, [1.103, y + 0.003, 0.2935], 0.126, 0.153, 91)
  }
  const cord = bezier(
    [0.877, 2.416, 0.241],
    [0.701, 2.652, 0.457],
    [1.339, 2.431, 0.428],
    [1.357, 2.717, 0.279],
    fine ? 17 : 6,
  )
  strand(g, oil, cord, 0.014, 8)
  slider(b)
  runoff(b)
  sockets(b, 0.24, 0.176)
  mat(b)
}
