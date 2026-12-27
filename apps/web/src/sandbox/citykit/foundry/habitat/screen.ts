import { Y, Z, add, mul, sub, unit, type V, type Axes } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { front, lateral, shade, sides, skin, strand, tau, vertical, bezier } from '../form.ts'
import { cast } from '../mineral.ts'
import {
  bone,
  bronze,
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
} from '../household/hardware.ts'
import { scuff, weep } from '../wear.ts'
import { block, flap, ironstone, rub, wick, type Bench } from './trim.ts'
import { sockets } from './threshold.ts'

const fireclay = metal.grit(0x8d6247)
const brine = metal.grit(0x654436)
const washed = metal.satin(0x7f664f)
const cloth = metal.cord(0x725a45)
const patch = metal.cord(0x4d4b3d)
const shale = metal.ceramic(0x533c32)

/** A woven roll-down privacy blind is drawn over the shut inner door.
 * The unrolled portion climbs into the drum between edge cables. Stitched
 * repairs and faded oxide bands belong to the curved cloth surface. */
function blind(b: Bench) {
  const { g, fine, n } = b
  block(b, ink, 0, 1.334, -0.89, -0.634, 1.76, 2.594, 0.036)
  for (const s of sides) {
    block(b, brine, s * 0.341, 1.215, -0.661, -0.56, 0.671, 2.177, 0.041)
    for (let j = -1; j <= 1; j++)
      block(b, fireclay, s * 0.341, 1.204 + j * 0.635, -0.579, -0.538, 0.582, 0.534, 0.033)
    for (let j = 0; j < 4; j++) {
      const x = s * (0.083 + j * 0.173)
      g.box(shale, [x, 1.21, -0.534], [0.036, 2.12, 0.04], 0.004)
    }
    g.box(gun, [0.694 * s, 1.229, -0.519], [0.092, 2.295, 0.184], 0.009)
    g.box(tin, [0.659 * s, 1.226, -0.468], [0.038, 2.232, 0.142], 0.005)
  }
  const c: V = [0, 2.349, -0.485]
  g.band(ink, c, -0.791, 0.791, 0.132, 0, 0.012, n * 2, lateral)
  g.band(cloth, c, -0.618, 0.618, 0.148, 0.12, 0.003, n * 2, lateral)
  for (const s of sides) {
    g.band(iron, c, s * 0.632 - 0.016, s * 0.632 + 0.016, 0.156, 0.128, 0.003, n * 2, lateral)
    g.pipe(gun, [0.615 * s, 0.158, -0.338], [0.615 * s, 2.344, -0.338], 0.012, n)
  }
  const at = (u: number, v: number, t = 0): V => {
    const x = (u - 0.5) * 1.181
    const y = 2.332 - 1.963 * v - 0.018 * Math.sin(u * 3.14) * v + 0.021 * u * v
    const z =
      -0.341 -
      0.092 * Math.sin(Math.PI * u) * Math.sin(3.14 * v) +
      0.007 * Math.sin(23 * u + 4 * v) * Math.sin(Math.PI * v)
    return [x, y, z + t]
  }
  const nx = fine ? 66 : 17,
    ny = fine ? 91 : 29
  const sheet = Array.from({ length: ny + 1 }, (_, i) =>
    Array.from({ length: nx + 1 }, (_, j) => at(j / nx, i / ny)),
  )
  skin(
    g,
    sheet,
    (i, j) => {
      const u = j / nx,
        v = i / ny
      const edge = u < 0.043 || u > 0.951 || v > 0.969
      const repair = u > 0.42 && u < 0.86 && v > 0.529 && v < 0.847
      const seam = (v > 0.211 && v < 0.242) || (v > 0.218 && v < 0.269 && j % 4 < 2)
      const val = hash(i, j, 471)
      return shade(
        edge || repair ? patch : seam ? metal.cord(0x562d22) : cloth,
        0.863 + 0.179 * val + 0.132 * (i % 3 === 0 ? 1 : 0.4),
      )
    },
    false,
    true,
  )
  for (const s of sides) {
    const x = 0.619 * s
    for (let i = 0; i < 9; i++) {
      const y = 0.403 + i * 0.236
      g.band(iron, [x, y, -0.338], -0.033, 0.033, 0.029, 0.011, 0.004, n, vertical)
      g.box(hide, [0.582 * s, y, -0.34], [0.079, 0.044, 0.017], 0.003)
      screw(b, [0.582 * s, y, -0.3315], Z, 0.005)
    }
  }
  for (const u of [0.027, 0.068, 0.94, 0.975])
    strand(
      g,
      hide,
      Array.from({ length: ny + 1 }, (_, i) => at(u, i / ny, 0.002)),
      0.005,
      6,
    )
  if (fine)
    for (const v of [0.033, 0.12, 0.293, 0.528, 0.849, 0.947]) {
      strand(
        g,
        shade(cloth, 0.58),
        Array.from({ length: nx + 1 }, (_, j) => at(j / nx, v, 0.002)),
        0.0035,
        6,
      )
      for (let j = 1; j < nx - 1; j += 2)
        g.beam(
          shade(cloth, 1.45),
          at((j - 0.25) / nx, v, 0.003),
          at((j + 0.43) / nx, v, 0.003),
          0.003,
          0.005,
        )
    }
  g.beam(gun, [-0.638, 0.331, -0.346], [0.637, 0.351, -0.346], 0.079, 0.047, 0.006)
  for (const s of sides)
    g.box(iron, [0.321 * s, 0.351 + s * 0.006, -0.335], [0.068, 0.081, 0.034], 0.003)
  const cord = bezier(
    [-0.321, 0.35, -0.324],
    [-0.221, 0.19, -0.201],
    [0.102, 0.123, -0.186],
    [0.321, 0.359, -0.324],
    fine ? 26 : 9,
  )
  strand(g, hide, cord, 0.013, n)
  g.pipe(oil, cord[Math.round(cord.length * 0.4)], cord[Math.round(cord.length * 0.56)], 0.016, n)
}

