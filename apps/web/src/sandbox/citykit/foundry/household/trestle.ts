import { metal, milled } from '../../../port/metalwork'
import { X, Y, Z, add, sub, mul, type V, type Axes } from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { front, vertical, lateral, sides, skin, shade, bezier, strand, forge, tau } from '../form.ts'
import { cast, basalt, slag, marl } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  tin,
  gun,
  ink,
  oil,
  bronze,
  copper,
  oxide,
  legend,
  bone,
  iron,
  hash,
  screw,
  conduit,
  stencil,
} from './hardware.ts'
import { outlet, stuffed, cushion } from './fabrics.ts'

const deep = metal.enamel(0x354642)
const steel = metal.satin(0x545649)
const canvas = metal.cord(0x847967)
const wool = metal.cord(0x655546)
const twill = metal.cord(0x38423e)
const shell = metal.enamel(0x535a4e)
const right: Axes = [X, [0, 0, -1], Y]
const left: Axes = [[-1, 0, 0], Z, Y]

function abutments(b: Bench) {
  const { g, fine } = b
  cast(g, basalt, [-0.827, 0.05, 0.462], front, 0.296, 0.1, 0.86, fine, {
    batter: [0.022, 0.014],
    ties: [2, 1],
    lot: 179,
  })
  cast(g, marl, [-0.843, 0.242, 0.419], front, 0.262, 0.352, 0.819, fine, {
    batter: [0.036, 0.028],
    ties: [2, 2],
    lot: 946,
  })
  cast(g, basalt, [0.79, 0.051, 0.464], front, 0.305, 0.102, 0.865, fine, {
    batter: [0.011, 0.013],
    ties: [2, 1],
    lot: 98,
  })
  cast(g, slag, [0.768, 0.244, 0.419], front, 0.24, 0.359, 0.817, fine, {
    batter: [-0.036, 0.072],
    ties: [2, 2],
    lot: 642,
  })
  // Head shutter sweeps back above the shelf. A bolted sill ties it
  // into the floor and into the load spreader beneath the slats.
  cast(g, slag, [-1.069, 0.724, 0.006], right, 0.974, 1.448, 0.178, fine, {
    batter: [0.177, 0.025],
    ties: [3, 5],
    lot: 61,
  })
  g.box(ink, [-1.116, 0.18, 0.053], [0.313, 0.174, 0.711], 0.012)
  g.box(steel, [-1.03, 0.426, 0.046], [0.276, 0.084, 0.807], 0.008)
  cast(g, marl, [-1.136, 0.722, 0.403], front, 0.18, 0.416, 0.11, fine, {
    ties: [1, 3],
    batter: [-0.019, 0.017],
    lot: 88,
  })
  outlet(b)
  for (const side of sides) {
    const z = 0.383 * side + 0.031
    g.box(ink, [-0.038, 0.428, z], [2.185, 0.081, 0.082], 0.009)
    g.box(tin, [-0.038, 0.422, z + 0.039 * side], [2.05, 0.041, 0.009], 0.003)
    for (const x of [-0.829, 0.768]) {
      g.box(gun, [x, 0.407, z], [0.226, 0.094, 0.119], 0.008)
      for (const s of sides) screw(b, [x + 0.073 * s, 0.403, z + 0.0595 * side], [0, 0, side], 0.008)
    }
  }
  // Slats are radiused to keep the ticking away from metal edges.
  const wood = metal.grit(0x684a33)
  for (let j = 0; j < 16; j++) {
    const x = -0.946 + 0.123 * j
    g.box(shade(wood, 0.82 + 0.33 * hash(j, 19)), [x, 0.472, 0.031], [0.113, 0.035, 0.834], 0.006)
    if (fine) {
      g.box(tin, [x, 0.463, 0.443], [0.09, 0.013, 0.027], 0.002)
      for (let k = 0; k < 3; k++) {
        const y = 0.471 + 0.011 * hash(k, j)
        const a: V = [x - 0.054 + 0.016 * hash(k, 53), y, 0.448]
        scuff(
          g,
          a,
          add(a, [0.049 + 0.027 * hash(k, j), 0.002, 0]),
          Z,
          0.0011,
          44 + j,
          shade(wood, 0.66),
        )
      }
    }
  }
  g.box(deep, [0.996, 0.455, 0.031], [0.082, 0.092, 0.886], 0.009)
}

