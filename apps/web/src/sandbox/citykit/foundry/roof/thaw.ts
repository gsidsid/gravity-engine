// An ice-district reclaimer. A horizontal, double-walled kettle takes
// recovered steam below the frost line. The open, gear-driven mixer has a
// long dry neck so its bearings can be lifted without draining the jacket.
import { add, X, Y, Z, type V } from '../../../vessel/geometry.ts'
import { formedTube, metal } from '../../../port/metalwork.ts'
import { bezier, lateral, shade, socketHead, strand, tau, vertical } from '../form.ts'
import { basalt, cast, slag } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import { dial, fitting, hatch, ink, paper, stencil, strip, tag, wire, zinc } from './hardware.ts'
import {
  aft,
  ash,
  brass,
  circle,
  coal,
  conduit,
  emergency,
  facing,
  iron,
  live,
  pale,
  trace,
  vent,
} from './field.ts'
import { black, bright, front, port, rubber, sides, steel, up, type Plant } from './stock.ts'
import { skinPanel } from './sheet.ts'

const jacket = metal.ceramic(0x868f95)
const soot = metal.satin(0x41494b)
const blued = metal.enamel(0x374655)
const heating = metal.turned(0x796051)
const center: V = [0, 1.039, -0.085]
const quill: V = [-0.614, 0, 0.036]

function saddles(p: Plant) {
  const { g, fine, n } = p
  for (const s of sides) {
    const x = 0.967 * s
    const ax = facing(s)
    // Two isolated load-bearing piers, keyed on the warm side of the curb.
    const foot: V = [x, 0, -0.045]
    g.loft(
      black,
      [
        [0, 0.158, 0.863, 0.028],
        [0.071, 0.18, 0.859, 0.048],
        [0.113, 0.169, 0.811, 0.036],
      ],
      foot,
      vertical,
    )
    cast(g, slag, [x + s * 0.153, 0.363, -0.045], [ax[0], [0, 0, -s], Y], 1.54, 0.568, 0.306, fine, {
      batter: [0.072, 0.106],
      ties: [3, 1],
      lot: s > 0 ? 683 : 316,
    })
    g.loft(
      soot,
      [
        [0.593, 0.175, 0.659, 0.027],
        [0.633, 0.168, 0.672, 0.031],
        [0.731, 0.145, 0.68, 0.032],
      ],
      foot,
      vertical,
    )
    g.band(iron, center, x - 0.128, x + 0.128, 0.735, 0.61, 0.014, fine ? 48 : 16)
    g.band(rubber, center, x - 0.166, x + 0.168, 0.719, 0.657, 0.012, fine ? 48 : 16)
    for (const t of sides) {
      const bulwark: V = [x, 0, t * 0.723 - 0.045]
      g.box(soot, add(bulwark, [0, 0.212, 0]), [0.346, 0.18, 0.171], 0.013)
      g.band(steel, bulwark, 0.273, 0.369, 0.058, 0, 0.011, n, up)
      g.band(iron, bulwark, 0.344, 0.407, 0.049, 0, 0.004, 6, up)
      g.pipe(black, add(bulwark, [0, 0.326, 0]), add(bulwark, [0, 0.462, 0]), 0.023, n)
      if (!fine) continue
      socketHead(g, add(bulwark, [0, 0.462, 0]), Y, 0.017)
      const plate: V = [x, 0.442, t * 0.623 - 0.045]
      const lug = add(plate, [0, 0.131, 0.056 * t])
      g.beam(iron, add(plate, [0, 0.001, -0.033 * t]), lug, 0.083, 0.089, 0.004)
      g.pipe(steel, add(lug, [-0.189, 0, 0]), add(lug, [0.189, 0, 0]), 0.051, n)
      for (const u of sides) socketHead(g, add(lug, [u * 0.189, 0, 0]), [u, 0, 0], 0.024)
      const anchor = add(center, [x, -0.044, 0.719 * t])
      g.box(soot, anchor, [0.253, 0.236, 0.087], 0.016)
      for (const u of sides) boltTab(p, add(anchor, [0.079 * u, 0, 0.0435 * t]), t)
      if (t > 0) weep(g, add(anchor, [0.076, 0.067, 0.0435]), [0.002, -0.128, 0], Z, 0.017, s + 49)
    }
    if (fine) {
      for (let k = 0; k < 7; k++) {
        const d = -0.298 + 0.087 * k
        g.box(iron, [x, 0.073, d], [0.374, 0.047, 0.036], 0.003)
      }
      g.band(steel, center, x - 0.065, x + 0.059, 0.749, 0.708, 0.006, 48)
    }
  }
}
function boltTab(p: Plant, at: V, side: number) {
  for (const j of sides) socketHead(p.g, add(at, [0, 0.073 * j, 0]), [0, 0, side], 0.014)
}

