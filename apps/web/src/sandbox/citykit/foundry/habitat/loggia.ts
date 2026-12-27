import { X, Y, Z, add, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { bezier, front, shade, sides, skin, strand, vertical } from '../form.ts'
import { cast } from '../mineral.ts'
import {
  bone,
  copper,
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
  union,
} from '../household/hardware.ts'
import { weep } from '../wear.ts'
import { board, cup, dishes, tinware } from './galley.ts'
import { block, flap, ironstone, rub, wick, zinc, type Bench } from './trim.ts'
import { wipe } from './tools.ts'

const red = metal.grit(0x754a34)
const ochre = metal.grit(0x906746)
const fireclay = metal.ceramic(0x965634)
const cord = metal.cord(0x584533)
const calcite = metal.grit(0x968871)

/** Counterbalanced cloth stretches between the heavy west cheek and
 * the light exposed strut. Side tension and gravity oppose each other. */
function shadeWing(b: Bench) {
  const { g, n, fine } = b
  const uSteps = fine ? 49 : 15,
    vSteps = fine ? 41 : 13
  const at = (u: number, v: number): V => {
    const x = -1.634 + 3.298 * u - 0.173 * v * (u - 0.5)
    const z = -0.709 + 1.641 * v + 0.079 * Math.sin(u * Math.PI) * v
    const sag = Math.sin(u * Math.PI) * (0.113 + 0.182 * Math.sin(v * Math.PI))
    const h = 2.998 - 0.106 * u - 0.298 * v + 0.084 * u * v - sag + 0.018 * Math.sin(27 * u + 2 * v)
    return [x, h, z]
  }
  const rows = Array.from({ length: vSteps + 1 }, (_, j) =>
    Array.from({ length: uSteps + 1 }, (_, k) => at(k / uSteps, j / vSteps)),
  )
  const paint = (j: number, k: number) => {
    const u = k / uSteps,
      v = j / vSteps
    return shade(
      v < 0.045 || v > 0.901 || u < 0.063 || u > 0.936 ? metal.cord(0x3a3632) : cord,
      0.832 + 0.182 * hash(k, j, 17) + (u > 0.631 && u < 0.698 ? 0.17 : 0),
    )
  }
  skin(g, rows, paint, false, true)
  const outer = rows.map((row) => row.map((p) => add(p, [0, -0.009, 0])))
  skin(g, outer, (j, k) => shade(paint(j, k), 0.74))
  for (const j of [0, vSteps]) strand(g, hide, rows[j], 0.024, n)
  for (const u of [0, 0.315, 0.701, 1]) {
    const rail = Array.from({ length: vSteps + 1 }, (_, i) => at(u, i / vSteps))
    strand(g, u === 0 || u === 1 ? ink : hide, rail, u === 0 || u === 1 ? 0.033 : 0.012, n)
  }
  for (let j = 0; j < 7; j++) {
    const u = j / 6,
      p = at(u, 1)
    g.band(iron, p, -0.021, 0.019, 0.053, 0.019, 0.004, n, front)
    screw(b, add(p, [0, 0, 0.019]), Z, 0.013)
    if (fine)
      strand(
        g,
        shade(cord, 1.32),
        Array.from({ length: 13 }, (_, i) => at(u, i / 12)),
        0.006,
        7,
      )
  }
  for (const s of sides) {
    const tip = at(s < 0 ? 0 : 1, 1)
    const a: V = [s * 1.616, 0.741, -0.039]
    const z: V = [s * 1.593, 2.374, -0.641]
    g.beam(gun, a, tip, 0.083, 0.083, 0.012)
    g.beam(ink, z, tip, 0.121, 0.069, 0.011)
    g.box(iron, tip, [0.143, 0.126, 0.138], 0.016)
    screw(b, add(tip, [0, 0, 0.069]), Z, 0.024)
    const cable = bezier(
      add(tip, [0, 0.03, 0]),
      add(tip, [0.031 * s, 0.133, -0.338]),
      [1.676 * s, 3.072, -0.327],
      [1.673 * s, 2.926, -0.71],
      fine ? 18 : 7,
    )
    strand(g, oil, cable, 0.016, n)
  }
}

/** A ceramic winnowing wall and deep masonry returns. The left screen
 * has chipped teeth, a missing vane and a rim stiffened with sheet. */
function cheek(b: Bench) {
  const { g, n, fine } = b
  cast(g, red, [-1.534, 1.316, 0.039], front, 0.743, 2.527, 0.937, fine, {
    lot: 45,
    ties: [2, 3],
    batter: [0.187, 0.112],
  })
  cast(g, ochre, [1.448, 1.194, -0.306], front, 0.694, 2.183, 0.648, fine, {
    lot: 317,
    ties: [2, 2],
    batter: [0.137, 0.018],
  })
  for (const s of sides) {
    const x = 1.591 * s
    g.pipe(gun, [x, 0.671, -0.664], [x, 3.124, -0.664], 0.064, n)
    g.box(ink, [x, 2.912, -0.642], [0.332, 0.238, 0.291], 0.023)
    g.box(red, [x, 3.063, -0.651], [0.259, 0.147, 0.287], 0.027)
    for (const y of [0.921, 1.969, 2.297]) {
      g.box(ink, [x, y, -0.521], [0.208, 0.09, 0.417], 0.009)
      g.band(tin, [x, y, -0.662], -0.051, 0.051, 0.086, 0.057, 0.005, n, vertical)
    }
  }
  g.box(ink, [-1.506, 2.599, -0.369], [0.459, 0.087, 0.869], 0.012)
  g.box(iron, [-1.471, 2.683, -0.509], [0.251, 0.141, 0.283], 0.022)
  g.box(gun, [-1.136, 1.662, -0.659], [0.418, 0.103, 0.271], 0.011)
  for (const x of [-1.202, -1.073]) {
    g.pipe(gun, [x, 0.946, -0.598], [x, 2.391, -0.598], 0.031, n)
    for (const y of [1.211, 1.976]) union(b, [x, y, -0.598], Y, 0.031)
    g.box(ink, [x, 1.389, -0.571], [0.109, 0.307, 0.137], 0.017)
    g.box(iron, [x, 1.391, -0.503], [0.061, 0.198, 0.031], 0.011)
  }
  for (let k = 0; k < 6; k++) {
    const z = 0.041 + 0.14 * k
    const x = -1.572 + 0.037 * k
    if (k !== 3) {
      g.loft(
        shade(fireclay, 0.876 + 0.064 * (k % 3)),
        [
          [0.858 + 0.006 * k, 0.034, 0.091, 0.014],
          [1.057, 0.041, 0.101, 0.016, 0.052],
          [2.053, 0.032, 0.099, 0.008, -0.031],
          [2.159 - 0.006 * k, 0.029, 0.088, 0.013, -0.043],
        ],
        [x, 0, z],
        vertical,
      )
      g.box(gun, [x - 0.018, 1.957, z], [0.067, 0.108, 0.152], 0.011)
    }
  }
  for (const y of [0.988, 2.041]) {
    g.beam(iron, [-1.655, y, 0.004], [-1.454, y, 0.894], 0.079, 0.086, 0.009)
    g.beam(gun, [-1.581, y, -0.049], [-1.253, y, 0.87], 0.063, 0.051, 0.01)
  }
  g.box(ink, [-1.378, 1.536, 0.864], [0.211, 1.181, 0.141], 0.014)
  g.box(ochre, [-1.378, 1.641, 0.928], [0.153, 0.842, 0.097], 0.019)
  for (const y of [1.334, 1.968]) screw(b, [-1.378, y, 0.9765], Z, 0.018)
  // Angled baffles across the back of the hot worktop.
  for (const x of [-0.887, 0.952]) g.box(gun, [x, 1.604, -0.65], [0.061, 1.325, 0.238], 0.006)
  for (let j = 0; j < 10; j++) {
    const y = 0.979 + j * 0.128
    const stock = shade(j === 4 ? red : ochre, 0.72 + 0.201 * hash(43, j, 12))
    g.loft(
      stock,
      [
        [-0.944, 0.062, 0.093, 0.016, -0.023],
        [0.721, 0.058, 0.106, 0.019, -0.014],
        [1.126, 0.042, 0.072, 0.008, 0.023],
      ],
      [0, y, -0.563],
    )
  }
}

function drainer(b: Bench) {
  const { g, n, fine, tube } = b
  web(b, zinc, -0.773, 0.829, 0.017, [
    [1.173, -0.093],
    [0.942, -0.073],
    [0.979, 0.681],
    [1.015, 0.696],
  ])
  for (const x of [-1.156, -0.896, -0.58, -0.387])
    g.pipe(gun, [x, 0.956, -0.053], [x, 0.984, 0.686], 0.014, n)
  for (let j = 0; j < 12; j++) {
    const y = 0.962 + j * 0.0028,
      z = -0.041 + j * 0.062
    g.box(tin, [-0.772, y, z], [0.774, 0.018, 0.032], 0.004)
  }
  const p: V = [-0.933, 0.994, 0.522]
  g.band(ink, p, -0.039, 0.011, 0.166, 0, 0.004, n + 6, vertical)
  dishes(b, add(p, [0, 0.011, 0]), 0.159, 7, fireclay)
  g.band(ink, [-0.58, 0.985, 0.414], -0.026, 0.012, 0.132, 0, 0.004, n + 6, vertical)
  dishes(b, [-0.58, 0.997, 0.414], 0.119, 3)
  for (const s of sides) {
    const z = s * 0.063 + 0.139
    g.box(iron, [-0.722, 0.999, z], [0.797, 0.06, 0.048], 0.004)
  }
  // Standing plates sit in forks with a true central opening.
  for (let j = 0; j < 5; j++) {
    const x = -0.956 + j * 0.114
    g.turn(
      j === 3 ? red : metal.ceramic(0x807c65),
      [x, 1.139, 0.131],
      [
        [-0.021, 0],
        [-0.021, 0.066],
        [-0.006, 0.097],
        [0.016, 0.127],
        [0.024, 0.118],
        [0.007, 0.086],
        [0.005, 0],
      ],
      n * 2,
      [X, Y, Z],
    )
    tube(
      gun,
      [
        [x - 0.038, 1.011, 0.066],
        [x - 0.038, 1.112, 0.066],
        [x - 0.031, 1.112, 0.207],
        [x - 0.031, 1.007, 0.207],
      ],
      0.008,
      0.017,
    )
  }
  tube(
    gun,
    [
      [-1.155, 0.774, 0.394],
      [-1.155, 0.774, 0.811],
      [-0.511, 0.774, 0.811],
      [-0.511, 0.771, 0.477],
    ],
    0.018,
    0.064,
  )
  wipe(b, [-0.694, 0.773, 0.812], 0.289, 0.541, metal.cord(0x66685f), 1.71)
  if (fine) for (const x of [-1.073, -0.802, -0.688]) screw(b, [x, 0.994, 0.699], Z, 0.006)
}

export function lee(b: Bench) {
  const { g, n, fine, tube } = b
  // Exposed triangular corbels cross an open lower volume.
  block(b, ironstone, 0, 1.447, -1.09, -0.779, 0.411, 1.643, 0.095)
  for (const y of [0.476, 1.657, 2.537]) {
    g.box(ink, [0.017, y, -0.86], [3.378, 0.141, 0.26], 0.014)
    for (const x of [-1.389, -0.389, 0.649, 1.311]) {
      g.box(gun, [x, y, -0.982], [0.197, 0.239, 0.137], 0.013)
      for (const s of sides) screw(b, [x, y + s * 0.082, -1.0505], [0, 0, -1], 0.016)
    }
  }
  for (const x of [-1.457, -0.294, 1.317]) {
    g.loft(
      red,
      [
        [-0.939, 0.207, 0.382, 0.049, 0, 0.396],
        [-0.277, 0.168, 0.416, 0.04, 0, 0.424],
        [0.726, 0.137, 0.138, 0.048, 0, 0.693],
      ],
      [x, 0, 0],
      front,
    )
    g.box(ink, [x, 0.048, -0.663], [0.422, 0.096, 0.519], 0.018)
    g.box(calcite, [x, 0.601, 0.656], [0.301, 0.237, 0.312], 0.022)
    g.box(gun, [x, 0.679, 0.794], [0.25, 0.111, 0.092], 0.008)
    for (const s of sides) screw(b, [x + 0.073 * s, 0.679, 0.84], Z, 0.018)
  }
  cast(g, ironstone, [-0.31, 0.792, 0.793], front, 2.831, 0.171, 1.461, fine, {
    lot: 612,
    ties: [4, 1],
  })
  g.box(red, [0.658, 0.79, 0.132], [2.126, 0.151, 1.537], 0.019)
  g.box(ink, [0.61, 0.875, 0.113], [2.073, 0.06, 1.437], 0.009)
  g.box(calcite, [0.911, 0.895, 0.443], [0.986, 0.078, 0.822], 0.016)
  g.box(ironstone, [0.021, 0.907, 0.194], [0.627, 0.058, 1.172], 0.012)
  board(b, [0.021, 0.936, 0.373], 0.536, 0.579)
  cup(b, [-0.084, 0.966, 0.402], red, 1)
  cup(b, [0.116, 0.966, 0.244], gun, -1)
  g.box(ink, [-0.72, 0.887, 0.156], [1.11, 0.083, 1.093], 0.012)
  g.box(gun, [-0.749, 0.92, 0.274], [0.938, 0.046, 0.896], 0.008)
  g.box(fireclay, [0.335, 0.972, -0.249], [1.811, 0.222, 0.417], 0.013)
  for (let j = 0; j < 4; j++) {
    const p: V = [-0.308 + j * 0.344, 1.083, -0.238]
    tinware(
      b,
      p,
      0.109,
      0.173 + 0.068 * (j % 2),
      ['R', '12', 'C', 'S'][j],
      j === 1 ? fireclay : calcite,
    )
    g.band(ink, p, 0.161 + 0.068 * (j % 2), 0.181 + 0.068 * (j % 2), 0.112, 0.097, 0.001, n, vertical)
  }
  // Independent reading lamp hangs from a cable fixed to the back rail.
  g.box(gun, [0.341, 2.245, -0.492], [2.181, 0.111, 0.194], 0.012)
  tube(
    copper,
    [
      [0.913, 0.316, -0.832],
      [0.913, 2.241, -0.861],
      [0.913, 2.266, 0.047],
      [0.913, 2.061, 0.047],
    ],
    0.034,
    0.087,
  )
  union(b, [0.913, 2.266, -0.171], Z, 0.034)
  const p: V = [0.913, 2.061, 0.047]
  g.turn(
    ink,
    p,
    [
      [-0.114, 0.223],
      [-0.091, 0.226],
      [-0.036, 0.143],
      [0.021, 0.066],
      [0.026, 0],
    ],
    n + 8,
    vertical,
  )
  g.band(wick, p, -0.123, -0.084, 0.206, 0, 0.015, n + 6, vertical)
  g.band(oxide, p, -0.094, -0.072, 0.221, 0.191, 0.002, n + 8, vertical)
  cheek(b)
  shadeWing(b)
  drainer(b)
  const tag: V = [1.469, 1.545, -0.309]
  flap(b, ink, tag, 0.243, 0.442, 0.078, 0.016)
  flap(b, red, add(tag, [0, 0, 0.071]), 0.223, 0.392, 0.018, 0.023)
  stencil(b, '8', add(tag, [0, 0.052, 0.089]), front, 0.121, bone)
  if (fine) {
    rub(b, add(tag, [0, -0.085, 0.089]), 0.114, 17)
    weep(g, add(tag, [0.079, 0.107, 0.089]), [0.001, -0.092, 0], Z, 0.018, 418)
  }
}
