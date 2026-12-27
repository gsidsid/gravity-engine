import { formedTube, metal } from '../../../port/metalwork'
import { add, mul, X, Y, Z, type Axes, type V } from '../../../vessel/geometry'
import { type Site, ash, pewter, pitch, rubber, sides, up } from './commons.ts'
import { ivory, label, tint, zinc } from './fabric.ts'
import { blue, iron } from './orbit.ts'
import { pour, shutter } from './casting.ts'
import { stain } from './stain.ts'

const back: Axes = [mul(X, -1), Y, mul(Z, -1)]
const castIron = metal.carbon(0x303337)
const oxide = metal.enamel(0x694334)
const spent = metal.grit(0x464439)

// The desert court borrows shade from a repurposed handling gantry. Only
// one sideline carries loads. The counterweighted columns land outside
// the service lane, so the other side opens directly onto the walk.
function anchor(s: Site, z: number, second: boolean) {
  const { g, m, fine } = s
  const x = -3.292
  g.loft(
    ash,
    [
      [0.024, 0.526, 0.489, 0.104],
      [0.178, 0.504, 0.496, 0.083],
      [0.383, 0.388, 0.448, 0.089],
    ],
    [x, 0, z],
    up,
  )
  g.loft(
    shutter,
    [
      [0.293, 0.361, 0.424, 0.072],
      [0.69, 0.334, 0.367, 0.052],
      [2.73, 0.25, 0.206, 0.032, 0, -0.187],
      [3.352, 0.327, 0.289, 0.071, 0, -0.083],
    ],
    [x, 0, z],
    up,
  )
  pour(s, [x, 1.476, z + 0.339], 0.667, 2.116, 0.121, second ? 3 : 8)
  pour(s, [x - 0.103, 1.919, z - 0.318], 0.469, 2.507, 0.122, second ? 5 : 9, back, ash)
  g.box(castIron, [x, 3.469, z], [0.729, 0.438, 0.846], fine ? 0.041 : 0)
  g.box(iron, [x, 3.675, z], [0.854, 0.117, 0.901])
  g.beam(shutter, [x - 0.171, 1.668, z], [-1.607, 3.818, z], 0.432, 0.462)
  g.beam(iron, [x - 0.049, 2.275, z], [-1.368, 3.728, z], 0.162, 0.496)
  g.beam(castIron, [-3.603, 3.89, z], [3.434, 3.161, z], 0.281, 0.269)
  g.beam(iron, [-3.594, 4.049, z], [3.433, 3.304, z], 0.079, 0.408)
  g.beam(iron, [-3.601, 3.735, z], [3.433, 3.011, z], 0.076, 0.377)
  g.box(m.inlay, [x - 0.103, 4.241, z], [0.492, 0.698, 0.362], fine ? 0.051 : 0)
  if (!fine) return
  for (const t of sides) {
    const zz = z + 0.182 * t
    g.pipe(iron, [x - 0.117, 4.459, zz], [2.875, 3.379, zz], 0.041, 9)
    g.pipe(zinc, [x - 0.117, 4.459, zz], [-2.531, 4.325, zz], 0.076, 9)
    g.pipe(zinc, [x - 0.113, 4.469, z + 0.161 * t], [x - 0.113, 4.469, z + 0.244 * t], 0.095, 10)
    g.pipe(iron, [x - 0.111, 4.469, z + 0.232 * t], [x - 0.111, 4.469, z + 0.268 * t], 0.054, 6)
    for (let j = 0; j < 7; j++) {
      const u = -2.647 + j * 0.888,
        h = 3.792 - 0.092 * j
      g.box(j === 3 ? oxide : pewter, [u, h, z + 0.146 * t], [0.059, 0.268, 0.061])
      g.pipe(iron, [u, h, z + 0.129 * t], [u, h, z + 0.196 * t], 0.031, 7)
    }
  }
  g.box(pitch, [x + 0.217, 1.29, z + 0.363], [0.146, 0.604, 0.084], 0.014)
  for (let k = 0; k < 8; k++)
    g.box(iron, [x + 0.215, 1.126 + k * 0.053, z + 0.404], [0.088, 0.019, 0.027])
  g.box(oxide, [x - 0.077, 1.373, z + 0.377], [0.337, 0.45, 0.091], 0.027)
  label(s, second ? 'B2' : 'A1', [x - 0.079, 1.42, z + 0.4225], 0.122, ivory)
  stain(s, [x - 0.161, 1.197, z + 0.4225], [0.013, 0.079, 0], Z, 0.068, 29, 'chips')
  for (let j = 0; j < 3; j++) {
    const u = x + 0.342 + j * 0.055
    formedTube(
      g,
      j ? rubber : oxide,
      [
        [u - 0.122, 0.378, z - 0.056],
        [u, 0.794, z - 0.019],
        [u, 1.747, z - 0.157],
        [u - 0.259, 2.421, z - 0.177],
      ],
      0.021,
      0.126,
      7,
    )
    g.box(iron, [u, 1.012, z - 0.051], [0.031, 0.046, 0.132])
  }
}

