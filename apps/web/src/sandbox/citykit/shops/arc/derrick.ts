import { metal, formedTube } from '../../../port/metalwork'
import { X, Z, add, roll, along, type V } from '../../../vessel/geometry'
import { socketHead, strand, bezier, shade, tau } from '../../foundry/form.ts'
import { scuff, weep } from '../../foundry/wear.ts'
import { black, front, up, sides, bright, type Shop } from '../joinery.ts'
import { copper, tin, dry, presswork, cornerBolts, numerals, side } from '../bench.ts'
import { word } from '../signs.ts'
import { warning, gunmetal, blue, spindle } from './wheel.ts'

const cast = metal.grit(0x55453d)
const casing = metal.enamel(0x5f4631)
const abrasion = metal.grit(0x8c633a)
const iron = metal.satin(0x57534f)
const wire = metal.cord(0x302822)
const clay = metal.ceramic(0x935938)

function crane(s: Shop) {
  const { g, m, fine, w } = s
  const z = spindle[2],
    c: V = [0.704, 0, z]
  // Slung tower crane. The freight mast pivots on a pair of bearings cut
  // down from the old wheel press, one at the heel and one over the jib.
  g.loft(
    cast,
    [
      [0.073, 0.366, 0.702, 0.086],
      [0.271, 0.353, 0.646, 0.068],
      [0.686, 0.261, 0.461, 0.059],
      [0.867, 0.216, 0.403, 0.063],
    ],
    c,
    up,
  )
  g.turn(
    gunmetal,
    c,
    [
      [0.801, 0.207],
      [0.913, 0.248],
      [1.042, 0.201],
      [1.103, 0.227],
      [1.197, 0.177],
      [2.981, 0.19],
      [3.124, 0.26],
      [3.824, 0.221],
      [3.914, 0.197],
    ],
    fine ? 24 : 9,
    up,
  )
  for (const h of [0.929, 1.286, 2.816, 3.702]) {
    g.band(h > 3 ? warning : black, c, h - 0.084, h + 0.049, 0.266, 0.166, 0.012, fine ? 22 : 9, up)
  }
  g.loft(
    blue,
    [
      [2.353, 0.187, 0.169, 0.072],
      [2.723, 0.223, 0.208, 0.037],
      [3.628, 0.164, 0.193, 0.056],
      [3.891, 0.132, 0.171, 0.056],
    ],
    [0.641, 0, -0.034],
    up,
  )
  g.beam(iron, [0.683, 0.265, 0.818], [0.617, 3.672, -0.001], 0.161, 0.214, 0.024)
  g.beam(casing, [0.696, 2.926, 1.068], [0.62, 3.527, -0.149], 0.186, 0.164, 0.017)
  const count = fine ? 27 : 11
  for (const a of sides) {
    const p: V = [-0.66, 3.468, z + 0.209 * a]
    g.loft(
      casing,
      [
        [-1.386, 0.109, 0.044, 0.026, 0.092, 0],
        [-1.111, 0.179, 0.059, 0.027, 0.06, 0],
        [0.437, 0.126, 0.051, 0.026, 0.094, 0],
        [1.284, 0.262, 0.064, 0.04, 0.068, 0],
        [1.642, 0.121, 0.049, 0.037, 0.114, 0],
      ],
      p,
    )
    g.beam(iron, add(p, [-1.339, 0.138, 0]), add(p, [0.873, 0.687, 0]), 0.094, 0.101, 0.009)
    for (let j = 0; j < 5; j++) {
      const x = -1.052 + j * 0.42
      g.beam(
        j % 2 ? iron : gunmetal,
        add(p, [x, 0.132, -0.016]),
        add(p, [x + 0.276, 0.267 + 0.097 * j, 0]),
        0.052,
        0.043,
        0.005,
      )
    }
    if (fine) {
      weep(g, add(p, [1.482, 0.086, 0.055]), [0.003, -0.09, 0], Z, 0.024, 15)
      g.beam(tin, add(p, [-1.214, 0.209, 0.024]), add(p, [1.256, 0.253, 0.024]), 0.031, 0.022, 0.005)
    }
  }
  g.box(gunmetal, [0.299, 4.193, z], [0.68, 0.264, 0.619], 0.039)
  presswork(s, tin, [0.297, 4.292, z], up, 0.703, 0.612, 0.096, 0.071, 0.017)
  for (const x of [-1.452, -0.986, 0.651]) {
    const p: V = [x, 3.522, z]
    g.pipe(tin, add(p, [0, 0, -0.333]), add(p, [0, 0, 0.328]), 0.049, count)
    g.turn(
      black,
      p,
      [
        [-0.16, 0.141],
        [-0.128, 0.162],
        [-0.086, 0.126],
        [0.075, 0.126],
        [0.102, 0.167],
        [0.126, 0.149],
        [0.136, 0.037],
      ],
      count,
      front,
    )
    g.band(iron, p, 0.228, 0.31, 0.114, 0.041, 0.019, count, front)
    if (fine)
      g.turn(
        bright,
        p,
        [
          [0.294, 0.063],
          [0.335, 0.061],
          [0.345, 0.051],
          [0.345, 0],
        ],
        8,
        front,
        0,
        tau,
        true,
      )
  }
  // Brake winch and the hydraulic crowd cylinder at the back of the mast.
  const pivot: V = [0.589, 2.296, z],
    arm: V = [-0.599, 3.492, z]
  g.pipe(tin, pivot, arm, 0.067, fine ? 18 : 8)
  const axis = along(pivot, arm)
  g.turn(
    iron,
    pivot,
    [
      [0.066, 0.096],
      [0.149, 0.111],
      [0.794, 0.101],
      [0.881, 0.071],
    ],
    count,
    axis,
  )
  g.band(warning, pivot, 0.236, 0.39, 0.118, 0.098, 0.006, count, axis)
  const hub: V = [0.699, 1.898, z + 0.216]
  g.turn(
    black,
    hub,
    [
      [-0.09, 0.061],
      [-0.037, 0.211],
      [0.006, 0.243],
      [0.211, 0.243],
      [0.224, 0.224],
      [0.244, 0.191],
      [0.251, 0],
    ],
    count,
    front,
  )
  g.band(casing, hub, 0.206, 0.256, 0.237, 0.179, 0.007, count, front)
  g.box(m.signal, [-1.236, 3.378, z + 0.187], [0.511, 0.032, 0.107], 0.009)
  w.lamp([-1.224, 3.327, z + 0.209], 0xc4d1c4, 1.374, -0.96)
  if (!fine) return
  for (let i = 0; i < 7; i++) {
    const h = 0.033 + i * 0.022
    g.band(i % 3 === 1 ? iron : wire, hub, h, h + 0.019, 0.251, 0.232, 0.003, count, front)
  }
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 9
    socketHead(g, add(hub, [0.211 * Math.cos(a), 0.211 * Math.sin(a), 0.256]), Z, 0.013)
  }
  g.band(blue, hub, 0.239, 0.258, 0.151, 0, 0.004, 19, front)
  numerals(s, '36', add(hub, [0, 0, 0.258]), 0.112, abrasion)
  strand(
    g,
    wire,
    bezier(
      add(hub, [0.218, 0, 0.134]),
      [1.202, 2.196, 1.456],
      [1.136, 3.111, 1.374],
      [0.779, 3.541, 1.222],
      23,
    ),
    0.021,
    9,
  )
  g.band(gunmetal, pivot, 0.802, 0.903, 0.131, 0.057, 0.011, 18, axis)
  for (const a of sides) {
    const x = 0.627 + 0.089 * a
    strand(
      g,
      a === 1 ? wire : dry,
      bezier(
        [x, 2.402, 1.244],
        [x - 0.157, 1.847, 1.327],
        [-0.613, 2.261, 1.217],
        [-0.018, 2.901, 1.079],
        21,
      ),
      0.017,
      9,
    )
  }
  g.beam(iron, [-1.722, 3.173, z - 0.047], [-0.833, 3.173, z - 0.047], 0.041, 0.071, 0.007)
}