/** Two return leaves fold together along a vertical common spindle.
 * Protective ceramic slats lap shingle fashion over the steel web. */
function leaf(b: Bench, s: number) {
  const { g, n, fine, m } = b
  const hinge: V[] = [
    [s * 0.766, 0.171, -0.384],
    [s * 0.521, 0.171, -0.084],
    [s * 0.72, 0.171, 0.351],
  ]
  for (let j = 0; j < hinge.length; j++) {
    const p = hinge[j]
    g.band(iron, p, -0.061, 2.134, 0.023, 0, 0.003, n, vertical)
    for (let k = 0; k < 5; k++) {
      const y = 0.061 + 0.486 * k
      g.band(gun, p, y - 0.047, y + 0.048, 0.044, 0.019, 0.004, n, vertical)
      g.band(bronze, p, y + 0.031, y + 0.046, 0.048, 0.04, 0.001, n, vertical)
    }
    if (j === 2) continue
    const end = hinge[j + 1],
      axis = unit(sub(end, p))
    const normal: V = [-s * axis[2], 0, s * axis[0]]
    const frame: Axes = [mul(axis, s), Y, normal]
    const width = Math.hypot(...sub(end, p))
    const at = (u: number, v: number, z: number) =>
      add(add(add(p, mul(axis, width * u)), [0, v, 0]), mul(normal, z))
    g.box(ink, at(0.5, 1.038, 0), [width - 0.022, 2.074, 0.051], 0.005, frame)
    for (let k = 0; k < 8; k++) {
      const y = 0.184 + 0.241 * k
      const stock =
        k === 2 && s < 0 ? m.frame : shade(k === 6 ? m.inlay : shale, 0.87 + 0.25 * hash(k, j, s))
      g.box(stock, at(0.499, y, 0.034), [width - 0.071, 0.227, 0.043], 0.011, frame)
      g.box(washed, at(0.5, y - 0.088, 0.053), [width - 0.094, 0.024, 0.021], 0.005, frame)
      if (fine) for (const u of [0.186, 0.811]) screw(b, at(u, y + 0.071, 0.0555), normal, 0.008, iron)
      if (fine && k % 3 === 0)
        scuff(g, at(0.181, y - 0.092, 0.0635), at(0.661, y - 0.09, 0.0635), normal, 0.005, k + 12)
    }
    g.box(brine, at(0.5, 1.019, -0.032), [width - 0.047, 1.978, 0.024], 0.009, frame)
    for (const k of [0, 1, 2])
      g.box(
        gun,
        at(0.5, 0.224 + j * 0.129 + k * 0.783, -0.052),
        [width - 0.131, 0.079, 0.041],
        0.005,
        frame,
      )
  }
}