export function gantry(s: Site) {
  const { g, m, fine, w } = s
  anchor(s, -3.134, false)
  anchor(s, -0.179, true)
  for (let j = 0; j < 6; j++) {
    const x = -3.363 + j * 1.291,
      y = 3.988 - 0.134 * j
    const tip = j < 3 ? 3.133 - j * 0.201 : 2.667 - (j - 2) * 0.486
    g.beam(j === 1 ? oxide : castIron, [x, y, -4.124], [x, y + 0.367, tip], 0.194, 0.198)
    g.beam(iron, [x, y - 0.417, -0.89], [x, y + 0.282, tip - 0.231], 0.098, 0.129)
    g.box(iron, [x, y - 0.204, -0.373], [0.217, 0.484, 0.217])
    if (fine) {
      g.box(oxide, [x, y + 0.274, tip - 0.134], [0.257, 0.317, 0.231], 0.023)
      g.pipe(zinc, [x - 0.157, y + 0.32, tip - 0.117], [x + 0.157, y + 0.32, tip - 0.117], 0.052, 9)
    }
  }
  for (let j = 0; j < 5; j++) {
    const x = -3.363 + j * 1.291
    const tip = j < 2 ? 3.127 - (j + 1) * 0.201 : 2.667 - (j - 1) * 0.486
    const count = Math.floor((tip + 4.084) / 0.469)
    const z0 = -4.102,
      length = (tip - z0) / count
    for (let k = 0; k < count; k++) {
      const z = z0 + (k + 0.5) * length,
        y = 4.029 - 0.134 * j + (0.363 * (k + 0.5)) / count
      const a: V = [x - 0.029, y, z],
        b: V = [x + 1.321, y - 0.133, z + 0.002]
      const plate = (j === 2 && k === 4) || (j === 1 && k === 10) ? oxide : (k + j) % 4 ? spent : iron
      g.beam(tint(plate, 6 * Math.sin(k * 18 + j * 42)), a, b, 0.069, length - 0.062)
      if (!fine) continue
      g.beam(
        iron,
        add(a, [0, 0.059, -length * 0.369]),
        add(b, [0, 0.059, -length * 0.369]),
        0.078,
        0.047,
      )
      for (const t of sides) {
        const q: V = [x + 0.648 + 0.517 * t, y - 0.027 - 0.053 * t, z]
        g.pipe(zinc, add(q, [0, -0.019, 0]), add(q, [0, 0.014, 0]), 0.019, 6)
      }
    }
    const endY = 4.372 - 0.134 * j
    g.beam(
      castIron,
      [x - 0.067, endY, tip - 0.109],
      [x + 1.377, endY - 0.136, tip - 0.109],
      0.243,
      0.117,
    )
    g.beam(
      zinc,
      [x + 0.012, endY - 0.037, tip - 0.043],
      [x + 1.289, endY - 0.168, tip - 0.043],
      0.046,
      0.047,
    )
    if (j % 2 === 1) {
      g.box(pitch, [x + 0.572, 3.6 - 0.134 * j, -0.824], [0.375, 0.104, 1.996], fine ? 0.021 : 0)
      g.box(m.glow, [x + 0.572, 3.539 - 0.134 * j, -0.824], [0.261, 0.033, 1.884])
      g.box(iron, [x + 0.587, 3.708 - 0.134 * j, -0.174], [0.279, 0.311, 0.174])
      w.lamp([x + 0.572, 3.484 - 0.134 * j, -0.829], m.glow[0], 1.707, -1.099)
      if (fine)
        for (let k = 0; k < 11; k++)
          g.box(iron, [x + 0.572, 3.542 - 0.134 * j, -1.63 + 0.159 * k], [0.313, 0.061, 0.026])
    }
  }
  // Three abandoned cable routes terminate in insulated loops below the
  // last bay. The replacement circuit is tied directly to the front beam.
  if (fine)
    for (let i = 0; i < 3; i++) {
      const z = -0.17 + i * 0.037
      formedTube(
        g,
        i ? rubber : oxide,
        [
          [0.561, 3.503, z],
          [0.623, 3.104 - i * 0.12, z],
          [1.266, 3.027 - i * 0.134, z],
          [1.637, 3.071 - i * 0.097, z],
          [1.787, 3.34, z],
        ],
        0.015,
        0.162,
        7,
      )
    }
}