function vacuum(p: Plant) {
  const { g, fine } = p
  const n = fine ? 64 : 16
  g.turn(
    soot,
    center,
    [
      [-1.448, 0],
      [-1.448, 0.303],
      [-1.431, 0.427],
      [-1.386, 0.519],
      [-1.327, 0.606],
      [-1.194, 0.653],
      [1.261, 0.653],
      [1.354, 0.604],
      [1.409, 0.486],
      [1.449, 0.361],
      [1.449, 0],
    ],
    n,
  )
  g.band(jacket, center, -1.338, -1.192, 0.679, 0.584, 0.024, n)
  g.band(pale, center, 1.211, 1.345, 0.682, 0.569, 0.022, n)
  for (const s of sides) {
    const a = facing(s)
    g.band(black, center, 1.382, 1.481, 0.466, 0.279, 0.016, n, a)
    g.band(iron, center, 1.47, 1.506, 0.445, 0.33, 0.011, n, a)
    g.band(blued, center, 1.39, 1.493, 0.337, 0, 0.026, n, a)
    g.band(zinc, center, 1.48, 1.549, 0.155, 0, 0.017, n, a)
    g.band(soot, center, 1.516, 1.588, 0.114, 0, 0.009, 8, a)
    if (fine) {
      circle(p, center, a, 1.506, 0.387, 12, 0.022)
      circle(p, center, a, 1.493, 0.282, 8, 0.015)
      g.band(rubber, center, 1.493, 1.521, 0.202, 0.164, 0.005, 36, a)
      socketHead(g, add(center, [s * 1.588, 0, 0]), [s, 0, 0], 0.03)
    }
  }
  // The removable vacuum sections surround the steam liner. A bare
  // length of tube at the left lets the backup tracing wind past it.
  const plating: [[number, number], [number, number]] = [
    [-0.812, -0.311],
    [-0.268, 0.295],
  ]
  for (const [a, b] of plating) {
    for (let j = 0; j < 6; j++) {
      const start = (tau * j) / 6 + 0.018,
        end = (tau * (j + 1)) / 6 - 0.016
      const mat = j === 2 ? blued : j === 5 ? pale : jacket
      if (fine) skinPanel(p, mat, center, lateral, start, end, a, b, 0.692, 0.692, 0.049, 16)
      else
        g.turn(
          mat,
          center,
          [
            [a, 0.629],
            [a, 0.69],
            [b, 0.69],
            [b, 0.629],
          ],
          4,
          lateral,
          start,
          end,
        )
      if (!fine) continue
      for (const x of [a + 0.053, b - 0.053])
        for (const t of [start + 0.082, end - 0.082]) {
          const at = add(center, [x, 0.69 * Math.cos(t), 0.69 * Math.sin(t)])
          socketHead(g, at, [0, Math.cos(t), Math.sin(t)], 0.011)
        }
    }
  }
  for (const d of [-0.804, -0.291, 0.312, 0.825]) {
    g.band(black, center, d - 0.023, d + 0.028, 0.708, 0.644, 0.006, n)
    if (fine) g.band(zinc, center, d - 0.013, d + 0.012, 0.714, 0.672, 0.004, n)
  }
  trace(p, center, lateral, 0.369, 0.411, 0.681, 6, 0.027, heating, 0.827)
  port(p, -0.614, 0.943, -1.128, -0.614, 0.121)
  port(p, 1.218, 0.734, -1.128, -0.448, 0.094)
}