function chest(b: Bench) {
  const { g, fine, tube, n } = b
  const c: V = [-0.038, 0.243, 0.371]
  g.box(gun, add(c, [0, 0, -0.317]), [1.426, 0.27, 0.663], 0.015)
  g.box(ink, add(c, [0, 0.002, 0.01]), [1.357, 0.247, 0.035], 0.009)
  for (const s of sides) {
    const x = s < 0 ? -0.374 : 0.273
    const w = s < 0 ? 0.602 : 0.624
    milled(g, s < 0 ? shell : deep, [x, 0.242, 0.396], w, 0.202, 0.049, 0.018, 0.005, fine ? 4 : 1)
    g.box(ink, [x, 0.276, 0.422], [0.267, 0.083, 0.013], 0.005)
    g.box(steel, [x, 0.277, 0.43], [0.24, 0.07, 0.012], 0.004)
    tube(
      tin,
      [
        [x - 0.087, 0.283, 0.433],
        [x - 0.087, 0.283, 0.48],
        [x + 0.087, 0.283, 0.48],
        [x + 0.087, 0.283, 0.433],
      ],
      0.01,
      0.02,
    )
    g.band(oil, [x, 0.283, 0.48], -0.065, 0.065, 0.015, 0, 0.002, n, lateral)
    g.band(iron, [x + 0.228, 0.213, 0.418], -0.01, 0.017, 0.023, 0, 0.003, n, front)
    g.box(oil, [x + 0.228, 0.213, 0.435], [0.023, 0.006, 0.002], 0.0005)
    for (const t of sides) {
      for (const y of [0.174, 0.307]) screw(b, [x + 0.265 * t, y, 0.4205], Z, 0.0067)
      g.box(iron, [x + 0.129 * t, 0.157, 0.415], [0.074, 0.024, 0.025], 0.003)
    }
    if (s < 0) legend(b, 'N12  4', [x - 0.16, 0.207, 0.4205], 0.019, ink, bone)
    if (fine) {
      for (const dx of [-0.086, 0.092])
        weep(g, [x + dx, 0.246, 0.4205], [-0.004, -0.038, 0], Z, 0.012, 741)
      scuff(g, [x + 0.016, 0.184, 0.4205], [x + 0.089, 0.197, 0.4205], Z, 0.0031, 944)
      scuff(g, [x + 0.21, 0.264, 0.4205], [x + 0.232, 0.278, 0.4205], Z, 0.003, 784)
      scuff(g, [x - 0.04, 0.157, 0.4205], [x + 0.07, 0.168, 0.4205], Z, 0.0035, 651)
    }
  }
  // A bare emergency shoe locks both drawers at the frame joint
  g.box(ink, [-0.057, 0.247, 0.403], [0.047, 0.203, 0.062], 0.007)
  g.box(oxide, [-0.057, 0.263, 0.439], [0.034, 0.103, 0.019], 0.004)
  g.band(tin, [-0.057, 0.233, 0.445], -0.006, 0.013, 0.014, 0, 0.001, n, front)
  if (fine) g.box(oil, [-0.057, 0.238, 0.458], [0.009, 0.009, 0.002], 0.0007)
}