// Storm returns lock the heated floor into the sheltered end of the ice
// court. Heat-exchanger outlets stay above eye level on the service side.
export function storm(s: Site) {
  const { g, m, fine } = s
  for (const t of sides) {
    const x = t * 3.578
    const out: Axes = [[0, 0, -t], Y, [t, 0, 0]]
    for (let j = 0; j < 3; j++) {
      const z = -3.349 + j * 1.369
      pour(s, [x + t * 0.244, 0.671, z], 1.352, 1.284, 0.493, 7 * j + t, out, tint(shutter, 4 * j))
      const u = x + t * 0.197
      g.box(blue, [u, 1.385, z], [0.108, 0.277, 1.317])
      g.box(m.glass, [x, 2.21, z], [0.084, 1.634, 1.348])
      g.box(iron, [x, 3.21, z], [0.283, 0.366, 1.365])
      g.box(j === 2 ? m.inlay : ash, [x, 3.489, z], [0.369, 0.278, 1.34])
      g.box(m.trim, [x + t * 0.039, 1.62, z], [0.104, 0.038, 1.344])
      if (!fine) continue
      g.box(pitch, [x + t * 0.117, 3.221, z], [0.122, 0.293, 1.236])
      for (let k = 0; k < 9; k++)
        g.box(zinc, [x + t * 0.173, 3.218, z + (k - 4) * 0.128], [0.077, 0.255, 0.029])
      for (let i = 0; i < 6; i++)
        g.box(pitch, [x + t * 0.263, 1.259, z + (i - 2.5) * 0.199], [0.073, 0.067, 0.083])
      g.box(iron, [x + t * 0.044, 2.227, z], [0.027, 1.461, 0.066])
    }
    for (let i = 0; i < 4; i++) {
      const z = -4.022 + 1.369 * i
      g.box(iron, [x, 2.235, z], [0.178, 2.468, 0.133], fine ? 0.021 : 0)
      if (fine) {
        g.box(oxide, [x + t * 0.092, 1.556, z], [0.053, 0.448, 0.097], 0.017)
        g.pipe(zinc, [x + t * 0.072, 1.695, z], [x + t * 0.129, 1.695, z], 0.032, 6)
      }
    }
    g.box(iron, [t * 3.649, 1.313, -1.979], [0.209, 0.129, 4.115])
    g.box(ash, [t * 3.531, 3.12, 0.286], [0.421, 0.687, 0.813], fine ? 0.047 : 0)
    g.beam(shutter, [t * 3.564, 0.437, 0.219], [t * 3.363, 3.371, 0.389], 0.317, 0.37)
    g.beam(castIron, [t * 3.462, 3.46, -3.971], [t * 3.462, 3.456, 0.673], 0.218, 0.353)
    if (fine)
      formedTube(
        g,
        iron,
        [
          [t * 3.241, 3.537, -0.151],
          [t * 3.275, 3.566, 0.706],
          [t * 3.579, 3.528, 0.871],
          [t * 3.646, 2.991, 0.524],
        ],
        0.043,
        0.155,
        9,
      )
  }
  // Backdraft panel doubles as a service chase for the scorer.
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 1.331
    pour(s, [x, 1.281, -4.509], 1.321, 2.508, 0.239, 33 + i, back)
    g.box(m.inlay, [x, 2.744, -4.369], [1.2, 0.497, 0.159], fine ? 0.029 : 0)
    if (!fine) continue
    g.box(pitch, [x, 2.738, -4.449], [1.056, 0.382, 0.024])
    for (let j = 0; j < 6; j++) g.box(iron, [x, 2.584 + j * 0.061, -4.463], [0.988, 0.026, 0.103])
    g.box(ash, [x, 3.074, -4.375], [1.327, 0.156, 0.381])
  }
  g.box(iron, [0, 3.203, -4.225], [6.691, 0.243, 0.387])
  // A folded diaphragm ties the gable back to the intake wall rather
  // than leaving an open wedge above the heating equipment.
  g.loft(
    iron,
    [
      [3.268, 0.096, 3.228, 0.047],
      [3.541, 0.091, 3.199, 0.044],
      [4.522, 0.081, 0.095, 0.027],
    ],
    [0, 0, -4.181],
    up,
  )
  for (let i = 0; i < 9; i++) {
    const h = 3.366 + 0.117 * i
    const span = 6.017 - 0.647 * i
    g.box(i === 4 ? oxide : m.inlay, [0, h, -4.268], [span, 0.081, 0.081])
    if (fine) g.box(zinc, [0, h + 0.033, -4.303], [span - 0.011, 0.028, 0.031])
  }
  g.box(castIron, [0, 3.901, -4.267], [0.148, 1.227, 0.128])
  for (const t of sides) {
    g.box(blue, [t * 3.381, 1.611, -4.152], [0.259, 3.174, 0.357], fine ? 0.033 : 0)
    g.beam(iron, [t * 2.751, 3.318, -4.026], [t * 0.103, 4.324, -4.064], 0.12, 0.136)
  }
  for (const t of sides)
    g.beam(blue, [t * 3.316, 3.167, -4.327], [t * 3.344, 3.533, -3.939], 0.28, 0.257)
}