function separator(s: Shop) {
  const { g, fine, m, w } = s
  // Round dust catcher and full-width pleated return. The sales window
  // shares its steel hopper. The projecting wing shades the sample bench.
  g.loft(
    cast,
    [
      [0.074, 0.127, 1.784, 0.078],
      [0.554, 0.121, 1.713, 0.047],
      [1.996, 0.119, 1.749, 0.068],
      [2.433, 0.144, 1.918, 0.071],
      [3.141, 0.155, 1.664, 0.058],
    ],
    [3.573, 0, -0.577],
    up,
  )
  g.loft(
    iron,
    [
      [-2.452, 1.379, 0.161, 0.047, 0, 2.942],
      [-0.264, 1.367, 0.127, 0.038, 0, 3.12],
      [0.927, 1.311, 0.153, 0.043, 0, 2.832],
      [1.832, 1.144, 0.099, 0.031, 0, 2.722],
    ],
    [2.321, 0, 0],
    front,
  )
  const stack: V = [2.396, 0, -0.877]
  const n = fine ? 39 : 14
  g.turn(
    blue,
    stack,
    [
      [2.844, 0.814],
      [3.044, 0.842],
      [3.119, 0.834],
      [3.462, 0.992],
      [3.744, 0.967],
      [3.911, 0.812],
      [3.988, 0.609],
      [4.087, 0.367],
      [4.092, 0],
    ],
    n,
    up,
  )
  g.turn(
    casing,
    stack,
    [
      [3.362, 0.898],
      [3.422, 1.034],
      [3.551, 1.048],
      [3.576, 0.973],
    ],
    n,
    up,
  )
  g.turn(
    black,
    stack,
    [
      [3.947, 0.329],
      [4.144, 0.332],
      [4.188, 0.269],
      [4.194, 0],
    ],
    n,
    up,
  )
  g.band(tin, stack, 4.032, 4.114, 0.413, 0.289, 0.013, n, up)
  if (fine) {
    for (let i = 0; i < 23; i++) {
      const t = (i * tau) / 23
      const point = (r: number, h: number) => add(stack, [r * Math.sin(t), h, r * Math.cos(t)])
      g.beam(
        i === 8 ? warning : gunmetal,
        point(0.959, 3.447),
        point(0.681, 4.001),
        0.049,
        0.061,
        0.009,
      )
    }
    g.band(tin, stack, 3.606, 3.681, 0.998, 0.949, 0.006, n, up)
    for (let j = 0; j < 5; j++) {
      const x = 1.344 + 0.492 * j
      g.beam(j === 2 ? copper : iron, [x, 3.229, -0.103], [x, 2.819, 1.681], 0.064, 0.087, 0.012)
    }
    g.box(m.frame, [3.655, 1.435, -0.683], [0.132, 1.846, 2.873], 0.022)
    for (let j = 0; j < 15; j++) {
      const z = -1.918 + j * 0.173
      g.beam(j % 3 ? casing : iron, [3.701, 0.639, z], [3.745, 2.212, z + 0.077], 0.057, 0.083, 0.008)
    }
  }
  g.box(black, [2.265, 2.696, 1.751], [2.243, 0.313, 0.191], 0.023)
  presswork(s, m.glow, [2.265, 2.557, 1.744], up, 1.734, 0.157, 0.073, 0.041, 0.009)
  w.lamp([2.265, 2.489, 1.744], 0xffce8a, 1.07, -0.883)
  const p: V = [2.265, 2.704, 1.877]
  presswork(s, gunmetal, p, front, 1.837, 0.484, 0.133, 0.079, 0.019, black)
  presswork(s, shade(clay, 0.737), add(p, [0, 0, 0.061]), front, 1.751, 0.43, 0.055, 0.049, 0.008)
  word(w, 'ARC', add(p, [-0.19, 0, 0.0885]), 0.294, metal.grit(0xb2a483), fine)
  if (!fine) return
  cornerBolts(s, add(p, [0, 0, 0.0885]), front, 1.656, 0.349, 0.01)
  for (let k = 0; k < 4; k++)
    g.box(
      k === 2 ? m.glow : dry,
      add(p, [0.608, -0.091 + 0.064 * k, 0.087]),
      [0.226, 0.036, 0.011],
      0.004,
    )
  scuff(g, add(p, [-0.411, 0.176, 0.0885]), add(p, [0.201, 0.162, 0.0885]), Z, 0.015, 27)
  // Pivoted security grille folds away against the jamb.
  for (let j = 0; j < 3; j++) {
    const x = 3.117 + 0.104 * j
    g.beam(iron, [x, 1.047, 1.219], [x, 2.704, 1.66], 0.037, 0.04, 0.006)
    for (let k = 0; k < 8; k++) {
      const h = 1.236 + 0.163 * k
      const z = 1.225 + 0.266 * (h - 1.047)
      g.box(j === 1 ? blue : dry, [x, h, z], [0.094, 0.041, 0.053], 0.007)
    }
  }
}