function counterweight(b: Bench) {
  const { g, n, tube } = b
  const x = -1.579
  const c: V = [x, 2.755, 0.291]
  g.beam(ink, [x, 2.636, -0.431], [x, 2.678, 0.408], 0.163, 0.118, 0.018)
  g.band(oil, c, -0.036, 0.038, 0.182, 0, 0.005, n * 2, front)
  for (const s of sides) {
    g.band(iron, c, 0.047 * s - 0.016, 0.047 * s + 0.016, 0.194, 0.065, 0.004, n * 2, front)
    g.pipe(tin, add(c, [s * 0.17, 0, 0]), add(c, [s * 0.17, -1.148, 0]), 0.012, n)
  }
  g.band(bronze, c, -0.134, 0.104, 0.067, 0, 0.004, n, front)
  screw(b, add(c, [0, 0, 0.104]), Z, 0.031)
  for (let j = 0; j < 6; j++) {
    const a = (tau * j) / 6
    screw(b, add(c, [0.128 * Math.cos(a), 0.128 * Math.sin(a), 0.063]), Z, 0.01)
  }
  g.pipe(hide, [-1.409, 1.669, 0.291], [-1.409, 0.478, 0.291], 0.013, n)
  tube(
    iron,
    [
      [-1.409, 0.536, 0.291],
      [-1.409, 0.405, 0.291],
      [-1.369, 0.405, 0.185],
    ],
    0.016,
    0.042,
  )
  const p: V = [x - 0.17, 1.618, 0.291]
  g.pipe(bronze, p, add(p, [0, 0.166, 0]), 0.028, n)
  g.band(ink, p, -0.549, 0.038, 0.051, 0, 0.005, n, vertical)
  for (let j = 0; j < 6; j++) {
    const y = -0.073 * j
    g.band(j === 0 ? oxide : ironstone, p, y - 0.064, y, 0.072, 0.044, 0.004, 8, vertical)
    g.band(iron, p, y - 0.071, y - 0.063, 0.061, 0.041, 0.001, 8, vertical)
  }
  for (const y of [1.146, 1.713]) {
    g.box(ink, [x - 0.079, y, 0.162], [0.203, 0.058, 0.276], 0.011)
    g.box(gun, [x - 0.079, y, 0.348], [0.201, 0.051, 0.118], 0.007)
    screw(b, [x - 0.079, y, 0.407], Z, 0.012)
  }
}