export function thaw(p: Plant) {
  saddles(p)
  vacuum(p)
  packing(p)
  isolation(p)
  recuperator(p)
  snowStops(p)
}

// The outside drive is deliberately separate from the hot stuffing box.
// Two shoulders bridge the split gland around the polished dry quill.
function packing(p: Plant) {
  const { g, fine, n } = p,
    k = fine ? 39 : 12
  g.turn(
    blued,
    quill,
    [
      [1.566, 0.277],
      [1.593, 0.327],
      [1.758, 0.304],
      [1.805, 0.245],
      [1.826, 0.233],
      [1.853, 0.199],
      [1.901, 0.17],
      [1.924, 0],
    ],
    k,
    up,
  )
  g.band(iron, quill, 1.844, 1.907, 0.311, 0.153, 0.012, k, up)
  g.band(rubber, quill, 1.89, 1.937, 0.202, 0.092, 0.009, k, up)
  g.band(bright, quill, 1.866, 2.701, 0.112, 0, 0.007, n, up)
  g.band(black, quill, 1.966, 2.147, 0.159, 0.08, 0.017, k, up)
  g.band(heating, quill, 2.085, 2.194, 0.178, 0.138, 0.009, k, up)
  for (const s of sides) {
    const x = quill[0] + s * 0.251
    g.loft(
      soot,
      [
        [1.878, 0.096, 0.154, 0.019],
        [1.992, 0.057, 0.109, 0.011],
        [2.432, 0.047, 0.088, 0.009, -0.023 * s],
        [2.514, 0.088, 0.137, 0.014, -0.036 * s],
      ],
      [x, 0, 0.036],
      vertical,
    )
    if (!fine) continue
    const at: V = [x, 2.134, 0.124]
    g.box(zinc, add(at, [-0.013 * s, 0, 0]), [0.064, 0.291, 0.044], 0.008)
    for (const t of sides) socketHead(g, add(at, [-0.013 * s, t * 0.117, 0.022]), Z, 0.013)
  }
  g.band(iron, quill, 2.292, 2.449, 0.154, 0.089, 0.014, k, up)
  g.band(rubber, quill, 2.446, 2.499, 0.271, 0.113, 0.011, k, up)
  g.loft(
    jacket,
    [
      [2.462, 0.286, 0.228, 0.037],
      [2.621, 0.297, 0.269, 0.047],
      [2.815, 0.267, 0.244, 0.031],
      [2.926, 0.223, 0.196, 0.019],
    ],
    quill,
    vertical,
  )
  g.band(black, quill, 2.893, 2.964, 0.236, 0, 0.018, k, up)
  g.band(iron, quill, 2.95, 3.018, 0.219, 0, 0.009, k, up)
  g.band(blued, quill, 3.004, 3.119, 0.152, 0, 0.019, k, up)
  g.band(zinc, quill, 3.106, 3.132, 0.113, 0, 0.008, k, up)
  g.band(soot, quill, 2.8, 2.873, 0.282, 0.199, 0.009, 8, up)
  // Air-side motor under an offset, tapered snow hood.
  const motor: V = [-0.842, 2.658, 0.017],
    a = facing(-1)
  g.band(iron, motor, -0.073, 0.342, 0.172, 0, 0.024, k, a)
  g.turn(
    blued,
    motor,
    [
      [0.12, 0.117],
      [0.133, 0.206],
      [0.162, 0.225],
      [0.493, 0.225],
      [0.572, 0.17],
      [0.609, 0.107],
      [0.609, 0],
    ],
    k,
    a,
  )
  g.band(black, motor, 0.462, 0.567, 0.232, 0.151, 0.012, k, a)
  g.band(iron, motor, 0.528, 0.625, 0.139, 0.07, 0.009, k, a)
  g.band(soot, motor, 0.598, 0.641, 0.115, 0, 0.006, k, a)
  g.loft(
    pale,
    [
      [-1.535, 0.061, 0.254, 0.021, 0.019],
      [-1.483, 0.071, 0.276, 0.018, 0.029],
      [-0.991, 0.084, 0.274, 0.021, 0.066],
      [-0.873, 0.082, 0.276, 0.012, 0.036],
    ],
    [0, 2.931, 0.016],
    lateral,
  )
  for (const s of sides) {
    const root: V = [-1.069, 2.73, 0.014 + s * 0.181]
    g.beam(soot, root, [-1.159, 2.956, 0.014 + s * 0.218], 0.047, 0.088, 0.005)
  }
  if (!fine) return
  circle(p, quill, up, 1.907, 0.26, 8, 0.019, 0.32)
  circle(p, quill, up, 3.018, 0.183, 10, 0.013, 0.22)
  circle(p, motor, a, 0.641, 0.088, 6, 0.012)
  for (let j = 0; j < 19; j++) {
    const t = (tau * j) / 19,
      y = 2.658 + 0.227 * Math.cos(t),
      z = 0.017 + 0.227 * Math.sin(t)
    g.beam(iron, [-1.314, y, z], [-1.012, y, z], 0.017, 0.022)
  }
  for (let j = 0; j < 3; j++)
    g.band(steel, quill, 1.972 + 0.027 * j, 1.99 + 0.027 * j, 0.162, 0.14, 0.003, n, up)
  const plug: V = [-0.615, 2.642, 0.293]
  g.band(soot, plug, -0.041, 0.063, 0.133, 0, 0.018, n, front)
  g.band(bright, plug, 0.046, 0.083, 0.096, 0, 0.011, 6, front)
  socketHead(g, add(plug, [0, 0, 0.083]), Z, 0.04)
  const out: V = [-1.307, 2.497, 0.096]
  g.box(soot, out, [0.179, 0.171, 0.215], 0.012)
  strand(
    g,
    wire,
    bezier(out, [-1.384, 2.218, 0.33], [-1.012, 2.411, 0.488], [-0.92, 1.798, 0.129], 28),
    0.024,
    11,
  )
  g.band(steel, [-0.92, 1.746, 0.129], -0.065, 0.072, 0.061, 0, 0.006, n, up)
  for (const s of sides) {
    const at: V = [-0.614 + s * 0.214, 2.69, 0.289]
    socketHead(g, at, Z, 0.015)
    weep(g, at, [0.002, -0.064, 0], Z, 0.01, 48 + s)
  }
  // Bearing lubricant bleeder and armored temperature line.
  const oil: V = [-0.614, 1.772, 0.282]
  g.band(soot, oil, -0.089, 0.104, 0.052, 0, 0.008, n, front)
  g.band(brass, oil, 0.097, 0.137, 0.045, 0, 0.007, 6, front)
  conduit(
    p,
    [
      [-0.614, 1.772, 0.374],
      [-0.614, 1.763, 0.507],
      [-0.316, 1.527, 0.529],
      [-0.309, 1.153, 0.661],
      [0.47, 1.153, 0.661],
    ],
    0.014,
    0.064,
  )
}