function bedding(b: Bench) {
  const { g, fine } = b
  const pad = stuffed(b, canvas, {
    center: [0, 0.536, 0.016],
    size: [1.963, 0.116, 0.82],
    quality: [83, 64],
    round: 4.91,
    height(u, v, h) {
      const crease = 0.003 * Math.sin(24 * u + 11 * v) + 0.0017 * Math.sin(71 * u + 7 * v)
      const seams = 0.005 * Math.sin(5 * u - v) ** 6
      return h * (crease - seams)
    },
    dye(u, v, h) {
      const stripe = Math.sin(v * 148 + h * 3)
      return (
        0.98 +
        0.092 * Math.sin(u * 17) +
        0.04 * Math.sin(u * 94 + v * 31) -
        0.14 * (stripe > 0.87 ? 1 : 0)
      )
    },
  })
  for (const s of sides) {
    pad.welt((s * pad.n) / 8, twill, 0.0039)
    if (fine) {
      const k = s < 0 ? pad.n * 0.875 : pad.n * 0.125
      for (let j = 0; j < pad.rows.length - 1; j += 2) {
        const u = pad.rows[j][k + 1],
          v = pad.rows[j + 1][k + 1]
        g.pipe(wool, u, add(u, mul(sub(v, u), 0.56)), 0.00094, 5)
      }
    }
  }
  cushion(b, [-0.789, 0.624, -0.012], [0.351, 0.141, 0.645], metal.cord(0x9d8e74), 98)
  for (let i = 0; i < 3; i++) {
    const at: V = [0.756 + 0.008 * i, 0.605 + 0.033 * i, 0.044 - i * 0.004]
    const quilt = stuffed(b, i === 2 ? twill : wool, {
      center: at,
      size: [0.433 - i * 0.028, 0.041, 0.765 - i * 0.021],
      quality: [46, 42],
      round: 3.82,
      seed: 387 + i,
      height(x, v, h) {
        const crease =
          0.004 * Math.sin(5 * x + 6 * v) +
          0.003 * Math.sin(7 * v - 1 * x) +
          0.0022 * Math.cos(x * 21 + v * 9)
        return (
          crease + (!i ? 0 : 0.0025 * Math.cos(12 * v + i)) + 0.0011 * h * Math.sin(x * 55 + v * 71)
        )
      },
      dye(u, v) {
        return (
          0.91 + 0.13 * Math.sin(7 * v + 2 * u) + (Math.abs(v) > 0.644 && Math.abs(v) < 0.77 ? 0.39 : 0)
        )
      },
    })
    for (const s of sides) quilt.welt((s * quilt.n) / 4, i === 2 ? wool : twill, 0.0024)
  }
}

export function trestle(b: Bench) {
  abutments(b)
  chest(b)
  bedding(b)
  header(b)
  mesh(b)
  possessions(b)
  chase(b)
}

