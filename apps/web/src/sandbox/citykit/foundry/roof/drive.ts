import { formedTube, milled, metal } from '../../../port/metalwork.ts'
import { X, Y, Z, type V } from '../../../vessel/geometry.ts'
import { forge, lateral, strand, bezier, tau } from '../form.ts'
import { roll } from './sheet.ts'
import { running, shaft, sheave, shoe } from './traction.ts'
import {
  bolt,
  ceramic,
  darkSteel,
  dial,
  edge,
  fitting,
  hatch,
  ink,
  rub,
  stencil,
  strip,
  tag,
  wire,
  zinc,
} from './hardware.ts'
import { black, breaker, bright, caution, rubber, sides, steel, up, type Plant } from './stock.ts'

function base(p: Plant, s: number) {
  const { g, frame, panel } = p
  const x = s * 0.678
  for (const q of sides) {
    const z = q * 1.078
    const foot: V = [x, 0, z]
    g.loft(
      rubber,
      [
        [0, 0.244, 0.234, 0.052],
        [0.033, 0.251, 0.243, 0.056],
        [0.046, 0.251, 0.243, 0.056],
      ],
      foot,
      up,
    )
    g.loft(
      darkSteel,
      [
        [0.041, 0.243, 0.238, 0.057],
        [0.063, 0.249, 0.241, 0.059],
        [0.106, 0.244, 0.241, 0.056],
      ],
      foot,
      up,
    )
    g.box(steel, [x, 0.123, z], [0.369, 0.044, 0.422], 0.011)
    for (const i of sides)
      for (const j of sides) bolt(p, [x + 0.205 * i, 0.106, z + 0.166 * j], Y, 0.039)
    // A continuous shear web with two flanges, each terminating
    // inside its own gusset plate. No closed false beam between them.
    const a: V = [x, 0.24, z],
      b: V = [x, 1.576, q * 0.139]
    g.beam(frame, a, b, 0.179, 0.081, 0.012)
    for (const f of sides) {
      const lo: V = [x, a[1] + 0.053 * f, z + 0.075 * f * q]
      const hi: V = [x, b[1] + 0.053 * f, b[2] + 0.075 * f * q]
      g.beam(panel, lo, hi, 0.037, 0.241, 0.007)
      g.beam(
        darkSteel,
        [x + 0.117 * s, lo[1] + 0.021, lo[2] - 0.014 * q],
        [x + 0.117 * s, hi[1] - 0.021, hi[2] + 0.014 * q],
        0.041,
        0.019,
        0.005,
      )
    }
    for (const f of sides) {
      const u = x + 0.061 * f
      g.loft(
        steel,
        [
          [0.264, 0.206, 0.027, 0.013],
          [0.325, 0.205, 0.027, 0.013],
          [0.573, 0.078, 0.021, 0.011, -q * 0.209],
        ],
        [u, 0, z],
        up,
      )
      g.pipe(black, [u - 0.042, 0.381, z - 0.082 * q], [u + 0.042, 0.381, z - 0.082 * q], 0.029, 10)
      bolt(p, [u + 0.041 * f, 0.381, z - 0.082 * q], [f, 0, 0], 0.023, false)
    }
  }
  for (const h of [0.148, 0.29]) g.box(darkSteel, [x, h, 0], [0.346, 0.049, 2.784], 0.009)
  g.box(frame, [x, 0.212, 0], [0.115, 0.13, 2.738], 0.005)
  for (let k = 0; k < 7; k++) {
    const z = (k - 3) * 0.411
    g.box(steel, [x, 0.222, z], [0.273, 0.129, 0.023], 0.006)
  }
  forge(
    g,
    panel,
    shaft,
    lateral,
    [
      [x - 0.157, 0.173, 0.284, -0.127, 0, 4.1],
      [x - 0.139, 0.219, 0.328, -0.125, 0, 4.3],
      [x + 0.146, 0.223, 0.328, -0.125, 0, 4.3],
      [x + 0.158, 0.171, 0.284, -0.127, 0, 4.1],
    ],
    32,
  )
  g.band(frame, shaft, x - 0.149, x + 0.149, 0.318, 0, 0.023, 32)
  g.band(bright, shaft, x - 0.174, x + 0.174, 0.241, 0, 0.009, 32)
  for (const t of sides) {
    const h = x + t * 0.147
    g.band(zinc, shaft, h - 0.009, h + 0.009, 0.295, 0.238, 0.003, 32)
    for (let i = 0; i < 8; i++) {
      const a = (tau * (i + 0.5)) / 8
      bolt(p, [h + t * 0.009, 1.763 + Math.cos(a) * 0.266, Math.sin(a) * 0.266], [t, 0, 0], 0.029)
    }
  }
  g.box(black, [x, 1.621, 0.31], [0.237, 0.134, 0.064], 0.023)
  tag(p, [x, 1.624, 0.345], 0.202, s === 1 ? 'A-04' : 'A-03')
  // Re-greasing pipe and protected temperature switch.
  g.pipe(steel, [x, 1.781, 0.254], [x, 1.821, 0.371], 0.037, 14)
  g.pipe(p.accent, [x, 1.811, 0.345], [x, 1.838, 0.401], 0.021, 10)
  g.beam(frame, [x, 1.884, -0.113], [x, 3.04, 0.043], 0.102, 0.132, 0.012)
  g.beam(panel, [x + s * 0.067, 1.998, -0.101], [x + s * 0.067, 2.901, 0.02], 0.144, 0.025, 0.009)
  for (const h of [2.239, 2.788]) {
    const z = -0.113 + (h - 1.884) * 0.135
    g.box(darkSteel, [x, h, z], [0.166, 0.067, 0.152], 0.012)
    bolt(p, [x + s * 0.083, h, z], [s, 0, 0], 0.027)
  }
}