// Front isolation bank. A deep shroud below the eyebrow protects the
// capacitive display, pressure relief and sight ports from refreezing run-off.
function isolation(p: Plant) {
  const { g, fine, n } = p
  const center: V = [0.955, 1.17, 0.63]
  g.box(black, center, [0.882, 0.581, 0.243], 0.04)
  g.loft(
    blued,
    [
      [0.811, 0.381, 0.108, 0.019, 0.027, -0.028],
      [0.936, 0.448, 0.133, 0.024],
      [1.371, 0.423, 0.132, 0.031, -0.009],
      [1.517, 0.457, 0.137, 0.021, -0.042, -0.038],
    ],
    [0.934, 0, 0.64],
    vertical,
  )
  g.loft(
    soot,
    [
      [-0.549, 0.048, 0.178, 0.011],
      [0.248, 0.068, 0.167, 0.011, 0.009, 0.031],
      [0.502, 0.041, 0.147, 0.009, 0.011, 0.039],
    ],
    [0.937, 1.513, 0.706],
    lateral,
  )
  const face: V = [0.938, 1.155, 0.769]
  if (fine) hatch(p, face, 0.806, 0.434, iron)
  else g.box(iron, add(face, [0, 0, 0.003]), [0.806, 0.434, 0.042], 0.018)
  const read: V = [0.804, 1.186, 0.792]
  g.box(black, read, [0.452, 0.226, 0.038], 0.012)
  g.box(p.glass, add(read, [0, 0, 0.019]), [0.409, 0.192, 0.019], 0.009)
  const stop: V = [1.192, 1.171, 0.776]
  g.band(black, stop, -0.031, 0.044, 0.119, 0, 0.016, n, front)
  g.band(emergency, stop, 0.036, 0.059, 0.092, 0.077, 0.005, n, front)
  g.band(iron, stop, 0.028, 0.061, 0.072, 0, 0.01, 8, front)
  g.box(rubber, add(stop, [0, -0.006, 0.06]), [0.039, 0.102, 0.009], 0.004)
  if (!fine) g.box(live, [0.822, 1.208, 0.82], [0.207, 0.035, 0.009])
  // Glove-size relief and screw clamp beneath the cold housing.
  const low: V = [0.629, 0.787, 0.75]
  g.band(steel, low, -0.218, 0.039, 0.115, 0, 0.008, n, front)
  g.band(soot, low, 0.031, 0.078, 0.096, 0, 0.009, n, front)
  g.band(brass, low, 0.067, 0.145, 0.042, 0, 0.007, 6, front)
  g.box(black, add(low, [0.116, -0.031, 0.139]), [0.306, 0.061, 0.043], 0.007)
  const specimen: V = [-0.569, 1.132, 0.572]
  g.band(black, specimen, -0.101, 0.101, 0.246, 0, 0.019, n, front)
  g.band(bright, specimen, 0.067, 0.124, 0.226, 0.162, 0.007, n, front)
  g.band(ink, specimen, 0.089, 0.115, 0.187, 0, 0.009, n, front)
  g.band(p.glass, specimen, 0.106, 0.127, 0.149, 0, 0.007, n, front)
  g.band(iron, specimen, 0.108, 0.151, 0.168, 0.136, 0.008, n, front)
  const meter: V = [-0.009, 1.094, 0.6]
  g.box(iron, meter, [0.353, 0.408, 0.116], 0.027)
  if (fine) dial(p, add(meter, [0, 0.034, 0.081]), 0.123, 0.628)
  else {
    g.band(black, meter, 0.03, 0.083, 0.132, 0, 0.009, n, front)
    g.band(pale, meter, 0.077, 0.092, 0.107, 0, 0.007, n, front)
  }
  // A support arm carries the lower manifold as well as a sacrificial
  // crash rail. Generous clearance for the quarter-turn handle above it.
  formedTube(
    g,
    soot,
    [
      [-1.186, 0.408, 0.444],
      [-1.186, 0.408, 0.96],
      [1.265, 0.408, 0.96],
      [1.265, 0.408, 0.431],
    ],
    0.045,
    0.135,
    fine ? 18 : 7,
  )
  for (const s of sides) {
    const foot: V = [s * 0.962, 0.408, 0.96]
    g.beam(iron, foot, add(foot, [0, -0.171, -0.216]), 0.055, 0.066, 0.006)
    g.beam(steel, add(foot, [0, 0.026, 0]), add(foot, [0, -0.167, -0.207]), 0.027, 0.044)
    g.band(black, foot, -0.08, 0.08, 0.062, 0.039, 0.004, n)
    if (fine) {
      fitting(p, [s * 0.427, 0.408, 0.96], X, 0.045)
      socketHead(g, add(foot, [0, 0, 0.062]), Z, 0.019)
    }
  }
  if (!fine) return
  // Temperature controller and filter loading indicator.
  stencil(p, [0.734, 1.209, 0.8205], '-03', 0.088, live)
  stencil(p, [0.889, 1.216, 0.8205], 'C', 0.059, live)
  strip(p, paper, 0.853, 1.246, 0.8205, 0.011, 0.011)
  for (let j = 0; j < 17; j++) {
    const x = 0.654 + j * 0.018
    strip(
      p,
      j < 8 ? zinc : j < 14 ? p.signal : emergency,
      x,
      1.14,
      0.8205,
      0.011,
      j % 4 ? 0.019 : 0.028,
    )
  }
  for (let j = 0; j < 4; j++) {
    const x = 0.651 + j * 0.104
    g.box(black, [x, 1.015, 0.796], [0.092, 0.055, 0.029], 0.005)
    g.box(j === 0 ? emergency : soot, [x, 1.015, 0.809], [0.078, 0.047, 0.024], 0.004)
    stencil(p, [x, 1.016, 0.821], 'F' + (j + 1), 0.024, paper)
  }
  for (const s of sides) {
    socketHead(g, [1.2 + s * 0.06, 1.008, 0.794], Z, 0.012)
    g.pipe(iron, [0.936 + s * 0.374, 1.452, 0.697], [0.936 + s * 0.374, 1.388, 0.693], 0.027, 7)
    g.box(black, [0.936 + s * 0.323, 1.501, 0.879], [0.057, 0.039, 0.073], 0.006)
  }
  g.band(zinc, low, 0.142, 0.172, 0.032, 0, 0.005, 8, front)
  socketHead(g, add(low, [0, 0, 0.172]), Z, 0.013)
  circle(p, specimen, front, 0.124, 0.193, 8, 0.017)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.067
    const rise = Math.sqrt(0.148 ** 2 - x * x)
    g.beam(soot, add(specimen, [x, -rise, 0.146]), add(specimen, [x, rise, 0.146]), 0.014, 0.009)
  }
  g.box(black, add(meter, [0, -0.139, 0.067]), [0.243, 0.074, 0.031], 0.006)
  stencil(p, add(meter, [0, -0.139, 0.0825]), 'P-102', 0.048, paper)
  const tab: V = [-0.95, 0.827, 0.609]
  g.box(black, tab, [0.252, 0.144, 0.123], 0.011)
  tag(p, add(tab, [0, 0, 0.067]), 0.211, 'S-9')
  // Bracket, grounding tails, weld seams and wear along frequently used edges.
  for (const s of sides) {
    const point: V = [-0.009 + s * 0.143, 1.222, 0.658]
    socketHead(g, point, Z, 0.012)
    weep(g, point, [0.004, -0.142, 0], Z, 0.011, 35 + s)
  }
  conduit(
    p,
    [
      [0.123, 1.438, 0.452],
      [0.13, 1.442, 0.664],
      [0.315, 1.449, 0.674],
      [0.315, 1.263, 0.705],
      [0.564, 1.263, 0.705],
    ],
    0.018,
    0.061,
  )
  conduit(
    p,
    [
      [0.068, 0.935, 0.597],
      [0.068, 0.745, 0.604],
      [0.159, 0.72, 0.688],
      [0.418, 0.72, 0.688],
      [0.418, 1.039, 0.662],
      [0.602, 1.039, 0.662],
    ],
    0.018,
    0.061,
    heating,
  )
  scuff(g, [0.643, 0.965, 0.794], [1.035, 0.966, 0.794], Z, 0.004, 197)
  scuff(g, [0.688, 0.759, 0.9105], [0.841, 0.758, 0.9105], Z, 0.008, 224)
  for (const s of sides)
    weld(g, [s * 0.997, 0.179, 0.7635], [s * 0.861, 0.179, 0.7635], Z, 0.004, 21 + s)
}