function header(b: Bench) {
  const { g, tube, n, fine } = b
  // The ballast and the overhang bear into a single tapered board cast.
  cast(g, basalt, [-0.894, 1.312, 0.357], front, 0.453, 0.162, 0.719, fine, {
    batter: [-0.015, 0.04],
    ties: [2, 1],
    lot: 771,
  })
  g.box(ink, [-0.889, 1.232, 0.002], [0.431, 0.042, 0.697], 0.005)
  g.box(steel, [-0.888, 1.219, 0.001], [0.363, 0.026, 0.641], 0.004)
  g.box(deep, [-0.818, 1.196, 0.011], [0.247, 0.058, 0.628], 0.011)
  g.box(ink, [-0.815, 1.163, 0.012], [0.138, 0.028, 0.541], 0.008)
  g.box(metal.optic(0xdab67d), [-0.813, 1.149, 0.012], [0.118, 0.011, 0.488], 0.004)
  for (const y of [1.19, 1.225]) g.box(tin, [-0.832, y, 0.319], [0.17, 0.013, 0.028], 0.003)
  for (const z of [-0.188, -0.055, 0.078, 0.211]) {
    g.box(gun, [-0.815, 1.144, z], [0.154, 0.014, 0.021], 0.002)
    for (const s of sides) g.box(gun, [-0.815 + s * 0.073, 1.16, z], [0.011, 0.051, 0.019], 0.003)
  }
  g.box(oil, [-1.106, 0.957, 0.012], [0.118, 0.45, 0.522], 0.012)
  g.box(deep, [-1.05, 0.95, 0.012], [0.035, 0.409, 0.487], 0.008)
  const mic: V = [-1.029, 0.956, -0.091]
  g.box(ink, mic, [0.023, 0.218, 0.189], 0.006)
  const q = add(mic, [0.009, 0.021, 0])
  g.band(gun, q, -0.005, 0.022, 0.071, 0, 0.004, n * 2, right)
  g.band(oil, q, 0.021, 0.028, 0.062, 0, 0.002, n * 2, right)
  for (let j = -4; j <= 4; j++) {
    const d = 0.013 * j
    g.box(tin, add(q, [0.028, d, 0]), [0.006, 0.005, Math.sqrt(0.061 ** 2 - d * d) * 2], 0.001)
  }
  const keypad: V = [-1.03, 0.973, 0.114]
  g.box(shell, keypad, [0.02, 0.241, 0.138], 0.006)
  g.box(ink, add(keypad, [0.01, 0.062, 0]), [0.012, 0.073, 0.102], 0.005)
  g.box(metal.glass(0x233638), add(keypad, [0.017, 0.062, 0]), [0.006, 0.059, 0.084], 0.003)
  stencil(b, '0430', add(keypad, [0.02, 0.062, 0]), right, 0.019, metal.optic(0xeeae79))
  for (let i = 0; i < 6; i++) {
    const p = add(keypad, [0.013, -0.093 + 0.04 * Math.floor(i / 2), ((i % 2) - 0.5) * 0.046])
    g.box(i === 1 ? oxide : ink, p, [0.013, 0.023, 0.034], 0.003)
    if (fine) g.box(tin, add(p, [0.006, 0, 0]), [0.003, 0.004, 0.015], 0.0008)
  }
  // Integral shelf clamp and utility lead from the alarm to the front socket.
  tube(
    oil,
    [
      [-1.04, 1.133, 0.173],
      [-0.894, 1.133, 0.173],
      [-0.894, 1.133, 0.372],
      [-1.07, 1.133, 0.372],
      [-1.07, 0.772, 0.372],
    ],
    0.009,
    0.034,
  )
  g.box(tin, [-1.064, 1.081, 0.373], [0.037, 0.053, 0.054], 0.005)
  for (const s of sides) screw(b, [-1.047, 1.081 + s * 0.017, 0.372], X, 0.005)
  legend(b, 'L17', [-0.954, 1.337, 0.357], 0.038, ink)
  if (fine) {
    for (const y of [1.274, 1.361]) screw(b, [-0.724, y, 0.357], Z, 0.007)
    weep(g, [-0.722, 1.355, 0.357], [-0.006, -0.092, 0], Z, 0.008, 43)
    scuff(g, [-0.749, 1.312, 0.357], [-0.814, 1.333, 0.357], Z, 0.0039, 921, tin)
    for (const s of sides) {
      const x = -1.145 + s * 0.047
      weep(g, [x, 0.784, 0.403], [0.008, -0.145, 0], Z, 0.008, 45)
    }
    scuff(g, [-1.02, 0.994, 0.102], [-1.02, 1.013, 0.162], X, 0.0022, 73, tin)
  }
  // An access door faces the maintenance side.
  const p: V = [-1.248, 0.701, -0.013]
  g.box(ink, p, [0.03, 0.968, 0.641], 0.009)
  g.box(steel, add(p, [-0.017, 0, 0]), [0.013, 0.914, 0.592], 0.005)
  g.box(deep, add(p, [-0.025, 0, 0]), [0.016, 0.872, 0.536], 0.004)
  for (const s of sides)
    for (const t of sides) screw(b, add(p, [-0.033, s * 0.396, t * 0.236]), [-1, 0, 0], 0.009)
  for (let j = 0; j < 6; j++) {
    const y = 0.418 + j * 0.047
    g.box(oil, [-1.28, y, -0.022], [0.009, 0.029, 0.392], 0.002)
    g.box(steel, [-1.284, y + 0.013, -0.022], [0.019, 0.012, 0.379], 0.002)
  }
  g.box(ink, [-1.279, 0.918, -0.014], [0.015, 0.154, 0.184], 0.006)
  stencil(b, 'HEAT', [-1.2865, 0.946, -0.014], left, 0.023, tin)
  stencil(b, 'D07', [-1.2865, 0.893, -0.014], left, 0.041, bone)
}