export function guide(p: Plant, side: number) {
  const { g, frame } = p
  const z = side * running
  // Removable split guards around the two roof penetrations. Even with
  // the heated face there is room for a 480 by 150 mm inspection mandrel.
  for (const q of sides) {
    g.box(frame, [0, 0.224, z + q * 0.119], [1.224, 0.109, 0.062], 0.011)
    g.box(steel, [0, 0.271, z + q * 0.118], [1.143, 0.029, 0.055], 0.008)
    g.box(black, [q * 0.292, 0.224, z], [0.093, 0.12, 0.208], 0.013)
    for (const t of sides) {
      bolt(p, [q * 0.393, 0.284, z + t * 0.118], Y, 0.033)
      g.box(darkSteel, [q * 0.502, 0.211, z + t * 0.119], [0.152, 0.138, 0.082], 0.019)
    }
  }
}

const fin = metal.satin(0x6d6c62)
function motor(p: Plant) {
  const { g, panel, frame, trim } = p
  g.box(rubber, [-1.698, 0.044, 0], [0.304, 0.088, 1.873], 0.018)
  g.box(darkSteel, [-1.667, 0.116, 0], [0.367, 0.096, 1.866], 0.022)
  for (const q of sides) {
    g.beam(frame, [-0.694, 0.211, 0.678 * q], [-1.792, 0.211, 0.678 * q], 0.193, 0.18, 0.014)
    g.beam(steel, [-0.706, 0.296, 0.678 * q], [-1.791, 0.296, 0.678 * q], 0.044, 0.241, 0.009)
    g.beam(panel, [-1.468, 0.289, 0.66 * q], [-1.468, 1.519, 0.145 * q], 0.15, 0.266, 0.017)
    g.beam(frame, [-1.411, 0.301, 0.638 * q], [-1.145, 1.399, 0.181 * q], 0.087, 0.117, 0.012)
    g.box(zinc, [-1.48, 0.32, 0.663 * q], [0.374, 0.058, 0.194], 0.013)
    for (const u of [-1.741, -1.321, -1.052]) bolt(p, [u, 0.317, 0.683 * q], Y, 0.048)
    bolt(p, [-1.66, 0.164, 0.868 * q], Y, 0.048)
  }
  // Finned stator, press-fit bearing sleeves and a separate drive coupling.
  roll(
    p,
    frame,
    shaft,
    lateral,
    [
      [-1.874, 0.18],
      [-1.86, 0.269],
      [-1.824, 0.346],
      [-1.741, 0.411],
      [-1.59, 0.422],
      [-1.19, 0.423],
      [-1.044, 0.407],
      [-0.932, 0.344],
      [-0.864, 0.227],
      [-0.812, 0.166],
    ],
    48,
  )
  g.band(darkSteel, shaft, -1.835, -0.911, 0.215, 0, 0, 32)
  for (const u of [-1.777, -1.019]) {
    g.band(steel, shaft, u - 0.029, u + 0.035, 0.454, 0.343, 0.008, 40)
    g.band(black, shaft, u + 0.028, u + 0.066, 0.437, 0.402, 0, 40)
    for (let j = 0; j < 10; j++) {
      const a = (tau * (j + 0.25)) / 10
      const v: V = [u - 0.027, 1.763 + 0.427 * Math.sin(a), 0.427 * Math.cos(a)]
      bolt(p, v, [-1, 0, 0], 0.036)
    }
  }
  // Intake screen and a real radial spider protecting the end bell.
  g.band(black, shaft, -1.893, -1.819, 0.283, 0, 0.011, 40)
  g.band(trim, shaft, -1.918, -1.852, 0.324, 0.283, 0.009, 40)
  for (let i = -6; i <= 6; i++) {
    const y = i * 0.042,
      w = Math.sqrt(0.284 ** 2 - y ** 2)
    g.box(fin, [-1.896, 1.763 + y, 0], [0.014, 0.016, w * 2], 0.004)
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6
    const end: V = [-1.909, 1.763 + 0.306 * Math.sin(a), 0.306 * Math.cos(a)]
    g.beam(darkSteel, [-1.909, 1.763 + 0.063 * Math.sin(a), 0.063 * Math.cos(a)], end, 0.026, 0.013)
  }
  g.band(steel, shaft, -1.919, -1.879, 0.077, 0, 0.009, 20)
  {
    // Axial fins seating in segmented oil-dark castings.
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24
      const q: V = [-1.699, 1.763 + 0.447 * Math.cos(a), 0.447 * Math.sin(a)]
      const r: V = [-1.048, q[1], q[2]]
      const n: V = [0, Math.cos(a), Math.sin(a)],
        t: V = [0, -Math.sin(a), Math.cos(a)]
      g.box(i % 3 ? fin : panel, [(q[0] + r[0]) / 2, q[1], q[2]], [0.659, 0.078, 0.027], 0.006, [
        X,
        n,
        t,
      ])
    }
    g.band(steel, shaft, -1.473, -1.437, 0.496, 0.411, 0.009, 40)
  }
  // Junction box, gland and flex. A soft segment runs into a
  // hard perimeter conduit supported by feet under the motor.
  milled(g, frame, [-1.383, 1.61, 0.467], 0.405, 0.348, 0.227, 0.052, 0.017, 3)
  hatch(p, [-1.383, 1.61, 0.575], 0.376, 0.304, panel)
  tag(p, [-1.383, 1.634, 0.604], 0.243, 'H-03')
  g.pipe(darkSteel, [-1.373, 1.521, 0.486], [-1.373, 1.29, 0.486], 0.063, 16)
  fitting(p, [-1.373, 1.363, 0.486], Y, 0.049)
  const end: V = [-1.208, 0.27, 0.691]
  strand(
    g,
    wire,
    bezier([-1.373, 1.339, 0.486], [-1.373, 1.041, 0.579], [-1.073, 0.714, 0.857], end, 28),
    0.038,
    10,
  )
  fitting(p, [-1.209, 0.311, 0.697], Y, 0.038)
  formedTube(
    g,
    darkSteel,
    [
      [-1.207, 0.236, 0.664],
      [-1.207, 0.203, 0.863],
      [-0.752, 0.203, 0.863],
      [-0.739, 0.203, 0.371],
    ],
    0.032,
    0.091,
    8,
  )
}