function blastWall(s: Shop) {
  const { g, fine } = s
  const x = -3.429
  g.loft(
    cast,
    [
      [0.063, 0.331, 1.876, 0.051],
      [0.358, 0.315, 1.818, 0.044],
      [1.579, 0.178, 1.614, 0.035],
      [2.451, 0.106, 1.343, 0.027],
      [3.003, 0.088, 1.141, 0.031],
    ],
    [x, 0, -0.679],
    up,
  )
  const boom: V = [x, 2.719, -0.191]
  g.beam(blue, [x, 0.287, 1.07], boom, 0.134, 0.211, 0.017)
  g.pipe(iron, add(boom, [0, -0.098, 0]), add(boom, [0, 0.653, 0]), 0.087, fine ? 18 : 7)
  for (let i = 0; i < 4; i++) {
    const z = -1.943 + i * 0.615
    g.box(gunmetal, [x, 2.886, z], [0.229, 0.136, 0.331], 0.017)
  }
  // Dust baffles rake upward into the prevailing wind. Light leaks between
  // vanes illuminate the tool wall through a depth of nearly a metre.
  for (let k = 0; k < 6; k++) {
    const z = -2.277 + k * 0.291,
      y = 3.218 + 0.067 * k
    g.loft(
      k === 3 ? blue : shade(casing, 0.884 + 0.103 * Math.sin(k)),
      [
        [-3.503, 0.069, 0.197, 0.033, 0, 0],
        [-2.117, 0.074, 0.176, 0.028, 0.091, -0.06],
        [0.736, 0.061, 0.159, 0.017, 0.13, -0.104],
      ],
      [0, y, z],
      roll(0.493),
    )
  }
  for (const u of [-3.368, -1.744, 0.624]) {
    g.beam(iron, [u, 3.099, -2.356], [u, 3.625, -0.761], 0.113, 0.126, 0.012)
    g.beam(gunmetal, [u, 2.566, -2.374], [u, 3.476, -1.193], 0.076, 0.09, 0.008)
  }
  const winch: V = [x, 1.38, 0.974]
  g.turn(
    black,
    winch,
    [
      [-0.112, 0.244],
      [0.051, 0.274],
      [0.146, 0.261],
      [0.194, 0.187],
      [0.208, 0.11],
      [0.214, 0],
    ],
    fine ? 24 : 9,
    front,
  )
  g.band(casing, winch, 0.061, 0.157, 0.299, 0.234, 0.011, fine ? 21 : 8, front)
  // Reclaimed air receivers are retained on the inside of the blow wall.
  // The saddle can be serviced without moving the reel.
  for (let i = 0; i < 2; i++) {
    const u = -3.198
    const z = -1.499 + i * 0.391
    g.turn(
      i === 0 ? blue : gunmetal,
      [u, 0, z],
      [
        [0.198, 0.121],
        [0.308, 0.151],
        [1.706, 0.147],
        [1.819, 0.121],
        [1.882, 0.051],
        [1.976, 0.043],
        [1.976, 0],
      ],
      fine ? 19 : 9,
      up,
    )
    for (const y of [0.549, 1.463]) {
      g.band(iron, [u, y, z], -0.039, 0.039, 0.165, 0.127, 0.005, 17, up)
      g.box(black, [u - 0.138, y, z], [0.191, 0.13, 0.227], 0.009)
    }
    if (fine) {
      formedTube(
        g,
        copper,
        [
          [u, 1.941, z],
          [u, 2.183, z],
          [-3.448, 2.183, z],
        ],
        0.017,
        0.064,
        10,
      )
      const p: V = [u + 0.158, 1.773, z]
      g.pipe(tin, add(p, [-0.123, 0, 0]), p, 0.031, 11)
      g.band(black, p, -0.023, 0.029, 0.063, 0.02, 0.004, 17, side)
      g.band(warning, p, 0.014, 0.024, 0.048, 0, 0.004, 16, side)
    }
  }
  if (!fine) return
  const panel: V = [-3.284, 1.473, -0.168]
  presswork(s, gunmetal, panel, side, 1.314, 0.982, 0.119, 0.042, 0.018, tin)
  cornerBolts(s, add(panel, [0.0595, 0, 0]), side, 1.18, 0.847, 0.013)
  for (let j = 0; j < 6; j++) {
    const y = 1.086 + 0.158 * j
    g.box(dry, [-3.223, y, -0.144], [0.019, 0.115, 0.774], 0.006)
    for (let k = 0; k < 9; k++)
      g.box(k === 0 ? warning : iron, [-3.214, y, -0.469 + 0.081 * k], [0.024, 0.083, 0.053], 0.005)
  }
  weep(g, [-3.2245, 1.991, 0.272], [0, -0.502, -0.028], X, 0.039, 13)
  g.box(dry, [-3.656, 0.949, -0.671], [0.114, 0.982, 2.367], 0.018)
  for (let i = 0; i < 15; i++) {
    const z = -1.726 + i * 0.142
    g.beam(
      i === 11 ? warning : iron,
      [-3.723, 0.586, z],
      [-3.696, 1.311, z + 0.046],
      0.049,
      0.059,
      0.007,
    )
  }
  for (const d of sides) {
    strand(
      g,
      wire,
      bezier(
        [x + 0.086 * d, 3.162, -0.191],
        [-2.305, 2.477, -0.306],
        [-1.272, 2.302, -0.559],
        [0.633, 3.411, -0.008 + 0.071 * d],
        31,
      ),
      0.016,
      8,
    )
  }
  formedTube(
    g,
    copper,
    [
      [-3.571, 0.281, 0.817],
      [-3.571, 2.001, 0.817],
      [-3.571, 2.001, -0.787],
      [-3.427, 2.001, -0.787],
    ],
    0.026,
    0.097,
    10,
  )
  for (let i = 0; i < 8; i++) {
    const t = (tau * i) / 8
    socketHead(g, add(winch, [0.261 * Math.sin(t), 0.261 * Math.cos(t), 0.157]), Z, 0.011)
  }
}

export function derrick(s: Shop) {
  crane(s)
  separator(s)
  blastWall(s)
}