function mesh(b: Bench) {
  const { g, n, fine, tube } = b
  // Rain screen and pocket rack span the back. A sagging two-ply
  // gusset hangs free between the square-section top and lower tubes.
  const p: V = [-0.113, 0.598, -0.405]
  g.box(ink, add(p, [0, 0.011, -0.049]), [1.92, 0.227, 0.101], 0.012)
  g.box(deep, add(p, [0, 0.093, -0.063]), [1.913, 0.083, 0.103], 0.008)
  for (const x of [-0.973, 0.706]) g.box(steel, [x, 0.535, -0.418], [0.088, 0.274, 0.174], 0.008)
  tube(
    iron,
    [
      [-0.99, 0.61, -0.459],
      [-0.99, 1.056, -0.459],
      [0.701, 1.056, -0.459],
      [0.701, 0.604, -0.459],
    ],
    0.015,
    0.047,
  )
  for (const x of [-0.982, 0.699])
    g.band(oil, [x, 0.719, -0.459], -0.022, 0.036, 0.029, 0, 0.004, n, vertical)
  const m = fine ? 78 : 26,
    k = fine ? 16 : 6
  const net = metal.cord(0x4f5950)
  const rows = Array.from({ length: k + 1 }, (_, j) =>
    Array.from({ length: m + 1 }, (_, i): V => {
      const u = i / m,
        v = j / k
      const sag = 0.16 * Math.sin(Math.PI * u) ** 0.76
      return [
        -0.927 + 1.57 * u,
        0.684 + v * (0.37 - sag) + 0.005 * Math.sin(33 * u + 2 * v),
        -0.459 + sag * 0.4 * Math.sin(3.08 * v) + 0.009 * Math.sin(35 * u + 3 * v),
      ]
    }),
  )
  const backside = rows.map((row) => row.map((p) => add(p, [0, 0, -0.006])))
  skin(g, rows, (i, j) => shade(net, 0.77 + 0.24 * hash(i, j)))
  skin(g, backside, shell, false, true)
  for (const j of [0, k]) {
    strand(g, ink, rows[j], 0.008, n)
    skin(g, [rows[j], backside[j]], net, false, j === 0)
  }
  for (const j of [0, m]) {
    const p = rows.map((r) => r[j])
    strand(g, ink, p, 0.006, n)
    skin(
      g,
      rows.map((r, index) => [r[j], backside[index][j]]),
      net,
      false,
      j === 0,
    )
  }
  for (const u of [0.018, 0.16, 0.337, 0.546, 0.715, 0.89, 0.982]) {
    const p = rows[k][Math.round(u * m)]
    g.beam(wool, p, [p[0], 1.063, -0.451], 0.009, 0.033, 0.002)
    g.band(tin, [p[0], 1.056, -0.459], -0.023, 0.023, 0.019, 0.013, 0.001, n, lateral)
    if (fine) {
      const q = rows.map((r) => r[Math.round(u * m)])
      strand(g, wool, q, 0.0038, 7)
      for (let j = 2; j < k; j += 2)
        g.pipe(canvas, q[j], add(q[j], mul(sub(q[j + 1], q[j]), 0.47)), 0.001, 5)
    }
  }
  // Hanging signal cards inserted between the loops
  for (const x of [0.158, 0.277]) {
    g.box(ink, [x, 1.056, -0.453], [0.033, 0.042, 0.053], 0.003)
    g.box(bone, [x, 0.998, -0.428], [0.094, 0.11, 0.008], 0.004)
    g.box(x > 0.2 ? deep : oxide, [x, 1.037, -0.424], [0.075, 0.017, 0.003], 0.001)
    if (fine)
      for (let i = 0; i < 4; i++)
        g.box(gun, [x, 0.967 + 0.013 * i, -0.424], [i === 1 ? 0.04 : 0.063, 0.003, 0.002], 0.0004)
  }
}