export function grit(b: Bench) {
  const { g, fine, n } = b
  // Low sloped sill. Exposed at the right to let grit escape the runner.
  g.loft(
    brine,
    [
      [0, 1.616, 0.544, 0.086],
      [0.077, 1.674, 0.591, 0.091],
      [0.121, 1.643, 0.536, 0.114],
    ],
    [0, 0, -0.239],
    vertical,
  )
  cast(g, fireclay, [-1.268, 1.483, 0.199], front, 0.873, 2.853, 1.014, fine, {
    lot: 53,
    batter: [0.115, 0.046],
    ties: [2, 3],
  })
  cast(g, ironstone, [1.244, 0.741, 0.182], front, 0.884, 1.428, 1.011, fine, {
    lot: 783,
    batter: [0.101, 0.02],
    ties: [2, 2],
  })
  cast(g, fireclay, [1.329, 1.638, 0.121], front, 0.724, 0.322, 0.924, fine, {
    lot: 732,
    batter: [0.016, -0.021],
    ties: [2, 1],
  })
  g.box(ink, [1.302, 1.461, -0.36], [0.679, 0.086, 0.863], 0.01)
  g.box(ink, [-1.238, 0.139, 0.126], [0.59, 0.112, 0.258], 0.021)
  g.loft(
    shale,
    [
      [0.271, 0.681, 0.055, 0.036, 0, 0.067],
      [0.374, 0.683, 0.064, 0.038, 0, 0.084],
      [0.744, 0.597, 0.041, 0.021, 0, 0.051],
      [0.815, 0.521, 0.026, 0.016, 0, 0.032],
    ],
    [0, 0, 0],
    front,
  )
  for (let j = -5; j <= 5; j++) {
    const x = j * 0.107
    g.beam(ironstone, [x, 0.136, 0.321], [x, 0.073, 0.736], 0.058, 0.07, 0.009)
    if (fine) g.beam(washed, [x, 0.154, 0.392], [x, 0.105, 0.717], 0.009, 0.018, 0.002)
  }
  block(b, ink, 0.867, 1.997, -0.806, -0.467, 0.217, 1.491, 0.072)
  for (const x of [0.886, 1.238]) {
    g.beam(gun, [x, 1.651, -0.615], [x - 0.446, 2.795, -0.541], 0.111, 0.167, 0.008)
    for (const y of [1.867, 2.33]) {
      const t = x - 0.39 * (y - 1.65)
      g.box(iron, [t, y, -0.489], [0.146, 0.086, 0.164], 0.007)
      screw(b, [t, y, -0.407], Z, 0.017)
    }
  }
  // A scavenged shed lintel and three spaced baffles. The last one
  // carries the light, inboard of the folded steel impact screen.
  g.loft(
    ink,
    [
      [-1.516, 0.123, 0.561, 0.047, 0, 0.153],
      [-0.816, 0.134, 0.514, 0.056, 0, 0.148],
      [0.481, 0.078, 0.486, 0.032, 0, 0.109],
      [1.341, 0.047, 0.337, 0.021, 0.009, 0.039],
    ],
    [0, 2.611, -0.465],
  )
  for (let j = 0; j < 3; j++) {
    const p: V = [-0.259, 2.746 + 0.127 * j, 0.14 - 0.29 * j]
    g.loft(
      shade(fireclay, 0.83 + 0.087 * j),
      [
        [-1.311, 0.039, 0.215, 0.017],
        [0.235, 0.043, 0.201, 0.026, 0, 0.071],
        [1.354, 0.033, 0.164, 0.019, 0, 0.137],
      ],
      p,
    )
    if (fine)
      for (const s of sides) {
        const q = add(p, [s * 0.753, 0.039, 0])
        screw(b, q, Y, 0.014)
      }
  }
  for (const x of [-1.237, -0.764, 0.429, 0.942]) {
    g.beam(washed, [x, 2.664, 0.236], [x, 3.084, -0.657], 0.076, 0.063, 0.004)
    g.box(iron, [x, 2.751, -0.547], [0.136, 0.527, 0.119], 0.015)
  }
  g.box(ink, [-0.145, 2.639, 0.149], [1.388, 0.11, 0.324], 0.012)
  g.box(wick, [-0.145, 2.618, 0.32], [0.862, 0.032, 0.023], 0.004)
  for (let k = -4; k <= 4; k++)
    g.box(gun, [-0.142 + k * 0.113, 2.636, 0.323], [0.018, 0.092, 0.054], 0.003)
  blind(b)
  for (const s of sides) leaf(b, s)
  counterweight(b)
  sockets(b, 0.199, 0.182)
  const p: V = [-1.131, 2.122, 0.199]
  flap(b, ink, p, 0.477, 0.664, 0.024, 0.021)
  flap(b, washed, add(p, [0, 0.018, 0.019]), 0.428, 0.552, 0.019, 0.012)
  for (const t of sides) for (const s of sides) screw(b, add(p, [s * 0.18, t * 0.234, 0.038]), Z, 0.012)
  stencil(b, '39', add(p, [0, 0.056, 0.038]), front, 0.173, bone)
  legend(b, 'WEST', add(p, [0, -0.124, 0.038]), 0.042)
  if (fine) {
    weep(g, add(p, [-0.18, 0.234, 0.038]), [0.021, -0.197, 0], Z, 0.015)
    rub(b, add(p, [0.011, 0.221, 0.038]), 0.277, 611)
  }
  const feed = bezier(
    [-1.028, 2.399, 0.208],
    [-1.033, 2.536, 0.524],
    [-0.874, 2.693, 0.127],
    [-0.721, 2.641, 0.14],
    fine ? 18 : 7,
  )
  strand(g, oil, feed, 0.021, n)
}