function recuperator(p: Plant) {
  const { g, fine, n } = p
  // A removable stack of heat exchange plates bridges the small service
  // lines. The spring washers take up differential thermal expansion.
  const at: V = [0.621, 1.924, -0.457]
  const plates = fine ? 12 : 7
  const pitch = 1.088 / plates
  for (let j = 0; j < plates; j++) {
    const x = -0.544 + (j + 0.5) * pitch
    const c = add(at, [x, 0, 0])
    g.loft(
      j % 4 === 0 ? soot : iron,
      [
        [-0.29 * pitch, 0.364, 0.251, 0.047, 0.045],
        [-0.186 * pitch, 0.382, 0.266, 0.053, 0.041],
        [0.157 * pitch, 0.382, 0.266, 0.053, 0.041],
        [0.304 * pitch, 0.366, 0.25, 0.047, 0.045],
      ],
      c,
      lateral,
    )
    if (fine) {
      for (let k = 0; k < 4; k++) {
        const q = add(c, [0, 0.179 - 0.092 * k, 0.261])
        g.box(k === 1 ? brass : steel, q, [0.054, 0.01, 0.022])
      }
      g.box(shade(soot, 0.84), add(c, [0, 0.425, 0]), [0.027, 0.021, 0.241], 0.004)
    }
  }
  for (const s of sides) {
    const cheek = add(at, [0.58 * s, 0, 0])
    g.box(blued, cheek, [0.132, 0.862, 0.674], 0.034)
    for (const t of sides)
      for (const k of sides) {
        const cap = add(cheek, [0.086 * s, 0.334 * t, 0.285 * k])
        g.band(steel, cap, -0.066, 0.062, 0.041, 0, 0.003, 8)
        if (fine) {
          g.band(black, cap, -0.035, 0.033, 0.053, 0.029, 0.004, 13)
          socketHead(g, add(cap, [0.062 * s, 0, 0]), [s, 0, 0], 0.021)
        }
      }
    for (const t of sides) {
      const y = 0.331 * s
      const c = add(at, [0, y, t * 0.281])
      g.pipe(soot, add(c, [-0.573, 0, 0]), add(c, [0.573, 0, 0]), 0.025, n)
    }
    const base = add(cheek, [0, -0.359, 0.239])
    g.beam(soot, base, add(base, [0, -0.132, 0.087]), 0.162, 0.107, 0.012)
    g.beam(soot, add(base, [0, -0.421, -0.426]), add(base, [0, 0.116, -0.417]), 0.087, 0.081, 0.007)
  }
  const c: V = [0.621, 1.818, -0.186]
  g.box(black, c, [0.932, 0.173, 0.059], 0.016)
  if (fine) tag(p, add(c, [0.207, 0, 0.031]), 0.327, 'U56')
  for (let i = 0; i < 3; i++) {
    const x = 0.293 + i * 0.119
    g.box(i === 0 ? emergency : coal, [x, 1.826, -0.148], [0.094, 0.084, 0.027], 0.005)
  }
  for (const s of sides) {
    const x = s < 0 ? 0.369 : 0.78
    g.pipe(iron, [x, 1.486, 0.408], [x, 1.564, 0.496], 0.052, n)
    conduit(
      p,
      [
        [x, 1.527, 0.462],
        [x, 1.642, 0.553],
        [x, 1.776, 0.329],
        [x, 1.92, 0.312],
        [x, 1.92, -0.224],
      ],
      0.033,
      0.074,
      heating,
    )
    if (fine) {
      const coord: V = [x, 1.92, 0.142]
      fitting(p, coord, Z, 0.033)
      socketHead(g, [x, 1.568, 0.538], Z, 0.014)
    }
  }
  // The relief manifold drains into the return leg below the plate pack.
  const start: V = [1.213, 2.101, -0.641],
    down: V = [1.219, 0.728, -0.817]
  formedTube(
    g,
    iron,
    [start, [1.213, 2.101, -0.916], [1.219, 0.735, -0.916], down],
    0.066,
    0.085,
    fine ? 16 : 7,
  )
  g.band(emergency, [1.216, 0, -0.915], 1.277, 1.444, 0.094, 0, 0.015, n, up)
  conduit(
    p,
    [
      [-0.612, 2.651, -0.185],
      [-0.612, 2.649, -0.473],
      [-0.473, 2.248, -0.734],
      [0.037, 2.248, -0.727],
    ],
    0.022,
    0.12,
  )
  if (!fine) return
  g.band(black, [1.216, 0, -0.915], 1.14, 1.221, 0.088, 0, 0.009, n, up)
  for (const y of [1.108, 1.816]) fitting(p, [1.216, y, -0.915], Y, 0.066)
  const shell: V = [-0.621, 1.241, -0.698]
  g.box(iron, shell, [0.495, 0.348, 0.157], 0.021)
  vent(p, [-0.619, 1.242, -0.77], 0.432, 0.303, 7, soot, aft)
  conduit(
    p,
    [
      [-0.392, 1.207, -0.708],
      [-0.118, 1.207, -0.716],
      [-0.127, 1.64, -0.699],
      [0.133, 1.64, -0.693],
    ],
    0.019,
    0.067,
  )
  const casework: V = [0.531, 1.013, -0.785]
  g.box(soot, casework, [0.397, 0.356, 0.224], 0.034)
  vent(p, add(casework, [0, 0, -0.107]), 0.336, 0.281, 8, ash, aft)
  conduit(
    p,
    [
      [0.537, 1.139, -0.803],
      [0.537, 1.358, -0.839],
      [1.052, 1.382, -0.809],
      [1.217, 1.382, -0.914],
    ],
    0.02,
    0.099,
  )
}

