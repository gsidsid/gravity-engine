import { X, Y, Z, type V } from '../../vessel/geometry'
import { metal, formedTube } from '../../port/metalwork'
import { label } from '../../port/legends'
import { cabin } from './cabin'
import { plate, press } from './bodyworkShell'
import { type Car, sides, iron, steel, alloy, pane } from './schedule'

// Upright long-roof estate. The sill, running gear and wheelhouses come
// from the hire car. The three-quarter glass, rear hatch, racks and bow
// are new pressings, with a service drawer below the hatch on each side.
export function estate(b: Car) {
  const { t, fine } = b
  cabin(b)
  press(
    b,
    b.ink,
    [
      [1.491, 0, 0.808, 0.739, 0.054],
      [1.782, 0, 0.823, 0.811, 0.062],
      [2.116, 0, 0.799, 0.79, 0.052],
      [2.329, 0, 0.755, 0.727, 0.043],
    ],
    0.49,
  )
  press(
    b,
    iron,
    [
      [-2.398, 0, 0.802, 0.638, 0.046],
      [-2.306, 0, 0.815, 0.793, 0.069],
      [-2.149, 0, 0.822, 0.796, 0.067],
    ],
    0.44,
  )
  for (const s of sides) {
    const x = 0.597 * s
    const arch = (y: number, z: number): V => [x, y, z]
    if (fine)
      formedTube(
        t,
        steel,
        [arch(1.698, -1.743), arch(1.85, -1.604), arch(1.85, 0.249), arch(1.692, 0.456)],
        0.029,
        0.119,
        12,
      )
    else t.beam(steel, arch(1.849, -1.637), arch(1.849, 0.287), 0.044, 0.059)
    for (const z of [-1.664, 0.358]) t.box(iron, [x, 1.765, z], [0.124, 0.151, 0.231], fine ? 0.019 : 0)
    t.box(b.livery, [s * 0.955, 0.464, 0.092], [0.026, 0.078, 1.82])
    t.box(b.accent, [s * 0.956, 0.351, 0.09], [0.02, 0.117, 1.894])
    t.pipe(
      metal.optic(0xff5425),
      [s * 0.778, 0.818, -2.219],
      [s * 0.705, 1.525, -1.979],
      0.025,
      fine ? 12 : 8,
    )
    if (!fine) continue
    for (const z of [-0.905, 0.128]) {
      t.box(iron, [s * 0.951, 0.665, z], [0.032, 0.058, 0.214], 0.012)
      t.box(alloy, [s * 0.965, 0.669, z], [0.007, 0.019, 0.151])
    }
    t.beam(steel, [0.786 * s, 1.078, 0.93], [0.891 * s, 1.118, 0.893], 0.038, 0.046, 0.012)
    t.box(b.ink, [0.903 * s, 1.124, 0.882], [0.119, 0.103, 0.174], 0.041)
    t.box(pane, [0.904 * s, 1.127, 0.793], [0.081, 0.053, 0.012], 0.005)
    t.box(iron, [s * 0.955, 0.661, -0.132], [0.016, 0.206, 0.011])
    t.box(alloy, [s * 0.961, 0.379, 0.121], [0.012, 0.033, 1.713])
    for (const z of [1.81, 1.91, 2.01, 2.11])
      t.beam(
        iron,
        [s * 0.404, 0.886 - (z - 1.81) * 0.102, z],
        [s * 0.691, 0.879 - (z - 1.81) * 0.102, z + 0.035],
        0.017,
        0.028,
      )
  }
  t.box(iron, [0, 0.464, -2.411], [1.31, 0.12, 0.049], fine ? 0.016 : 0)
  t.box(b.ink, [0, 1.673, -1.965], [1.269, 0.048, 0.212], fine ? 0.022 : 0)
  t.box(metal.optic(0xff482c), [0, 1.667, -2.069], [0.427, 0.018, 0.016])
  if (!fine) return
  t.box(iron, [0, 0.629, -2.409], [0.443, 0.127, 0.027], 0.012)
  plate(b, label.identity, [0, 0.634, -2.425], 0.398, 0.099, 0.13, [-1, 0, 0])
  for (const z of [-1.223, -0.191])
    t.beam(iron, [-0.604, 1.823, z], [0.604, 1.823, z], 0.032, 0.082, 0.012)
}

