import { X, Y, Z, add, mul, roll, tilt, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { bezier, front, lateral, shade, sides, strand, tau, vertical } from '../form.ts'
import {
  bone,
  bronze,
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
} from '../household/hardware.ts'
import { scuff, weep } from '../wear.ts'
import { block, blue, flap, flange, pilot, rub, wick, zinc, type Bench } from './trim.ts'

/** The bronze pull opens a normally shut contact and taps the bronze lip.
 * A split drip shield drains outside the clapper's swept radius. */
export function pull(b: Bench) {
  const { g, n, fine, tube } = b
  const p: V = [0, 0.269, 0.006]
  const k = fine ? 32 : 14
  flap(b, ink, [0, 0.23, -0.12], 0.138, 0.243, 0.018, 0.031)
  flap(b, metal.enamel(0x414f46), [0, 0.241, -0.106], 0.123, 0.322, 0.027, 0.025)
  for (const s of sides) {
    screw(b, [s * 0.042, 0.376, -0.079], Z, 0.008)
    screw(b, [s * 0.042, 0.105, -0.079], Z, 0.006)
  }
  g.box(gun, [0, 0.376, -0.038], [0.071, 0.043, 0.122], 0.005)
  // The bell is hollow right up to the bored mounting crown.
  g.turn(
    zinc,
    p,
    [
      [0, 0.099],
      [0.006, 0.101],
      [0.011, 0.1],
      [0.016, 0.091],
      [0.022, 0.082],
      [0.036, 0.074],
      [0.062, 0.069],
      [0.073, 0.064],
      [0.081, 0.052],
      [0.086, 0.03],
      [0.092, 0.026],
      [0.096, 0.022],
      [0.096, 0.011],
      [0.083, 0.011],
      [0.077, 0.043],
      [0.072, 0.053],
      [0.063, 0.06],
      [0.021, 0.068],
      [0.003, 0.089],
      [0, 0.091],
      [0, 0.099],
    ],
    k,
    vertical,
  )
  g.band(bronze, p, 0.025, 0.031, 0.079, 0.067, 0.001, k, vertical)
  g.band(iron, p, 0.074, 0.089, 0.025, 0.01, 0.001, k, vertical)
  g.pipe(gun, add(p, [0, -0.064, 0]), add(p, [0, 0.122, 0]), 0.011, n)
  g.turn(
    bronze,
    p,
    [
      [-0.028, 0],
      [-0.028, 0.009],
      [-0.019, 0.017],
      [-0.007, 0.02],
      [0.006, 0.018],
      [0.014, 0.011],
    ],
    k,
    vertical,
  )
  g.band(iron, p, 0.106, 0.131, 0.019, 0.006, 0.002, n, vertical)
  screw(b, add(p, [0, 0.131, 0]), Y, 0.009)
  // Forged lever and preloaded return spring.
  const c: V = [0, 0.176, -0.055]
  g.box(ink, c, [0.062, 0.063, 0.081], 0.005)
  g.band(gun, c, -0.049, 0.049, 0.022, 0, 0.003, n, lateral)
  g.box(iron, add(c, [0, 0.014, 0.042]), [0.021, 0.019, 0.111], 0.004, roll(0.204))
  g.band(oxide, c, 0.034, 0.037, 0.029, 0.017, 0.001, n, lateral)
  screw(b, add(c, [0.049, 0, 0]), X, 0.012)
  screw(b, add(c, [-0.049, 0, 0]), mul(X, -1), 0.012)
  const coil = Array.from({ length: fine ? 85 : 24 }, (_, i): V => {
    const t = i / (fine ? 84 : 23),
      a = t * tau * 5
    return add(c, [-0.038 + 0.025 * t, 0.023 * Math.sin(a), 0.023 * Math.cos(a)])
  })
  strand(g, copper, coil, 0.0018, fine ? 7 : 5)
  tube(
    iron,
    [
      [0, 0.171, 0.033],
      [0, 0.073, 0.033],
      [-0.042, 0.073, 0.033],
      [-0.042, 0.022, 0.033],
      [0.042, 0.022, 0.033],
      [0.042, 0.073, 0.033],
      [-0.012, 0.073, 0.033],
    ],
    0.006,
    0.014,
  )
  g.pipe(hide, [-0.03, 0.022, 0.033], [0.03, 0.022, 0.033], 0.01, n)
  for (const s of sides)
    g.band(bronze, [s * 0.026, 0.022, 0.033], -0.003, 0.003, 0.011, 0.009, 0.0005, n, lateral)
  if (fine)
    for (let i = -4; i <= 4; i++)
      g.band(
        shade(hide, 0.66),
        [i * 0.0048, 0.022, 0.033],
        -0.0009,
        0.0009,
        0.0104,
        0.0092,
        0,
        n,
        lateral,
      )
  web(b, gun, 0, 0.299, 0.011, [
    [0.334, -0.093],
    [0.447, -0.093],
    [0.421, 0.101],
    [0.397, 0.114],
  ])
  for (const s of sides) {
    g.beam(
      metal.satin(0x766040),
      [s * 0.141, 0.449, -0.089],
      [s * 0.141, 0.426, 0.102],
      0.009,
      0.012,
      0.002,
    )
    g.beam(ink, [s * 0.141, 0.418, 0.102], [s * 0.114, 0.331, -0.083], 0.009, 0.017, 0.002)
    g.box(gun, [s * 0.081, 0.338, -0.086], [0.084, 0.034, 0.029], 0.004)
  }
  web(b, ink, 0, 0.191, 0.006, [
    [0.425, 0.092],
    [0.42, 0.102],
    [0.403, 0.112],
  ])
  if (fine) {
    for (const s of sides) {
      g.band(iron, [s * 0.094, 0.385, -0.073], -0.023, 0.016, 0.011, 0, 0.001, n, front)
      screw(b, [s * 0.094, 0.385, -0.057], Z, 0.007)
    }
    for (let i = -5; i <= 5; i++) {
      const p: V = [0.019 * i, 0.4525 - 0.134 * 0.112, 0.019]
      g.beam(zinc, add(p, [0, 0.008, -0.057]), add(p, [0, -0.006, 0.047]), 0.0013, 0.0035)
    }
  }
  rub(b, [0, 0.104, -0.079], 0.047, 6)
  if (fine) weep(g, [0.041, 0.376, -0.079], [0.003, -0.099, 0], Z, 0.012, 197)
}

/** Heated push vane, threaded piston and a sealed elastomer bellows.
 * The insulating finger pad tips toward a hand approaching from below. */
export function vane(b: Bench) {
  const { g, n, fine, tube } = b
  const c: V = [0, 0.226, -0.063]
  block(b, blue, 0, 0.236, -0.12, -0.082, 0.214, 0.324, 0.063, 0.008)
  block(b, oil, 0, 0.232, -0.089, -0.054, 0.204, 0.307, 0.059)
  flange(b, c, zinc, [
    [-0.029, 0.117, 0.164, 0.055],
    [-0.006, 0.121, 0.169, 0.054],
    [0.027, 0.123, 0.173, 0.049],
    [0.034, 0.119, 0.169, 0.042],
    [0.034, 0.101, 0.151, 0.039],
    [0.011, 0.086, 0.126, 0.042, gun],
    [-0.019, 0.081, 0.123, 0.04, blue],
  ])
  const q = add(c, [0, -0.029, 0])
  g.band(gun, q, 0.004, 0.027, 0.084, 0, 0.004, n * 2, front)
  g.band(iron, q, 0.025, 0.031, 0.074, 0, 0.002, n * 2, front)
  const profile: [number, number][] = [
    [0.01, 0.048],
    [0.026, 0.059],
  ]
  for (let i = 0; i < 5; i++)
    profile.push([0.03 + i * 0.014, 0.069], [0.036 + i * 0.014, 0.068], [0.041 + i * 0.014, 0.055])
  profile.push([0.113, 0.043], [0.113, 0.019])
  g.turn(metal.elastic(0x252927), q, profile, n * 2, front)
  g.band(iron, q, 0.061, 0.127, 0.024, 0, 0.003, n, front)
  g.band(blue, q, 0.103, 0.122, 0.048, 0.017, 0.002, n + 4, front)
  const cover = add(q, [0, -0.011, 0.134])
  g.box(blue, cover, [0.161, 0.216, 0.041], 0.016, roll(0.176))
  g.box(ink, add(cover, [0, -0.002, 0.017]), [0.139, 0.168, 0.018], 0.007, roll(0.176))
  for (let j = -3; j <= 3; j++)
    g.box(
      j === 2 ? oxide : metal.ceramic(0x8c999c),
      add(cover, [0, 0.019 * j, 0.029 + 0.00338 * j]),
      [0.11, 0.012, 0.007],
      0.002,
      roll(0.176),
    )
  for (const s of sides) {
    tube(
      gun,
      [
        [0.092 * s, 0.112, -0.039],
        [0.121 * s, 0.144, -0.018],
        [0.121 * s, 0.299, -0.018],
        [0.082 * s, 0.36, -0.039],
      ],
      0.009,
      0.027,
    )
    screw(b, [0.109 * s, 0.223, -0.029], Z, 0.007)
    if (fine)
      for (const k of sides)
        g.band(
          tin,
          [0.121 * s, 0.218 + k * 0.054, -0.018],
          -0.006,
          0.006,
          0.012,
          0.008,
          0.001,
          n,
          vertical,
        )
  }
  // Recessed triangular vault. The narrow strip heater sits inside.
  g.loft(
    blue,
    [
      [-0.092, 0.107, 0.047, 0.03, 0, 0],
      [-0.06, 0.138, 0.049, 0.031, 0, 0.011],
      [0.078, 0.125, 0.023, 0.014, 0, 0.005],
      [0.111, 0.114, 0.013, 0.01, 0, -0.003],
    ],
    [0, 0.359, 0],
    front,
  )
  g.box(ink, [0, 0.35, 0.097], [0.202, 0.023, 0.036], 0.006)
  g.box(wick, [0, 0.349, 0.112], [0.161, 0.011, 0.011], 0.004)
  flap(b, gun, [0, 0.283, -0.062], 0.153, 0.056, 0.049, 0.013)
  g.box(pilot, [0, 0.282, -0.012], [0.092, 0.009, 0.005], 0.001)
  stencil(b, 'CALL', [0, 0.365, 0.111], front, 0.011, bone)
  for (const s of sides) {
    screw(b, [s * 0.092, 0.366, 0.111], Z, 0.006)
    g.band(iron, [s * 0.091, 0.345, -0.027], -0.014, 0.022, 0.017, 0, 0.002, n, front)
  }
  if (fine) {
    scuff(g, [0.013, 0.349, 0.1175], [0.061, 0.348, 0.1175], Z, 0.001, 113)
    rub(b, [0, 0.296, -0.013], 0.097, 19)
  }
}

/** Dust passes between independent slotted reed guards. A finger lever
 * rocks the two unequal hammers against the long and short reeds. */
export function reeds(b: Bench) {
  const { g, n, fine, tube } = b
  flap(b, ink, [0, 0.23, -0.12], 0.26, 0.096, 0.021, 0.018)
  flap(b, metal.enamel(0x584339), [0, 0.254, -0.105], 0.266, 0.216, 0.018, 0.015)
  for (const s of sides) {
    const x = s * 0.085,
      L = s < 0 ? 0.296 : 0.206,
      top = 0.237 + 0.5 * L
    const p: V = [x, top, -0.064]
    g.box(ink, add(p, [0, -0.5 * L, -0.032]), [0.073, L + 0.023, 0.024], 0.006)
    g.box(gun, add(p, [0, -0.011, 0.006]), [0.065, 0.049, 0.064], 0.007)
    g.box(bronze, add(p, [0, -0.5 * L, 0.031]), [0.037, L, 0.013], 0.004)
    g.box(tin, add(p, [0, -0.5 * L - 0.009, 0.038]), [0.019, L - 0.027, 0.004], 0.001)
    screw(b, add(p, [0, -0.012, 0.038]), Z, 0.009)
    g.box(iron, add(p, [0, -0.5 * L, 0.014]), [0.116, L * 0.11, 0.115], 0.006)
    for (const i of sides) {
      const x1 = x + 0.045 * i
      const frame: V = [x1, top + 0.016, -0.081]
      g.beam(gun, frame, add(frame, [0, -L - 0.041, 0]), 0.011, 0.015, 0.003)
      g.beam(gun, add(frame, [0, 0, 0.093]), add(frame, [0, -L - 0.052, 0.093]), 0.014, 0.016, 0.003)
      tube(
        iron,
        [
          add(frame, [0, 0, -0.004]),
          add(frame, [0, 0.029, 0.021]),
          add(frame, [0, 0.017, 0.094]),
          add(frame, [0, -0.037, 0.094]),
        ],
        0.006,
        0.014,
      )
    }
    g.box(gun, add(p, [0, -L + 0.004, -0.034]), [0.108, 0.027, 0.042], 0.004)
    for (const i of sides)
      g.box(gun, add(p, [i * 0.045, -L - 0.012, 0.041]), [0.019, 0.024, 0.101], 0.003)
    const rows = s < 0 ? 7 : 4
    for (let j = 0; j < rows; j++) {
      const t = (j + 0.5) / rows
      const pos = add(p, [0, -L * t, 0.08])
      g.box(
        j === 1 && s > 0 ? oxide : metal.satin(0x795f4b),
        pos,
        [0.103, 0.013, 0.031],
        0.004,
        roll(-0.32),
      )
      if (fine) for (const end of sides) screw(b, add(pos, [0.042 * end, 0.005, 0.014]), Z, 0.003)
    }
  }
  const c: V = [-0.006, 0.197, 0.017]
  g.box(gun, [0, 0.211, -0.044], [0.064, 0.107, 0.118], 0.007)
  g.band(oil, c, -0.037, 0.022, 0.046, 0, 0.006, n + 4, front)
  g.band(iron, c, 0.014, 0.039, 0.032, 0, 0.003, n, front)
  g.box(bronze, add(c, [0.025, -0.079, 0.026]), [0.024, 0.193, 0.018], 0.005, tilt(0.298))
  g.box(hide, add(c, [0.043, -0.137, 0.027]), [0.038, 0.083, 0.034], 0.008, tilt(0.298))
  for (const s of sides) {
    const p: V = [s * 0.068, 0.254 + s * 0.029, 0.044]
    g.pipe(iron, add(c, [0, 0, 0.024]), p, 0.006, n)
    g.band(gun, p, -0.066, 0.046, 0.016, 0, 0.003, n, front)
    g.band(ink, p, 0.039, 0.054, 0.019, 0, 0.003, n, front)
    screw(b, add(p, [0, 0, 0.054]), Z, 0.009)
    g.band(bronze, p, -0.068, -0.052, 0.019, 0.012, 0.002, n, front)
  }
  screw(b, add(c, [0, 0, 0.039]), Z, 0.014)
  const cable = bezier(
    [0.009, 0.241, 0.039],
    [0.073, 0.294, 0.076],
    [0.031, 0.382, -0.044],
    [0.03, 0.331, -0.093],
    fine ? 24 : 9,
  )
  strand(g, oil, cable, 0.006, n)
  stencil(b, '3', [0.028, 0.313, -0.087], front, 0.032, bone)
}