function possessions(b: Bench) {
  const { g, tube, n, fine } = b
  // Narrow foot tray. Removing the front clip releases the drawer.
  const c: V = [1.112, 0.555, 0.054]
  g.box(ink, c, [0.209, 0.196, 0.663], 0.011)
  g.box(tin, add(c, [0, 0.1, 0]), [0.213, 0.019, 0.64], 0.004)
  g.box(deep, add(c, [0, 0.109, 0]), [0.192, 0.012, 0.612], 0.003)
  for (const s of sides) g.box(steel, add(c, [0, 0.115, 0.31 * s]), [0.197, 0.037, 0.014], 0.003)
  g.box(gun, add(c, [0.095, 0.111, 0]), [0.017, 0.043, 0.614], 0.005)
  g.box(shell, add(c, [0.1, 0.008, 0]), [0.027, 0.142, 0.569], 0.006)
  g.box(oil, add(c, [0.111, 0.011, 0]), [0.017, 0.097, 0.344], 0.004)
  g.box(ink, add(c, [0.121, 0.012, 0]), [0.011, 0.068, 0.237], 0.004)
  tube(
    tin,
    [
      [1.231, 0.575, -0.028],
      [1.268, 0.575, -0.028],
      [1.268, 0.575, 0.136],
      [1.231, 0.575, 0.136],
    ],
    0.009,
    0.018,
  )
  for (const s of sides) screw(b, add(c, [0.1135, 0.036, 0.237 * s]), X, 0.007)
  // Dented water flask. The radial cuts below the neck form the ribs of
  // the closure, distinct from the turned brass gasket.
  const flask: V = [1.12, 0.667, -0.139]
  g.turn(
    gun,
    flask,
    [
      [0, 0],
      [0, 0.049],
      [0.007, 0.054],
      [0.146, 0.056],
      [0.158, 0.052],
      [0.178, 0.031],
      [0.196, 0.031],
      [0.196, 0],
    ],
    n * 2,
    vertical,
  )
  g.band(twill, flask, 0.041, 0.119, 0.059, 0.054, 0.002, n, vertical)
  g.band(bronze, flask, 0.179, 0.189, 0.034, 0, 0.002, n, vertical)
  g.band(ink, flask, 0.188, 0.216, 0.036, 0, 0.004, n, vertical)
  if (fine)
    for (let i = 0; i < 17; i++) {
      const t = (tau * i) / 17
      const p = add(flask, [0.036 * Math.sin(t), 0.193, 0.036 * Math.cos(t)])
      g.pipe(tin, p, add(p, [0, 0.016, 0]), 0.0012, 5)
    }
  // Charge ledger and a pencil captured by a spring clip
  const tag: V = [1.097, 0.674, 0.162]
  g.box(copper, tag, [0.141, 0.012, 0.214], 0.003)
  g.box(canvas, add(tag, [0, 0.012, 0]), [0.131, 0.014, 0.2], 0.002)
  g.box(bone, add(tag, [0, 0.02, 0.001]), [0.124, 0.004, 0.19], 0.001)
  g.box(tin, add(tag, [0, 0.02, -0.089]), [0.076, 0.018, 0.031], 0.003)
  g.pipe(wool, add(tag, [-0.038, 0.026, -0.05]), add(tag, [0.042, 0.026, 0.073]), 0.005, 8)
  if (fine) {
    for (let i = 0; i < 8; i++) {
      const z = -0.033 + 0.014 * i
      g.box(
        ink,
        add(tag, [i % 2 ? 0.004 : -0.01, 0.022, z]),
        [i % 2 ? 0.091 : 0.073, 0.001, 0.002],
        0.0003,
      )
    }
    stencil(b, 'DEBIT', add(tag, [0, 0.022, -0.056]), vertical, 0.013, oxide)
    scuff(g, add(c, [0.1135, -0.031, 0.226]), add(c, [0.1135, -0.008, 0.19]), X, 0.0041, 313)
  }
}