// Electrically refrigerated swap body. An insulated shell wraps over the
// shallow skid on a three-axle chassis. The air-handling module sits on
// the headboard, clear of the driver's door, and vents through the roof.
export function coldChain(b: Car) {
  const { t, fine } = b
  cabin(b)
  for (const s of sides) {
    t.box(iron, [s * 0.838, 1.193, -1.487], [0.229, 0.156, 3.121])
    t.box(b.accent, [s * 1.087, 1.546, -1.481], [0.044, 0.396, 2.776])
    t.box(b.ink, [s * 1.094, 2.335, -1.477], [0.038, 0.204, 2.79])
  }
  t.loft(
    b.livery,
    [
      [-3.114, 0.982, 0.687, 0.096],
      [-2.986, 1.083, 0.767, 0.129],
      [-0.017, 1.083, 0.767, 0.129],
      [0.184, 0.989, 0.671, 0.124],
    ],
    [0, 1.952, 0],
    [Z, X, Y],
  )
  t.box(iron, [0, 1.932, -3.106], [1.889, 1.316, 0.063], fine ? 0.044 : 0)
  t.box(steel, [0, 2.711, -0.446], [1.707, 0.217, 0.664], fine ? 0.059 : 0)
  t.box(iron, [0, 2.819, -0.456], [1.441, 0.03, 0.505], fine ? 0.014 : 0)
  for (const s of sides) {
    t.box(b.livery, [s * 0.462, 1.941, -3.134], [0.881, 1.243, 0.043], fine ? 0.028 : 0)
    t.pipe(alloy, [s * 0.31, 1.318, -3.163], [s * 0.31, 2.563, -3.163], 0.019, fine ? 12 : 8)
    if (!fine) continue
    for (const y of [1.398, 2.416]) {
      t.box(steel, [s * 0.841, y, -3.158], [0.211, 0.126, 0.036], 0.016)
      t.pipe(iron, [s * 0.891, y - 0.074, -3.167], [s * 0.891, y + 0.074, -3.167], 0.026, 10)
      t.box(iron, [s * 0.309, y, -3.156], [0.121, 0.058, 0.057], 0.017)
    }
    t.pipe(iron, [s * 0.278, 1.786, -3.184], [s * 0.647, 1.786, -3.184], 0.021, 12)
    t.box(steel, [s * 0.528, 1.791, -3.158], [0.183, 0.111, 0.053], 0.014)
    t.box(b.ink, [s * 0.693, 2.252, -3.157], [0.324, 0.123, 0.022], 0.008)
    t.pipe(metal.optic(0xffb54e), [s * 1.09, 2.531, -2.743], [s * 1.09, 2.531, -2.526], 0.017, 10)
    for (const z of [-2.842, -0.116]) {
      t.box(steel, [s * 1.076, 1.929, z], [0.038, 1.215, 0.073], 0.013)
      for (const y of [1.414, 2.437]) t.pipe(alloy, [s * 1.086, y, z], [s * 1.117, y, z], 0.038, 8)
    }
    for (let i = 0; i < 8; i++) {
      const z = -0.334 - 0.321 * i
      t.box(iron, [s * 1.105, 1.577, z], [0.023, 0.189, 0.028], 0.009)
    }
    const x = s * 1.108
    formedTube(
      t,
      steel,
      [
        [x, 1.104, 0.45],
        [x, 1.337, 0.45],
        [x, 1.337, 1.31],
        [x, 1.104, 1.31],
      ],
      0.021,
      0.059,
      12,
    )
    for (const z of [0.45, 1.31]) t.pipe(iron, [x, 1.088, z], [x, 1.156, z], 0.039, 12)
    // The forward pillar carries the mirror even with the door glass
    // down. A triangular stay returns to the top of the same casting.
    t.box(iron, [s * 0.888, 1.668, 2.625], [0.099, 0.139, 0.119], 0.019)
    t.beam(iron, [s * 0.891, 1.637, 2.616], [s * 1.096, 1.741, 2.077], 0.054, 0.051)
    t.beam(steel, [s * 0.899, 1.718, 2.61], [s * 1.09, 1.791, 2.105], 0.022, 0.027)
    t.box(b.ink, [s * 1.106, 1.742, 2.062], [0.128, 0.221, 0.18], 0.046)
    t.box(pane, [s * 1.106, 1.743, 1.978], [0.092, 0.147, 0.019], 0.007)
    plate(b, label.cargo, [s * 1.116, 2.336, -1.997], 0.71, 0.172, 0.092, [0, 0, -s])
    const axis = [Y, Z, X] as [V, V, V]
    t.band(steel, [s * 0.465, 2.827, -0.458], 0, 0.032, 0.223, 0.198, 0.007, 18, axis)
    t.pipe(iron, [s * 0.465, 2.831, -0.458], [s * 0.465, 2.872, -0.458], 0.062, 12)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      const v = (q: number): V => [s * 0.465 + Math.cos(a) * q, 2.849, -0.458 + Math.sin(a) * q]
      t.beam(alloy, v(0.047), v(0.205), 0.021, 0.048, 0.007)
    }
  }
  if (!fine) return
  t.box(iron, [0, 0.381, -3.153], [1.71, 0.152, 0.093], 0.019)
  t.box(iron, [0, 0.467, 3.162], [1.38, 0.159, 0.076], 0.023)
  t.box(steel, [0, 0.784, 3.178], [0.771, 0.427, 0.043], 0.017)
  for (let i = 0; i < 8; i++) t.box(iron, [0, 0.638 + i * 0.044, 3.201], [0.689, 0.021, 0.024])
  plate(b, label.release, [0.687, 2.244, -3.171], 0.311, 0.077, 0.06, [-1, 0, 0])
}