// The long bracket takes transverse ice load through the mounting clamp.
// Two inset service tags remain readable below the snow-breaking crease.
function snowStops(p: Plant) {
  const { g, fine } = p
  for (const s of sides) {
    const foot: V = [1.037 * s, 0.358, 0.803]
    cast(g, s < 0 ? basalt : slag, foot, front, 0.461, 0.676, 0.238, fine, {
      lot: 539 + s,
      ties: [1, 2],
      batter: s > 0 ? [0.044, 0.121] : [0.121, 0.044],
    })
    g.loft(
      iron,
      [
        [0.64, 0.166, 0.162, 0.017],
        [0.705, 0.181, 0.147, 0.019],
        [s > 0 ? 0.719 : 0.904, 0.091, 0.13, 0.024],
      ],
      [0.983 * s, 0, s > 0 ? 0.576 : 0.654],
      vertical,
    )
    const clip = add(foot, [s * 0.078, 0.235, 0])
    g.box(soot, clip, [0.074, 0.271, 0.079], 0.009)
    if (!fine) continue
    for (const t of sides) {
      const q = add(clip, [0, 0.083 * t, 0.0395])
      socketHead(g, q, Z, 0.017)
      weep(g, q, [0.002, -0.044, 0], Z, 0.013, 513 + s + t)
    }
  }
  const cleat: V = [-1.227, 2.972, 0.297]
  g.box(iron, cleat, [0.49, 0.115, 0.039], 0.008)
  g.box(black, add(cleat, [0, 0.002, 0.014]), [0.36, 0.1, 0.039], 0.006)
  for (const q of [-1, 1]) {
    const x = -1.227 + 0.169 * q
    const loss = 0.0051
    g.beam(soot, [x - 0.02, 3.042, -0.247], [x, 3.066, 0.287], 0.041, 0.045, 0.004)
    if (fine) scuff(g, [x - 0.013, 3.07206, -0.035], [x - 0.003, 3.07833, 0.105], Y, loss, 61 + q)
  }
  if (!fine) return
  stencil(p, add(cleat, [0, 0.002, 0.0335]), 'A-08', 0.064, paper)
  for (const s of sides) socketHead(g, add(cleat, [s * 0.212, 0, 0.0195]), Z, 0.013)
  for (const [x, z, k] of [
    [-0.539, 0.937, 0],
    [0.423, 0.932, 1],
  ]) {
    const u: V = [x, 0.41, z]
    g.box(iron, u, [0.159, 0.139, 0.071], 0.008)
    g.box(soot, add(u, [0, 0, 0.042]), [0.132, 0.091, 0.037], 0.006)
    stencil(p, add(u, [0, 0, 0.0605]), k ? '04' : '03', 0.046, paper)
  }
}