// A removable riser plates over the service chase at the rear of the
// slab. Two fused leads collect at the thermal cut out.
function chase(b: Bench) {
  const { g, fine, n } = b
  const normal: V = [0, 0, -1]
  const c: V = [-0.418, 0.277, -0.293]
  g.box(ink, c, [0.303, 0.201, 0.061], 0.007)
  g.box(steel, add(c, [0, 0, -0.033]), [0.284, 0.178, 0.018], 0.005)
  g.box(deep, add(c, [0, 0, -0.041]), [0.256, 0.15, 0.014], 0.003)
  for (const s of sides) {
    for (const t of sides) screw(b, add(c, [0.11 * s, 0.056 * t, -0.048]), normal, 0.0068)
    const z = 0.018 * s - 0.336
    const path = bezier(
      [-0.283, 0.263 + 0.024 * s, -0.311],
      [0.061, 0.263, -0.499],
      [0.511, 0.161, z],
      [0.559, 0.646, -0.441],
      fine ? 48 : 13,
    )
    conduit(b, path, 0.011, 0.027, oil)
  }
  g.box(tin, [0.56, 0.58, -0.454], [0.074, 0.059, 0.153], 0.005)
  for (let j = 0; j < 3; j++) {
    const x = -0.478 + j * 0.06
    g.band(gun, [x, 0.284, -0.341], -0.023, 0.017, 0.024, 0, 0.003, n, [normal, [-1, 0, 0], Y])
    g.band(j === 2 ? oxide : oil, [x, 0.284, -0.356], -0.007, 0.007, 0.018, 0, 0.002, n, [
      normal,
      [-1, 0, 0],
      Y,
    ])
  }
  // The lead to the headboard is dressed against the steel cover.
  b.tube(
    gun,
    [
      [-0.548, 0.273, -0.293],
      [-0.548, 0.273, -0.39],
      [-0.548, 0.593, -0.39],
      [-1.108, 0.593, -0.39],
      [-1.108, 0.77, -0.23],
    ],
    0.014,
    0.034,
  )
  for (const x of [-0.719, -0.31, 0.096, 0.492]) {
    g.box(steel, [x, 0.606, -0.505], [0.058, 0.109, 0.024], 0.004)
    screw(b, [x, 0.609, -0.517], normal, 0.0077)
    if (fine) {
      weep(g, [x, 0.601, -0.517], [0, -0.037, 0], normal, 0.0082, 344)
      weld(g, [x - 0.024, 0.587, -0.5045], [x + 0.024, 0.587, -0.5045], normal, 0.0023, 12)
    }
  }
  // A folded heat shield and ballast set into the upper shelf
  forge(
    g,
    ink,
    [-0.918, 1.349, -0.359],
    front,
    [
      [-0.052, 0.128, 0.035],
      [-0.046, 0.136, 0.039],
      [-0.019, 0.139, 0.041],
      [0.022, 0.129, 0.029],
    ],
    fine ? 28 : 10,
  )
  for (let j = 0; j < 4; j++) {
    g.box(steel, [-0.988 + j * 0.049, 1.346, -0.411], [0.028, 0.058, 0.016], 0.003)
  }
}