function brakeCabinet(p: Plant) {
  const { g, panel, frame, trim } = p
  g.box(rubber, [1.582, 0.041, 0], [0.563, 0.082, 1.733], 0.024)
  g.box(steel, [1.58, 0.106, 0], [0.566, 0.084, 1.813], 0.013)
  g.box(frame, [1.349, 0.193, 0.014], [1.069, 0.186, 1.563], 0.034)
  for (const s of sides) {
    for (const t of sides) bolt(p, [1.578 + s * 0.188, 0.148, 0.832 * t], Y, 0.047)
    g.box(darkSteel, [1.381, 0.286, s * 0.586], [0.856, 0.052, 0.112], 0.011)
  }
  g.beam(frame, [1.042, 0.263, -0.553], [1.062, 1.653, -0.456], 0.269, 0.254, 0.021)
  g.beam(steel, [1.235, 0.263, 0.349], [1.073, 1.293, -0.446], 0.137, 0.106, 0.012)
  g.box(steel, [1.054, 0.309, -0.554], [0.431, 0.117, 0.379], 0.026)
  g.beam(panel, [1.53, 0.226, -0.045], [1.521, 1.721, -0.035], 0.317, 0.334, 0.026)
  forge(
    g,
    frame,
    [1.522, 0, 0.205],
    up,
    [
      [0.246, 0.377, 0.311, 0, 0, 6],
      [0.336, 0.474, 0.323, 0, 0, 7],
      [0.471, 0.475, 0.314, 0, 0, 7],
      [1.258, 0.454, 0.322, 0, 0, 7],
      [1.364, 0.321, 0.284, 0.106, 0, 5],
    ],
    40,
  )
  g.box(panel, [1.524, 0.993, 0.492], [0.645, 0.928, 0.376], 0.036)
  hatch(p, [1.524, 0.991, 0.671], 0.616, 0.877, panel)
  tag(p, [1.498, 1.332, 0.701], 0.31, 'L-07')
  breaker(p, 1.665, 1.065, 0.712)
  dial(p, [1.373, 1.072, 0.73], 0.099, 0.341)
  g.box(black, [1.493, 0.82, 0.692], [0.394, 0.104, 0.022], 0.008)
  for (let i = 0; i < 4; i++) {
    const x = 1.398 + i * 0.063
    g.pipe(i < 3 ? p.signal : caution, [x, 0.822, 0.699], [x, 0.822, 0.711], 0.014, 10)
  }
  strip(p, ceramic, 1.505, 0.67, 0.696, 0.308, 0.071)
  stencil(p, [1.498, 0.671, 0.69686], '24', 0.048, ink)
  rub(p, [1.534, 0.602, 0.696], 0.42)
  // Hinges, push latch and cheek vents. A hand-sized pull is kept
  // outboard of the dial glass and clear of the key throw.
  for (const y of [0.704, 1.29]) {
    g.box(black, [1.221, y, 0.689], [0.089, 0.142, 0.059], 0.011)
    g.pipe(trim, [1.215, y - 0.078, 0.704], [1.215, y + 0.078, 0.704], 0.029, 10)
    g.pipe(zinc, [1.215, y + 0.038, 0.704], [1.215, y + 0.089, 0.704], 0.032, 10)
  }
  formedTube(
    g,
    bright,
    [
      [1.783, 0.715, 0.671],
      [1.783, 0.715, 0.809],
      [1.783, 0.904, 0.809],
      [1.783, 0.904, 0.67],
    ],
    0.017,
    0.031,
    10,
  )
  for (let i = 0; i < 8; i++) {
    const y = 0.703 + i * 0.074
    g.box(black, [1.848, y, 0.464], [0.019, 0.039, 0.252], 0.006)
    g.box(steel, [1.862, y + 0.012, 0.465], [0.028, 0.014, 0.264], 0.004)
  }
  // Armored brake line and temperature leads terminate on opposite
  // sides of the cabinet to avoid a shared bend failure.
  for (const sign of sides) {
    const u = 1.46 + sign * 0.14,
      v = 0.388 + sign * 0.065
    g.pipe(steel, [u, 0.511, v], [u, 0.423, v], 0.058, 14)
    const end: V = [1.057 + sign * 0.049, 0.532, -0.447]
    strand(g, wire, bezier([u, 0.451, v], [u, 0.318, v], [1.086, 0.38, 0.074], end, 24), 0.024, 8)
    fitting(p, [u, 0.438, v], Y, 0.043)
  }
  g.box(black, [1.521, 0.426, 0.692], [0.369, 0.166, 0.046], 0.011)
  tag(p, [1.522, 0.426, 0.719], 0.288, 'C-14')
}

export function guard(p: Plant) {
  const { g, frame, panel } = p
  g.box(black, [0, 3.017, 0.009], [1.546, 0.114, 0.223], 0.015)
  g.box(edge, [0, 3.019, 0.116], [1.147, 0.097, 0.019], 0.006)
  for (let i = 0; i < 10; i++)
    strip(p, i % 2 ? caution : ink, -0.488 + i * 0.107, 3.019, 0.1255, 0.06, 0.084, -0.49)
  for (const s of sides) {
    g.box(frame, [s * 0.66, 3.024, 0.028], [0.21, 0.135, 0.231], 0.019)
    bolt(p, [s * 0.66, 3.022, 0.143], Z, 0.039)
    g.beam(steel, [0.678 * s, 2.72, 0.011], [0.678 * s, 2.976, 0.345], 0.056, 0.089, 0.006)
    g.beam(steel, [0.678 * s, 2.583, -0.031], [0.678 * s, 2.959, -0.387], 0.061, 0.082, 0.008)
  }
  {
    // Folded rain eyelid with unequal overhangs and a double return.
    roll(
      p,
      panel,
      shaft,
      lateral,
      [
        [-0.786, 1.284],
        [-0.764, 1.347],
        [-0.742, 1.368],
        [-0.576, 1.378],
        [-0.326, 1.385],
        [-0.08, 1.388],
        [0.338, 1.38],
        [0.759, 1.367],
        [0.799, 1.334],
        [0.804, 1.284],
      ],
      36,
      [-0.491, 0.577],
    )
    roll(
      p,
      frame,
      shaft,
      lateral,
      [
        [0.798, 1.309],
        [0.79, 1.264],
        [0.43, 1.268],
        [0, 1.272],
        [-0.421, 1.268],
        [-0.779, 1.262],
        [-0.784, 1.3],
      ],
      36,
      [-0.489, 0.576],
    )
    for (const t of sides) {
      const a = t > 0 ? 0.577 : -0.491
      const y = 1.763 + 1.321 * Math.cos(a),
        z = 1.321 * Math.sin(a)
      g.box(darkSteel, [0.004, y, z], [1.606, 0.136, 0.037], 0.009)
      g.box(zinc, [0.012, y - 0.057, z + 0.016 * t], [1.58, 0.019, 0.014])
      formedTube(
        g,
        steel,
        [
          [t * 0.68, 2.758, 0.014],
          [t * 0.68, 3.099, 0.125],
          [t * 0.68, 3.049, 0.397],
        ],
        0.026,
        0.067,
        8,
      )
    }
    for (const u of [-0.712, -0.414, 0.226, 0.712]) {
      const line = Array.from({ length: 19 }, (_, i) => {
        const a = -0.48 + i * 0.058
        const r = 1.389 - 0.038 * u * u
        return [u, 1.763 + r * Math.cos(a), r * Math.sin(a)] as V
      })
      strand(g, trimLid, line, 0.019, 8)
    }
  }
  g.beam(frame, [0.677, 2.87, 0.008], [0.677, 2.999, -0.381], 0.071, 0.11, 0.009)
  g.box(frame, [0.063, 3.029, -0.119], [0.531, 0.133, 0.04], 0.013)
  g.box(black, [0.077, 3.021, -0.142], [0.481, 0.077, 0.018])
}

const trimLid = metal.turned(0x848783)

export function drive(p: Plant) {
  sheave(p)
  for (const s of sides) {
    base(p, s)
    guide(p, s)
  }
  motor(p)
  shoe(p)
  brakeCabinet(p)
  guard(p)
}
