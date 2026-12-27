import { X, Z, add, roll, mul, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { front, lateral, shade, sides, tau, vertical } from '../form.ts'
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
import { blue, flap, paper, pilot, pine, rub, spruce, ticket, wick, zinc, type Bench } from './trim.ts'

/** An unmotorised adder. Plungers enter an inclined bed and the carriage
 * crank clears the projecting latch. The torn strip is still in the platen. */
export function crank(b: Bench) {
  const { g, n, fine, tube } = b
  g.loft(
    ink,
    [
      [0, 0.167, 0.187, 0.023],
      [0.025, 0.179, 0.194, 0.026],
      [0.039, 0.171, 0.186, 0.024],
    ],
    [-0.021, 0, 0.012],
    vertical,
  )
  g.loft(
    spruce,
    [
      [-0.171, 0.104, 0.117, 0.022],
      [-0.146, 0.114, 0.127, 0.031],
      [-0.047, 0.111, 0.129, 0.021],
      [0.142, 0.103, 0.113, 0.027],
      [0.162, 0.086, 0.101, 0.022],
    ],
    [-0.032, 0.133, -0.069],
  )
  g.loft(
    gun,
    [
      [-0.129, 0.054, 0.113, 0.013],
      [0.129, 0.057, 0.113, 0.019],
    ],
    [-0.041, 0.072, 0.084],
  )
  const keyboard: V = [-0.049, 0.134, 0.108]
  const ax = roll(0.225)
  g.box(ink, keyboard, [0.303, 0.071, 0.215], 0.012, ax)
  for (let j = -1; j <= 2; j++)
    for (let i = -2; i <= 2; i++) {
      const p = add(keyboard, [i * 0.052, 0.028 - 0.009 * j, j * 0.04 + 0.002])
      g.band(gun, p, 0.001, 0.027, 0.012, 0, 0.002, n, vertical)
      g.band(i === 2 ? oxide : j === 2 ? spruce : paper, p, 0.021, 0.035, 0.019, 0, 0.003, n, vertical)
      if (fine) {
        g.band(zinc, p, 0.029, 0.038, 0.0196, 0.015, 0.001, n, vertical)
        stencil(
          b,
          '7890C456AT123BS00XRM'[(j + 1) * 5 + i + 2],
          add(p, [0, 0.035, 0]),
          vertical,
          0.016,
          i === 2 ? bone : ink,
        )
      }
    }
  const c: V = [-0.043, 0.239, -0.058]
  flap(b, ink, add(c, [0, -0.021, 0.083]), 0.274, 0.084, 0.036, 0.017)
  flap(b, zinc, add(c, [0, -0.023, 0.112]), 0.261, 0.061, 0.013, 0.012)
  for (let i = -3; i <= 3; i++) {
    const p = add(c, [i * 0.032, -0.022, 0.125])
    g.box(ink, p, [0.031, 0.046, 0.011], 0.003)
    stencil(b, String((i * i * 3 + 19) % 10), add(p, [0, 0, 0.0055]), front, 0.027, bone)
  }
  g.band(oil, c, -0.159, 0.159, 0.047, 0, 0.005, n + 4, lateral)
  g.band(tin, c, -0.18, 0.18, 0.019, 0, 0.002, n, lateral)
  for (const s of sides) {
    g.box(gun, add(c, [s * 0.143, 0.016, -0.017]), [0.047, 0.111, 0.153], 0.009)
    screw(b, add(c, [s * 0.143, 0.036, 0.0595]), Z, 0.008)
  }
  const rollAt: V = [-0.039, 0.295, -0.143]
  g.band(paper, rollAt, -0.104, 0.103, 0.067, 0.023, 0.003, n + 8, lateral)
  g.band(ink, rollAt, -0.151, 0.147, 0.021, 0, 0.004, n, lateral)
  for (const s of sides)
    g.band(bronze, rollAt, s * 0.114 - 0.017, s * 0.114 + 0.017, 0.04, 0.015, 0.003, n, lateral)
  web(b, paper, -0.041, 0.197, 0.004, [
    [0.352, -0.17],
    [0.361, -0.104],
    [0.278, -0.019],
    [0.272, 0.033],
  ])
  g.box(gun, [-0.042, 0.268, 0.018], [0.221, 0.027, 0.042], 0.003)
  ticket(b, [-0.029, 0.276, 0.039], 0.132, 0.021, 143)
  if (fine)
    for (let j = 0; j < 5; j++) {
      const t = 0.146 + j * 0.112
      g.beam(
        ink,
        [-0.104, 0.361 - 0.083 * t, -0.104 + 0.085 * t],
        [-0.043 + 0.021 * (j % 3), 0.361 - 0.083 * t, -0.104 + 0.085 * t],
        0.006,
        0.006,
      )
    }
  g.band(iron, [0.14, 0.147, -0.014], -0.024, 0.046, 0.046, 0, 0.006, n, lateral)
  g.beam(gun, [0.181, 0.148, -0.014], [0.187, 0.246, 0.117], 0.032, 0.031, 0.007)
  g.pipe(tin, [0.18, 0.246, 0.117], [0.221, 0.246, 0.117], 0.012, n)
  g.band(hide, [0.209, 0.246, 0.117], -0.016, 0.022, 0.023, 0.01, 0.003, n, lateral)
  tube(
    gun,
    [
      [-0.171, 0.07, 0.167],
      [-0.189, 0.081, 0.209],
      [0.071, 0.081, 0.209],
      [0.069, 0.073, 0.169],
    ],
    0.009,
    0.017,
  )
  if (fine) rub(b, add(c, [0.032, 0.001, 0.125]), 0.058, 84, 0.0018)
}

/** Sealed billing pad with a shallow high-contrast hood. Split key banks
 * leave the centre clear for the roll and tear bar. */
export function reader(b: Bench) {
  const { g, n, fine } = b
  g.loft(
    ink,
    [
      [0, 0.151, 0.129, 0.027],
      [0.017, 0.216, 0.16, 0.049],
      [0.039, 0.209, 0.153, 0.029],
    ],
    [0, 0, 0.032],
    vertical,
  )
  g.loft(
    blue,
    [
      [0.036, 0.212, 0.161, 0.039],
      [0.079, 0.226, 0.166, 0.046],
      [0.105, 0.219, 0.159, 0.04],
    ],
    [0, 0, 0.027],
    vertical,
  )
  g.loft(
    gun,
    [
      [-0.196, 0.098, 0.046, 0.029],
      [-0.138, 0.114, 0.073, 0.051],
      [0.132, 0.115, 0.079, 0.052],
      [0.2, 0.082, 0.059, 0.028],
    ],
    [0, 0.135, -0.119],
  )
  const c: V = [0.013, 0.167, -0.051]
  flap(b, ink, c, 0.299, 0.136, 0.043, 0.022)
  flap(b, metal.glass(0x213840), add(c, [0, 0.006, 0.041]), 0.274, 0.112, 0.019, 0.018)
  stencil(b, '174 60', add(c, [0, 0.015, 0.06]), front, 0.041, pilot)
  g.box(blue, [0.01, 0.263, -0.109], [0.391, 0.039, 0.206], 0.014)
  g.box(ink, [0.009, 0.256, -0.002], [0.361, 0.024, 0.024], 0.005)
  for (const s of sides) {
    const x = 0.133 * s
    g.box(gun, [x, 0.11, 0.084], [0.149, 0.034, 0.173], 0.009)
    for (let j = -1; j <= 1; j++)
      for (let k = 0; k < 3; k++) {
        const p: V = [x + 0.043 * j, 0.137, 0.04 + k * 0.046]
        g.box(j === 1 && k === 2 ? oxide : ink, p, [0.037, 0.022, 0.037], 0.005)
        g.box(j === -1 ? zinc : blue, add(p, [0, 0.011, 0]), [0.031, 0.011, 0.029], 0.003)
        if (fine)
          stencil(
            b,
            s < 0 ? String((j + 2 + k * 3) % 10) : 'CSATNX0PR'[j + 1 + k * 3],
            add(p, [0, 0.0165, 0]),
            vertical,
            0.017,
            bone,
          )
      }
    const edge: V = [0.185 * s, 0.155, -0.112]
    g.band(blue, edge, -0.026, 0.032, 0.063, 0, 0.005, n, lateral)
    screw(b, add(edge, [s < 0 ? -0.026 : 0.032, 0, 0]), mul(X, s), 0.016)
  }
  for (let i = -6; i <= 6; i++) g.box(zinc, [i * 0.023, 0.282, -0.129], [0.011, 0.012, 0.117], 0.002)
  for (const s of sides) {
    g.box(ink, [s * 0.185, 0.178, -0.069], [0.042, 0.109, 0.187], 0.009)
    screw(b, [s * 0.185, 0.217, 0.0245], Z, 0.008)
  }
  g.box(gun, [0, 0.102, 0.112], [0.109, 0.087, 0.153], 0.01)
  g.box(ink, [0, 0.143, 0.126], [0.084, 0.031, 0.091], 0.007)
  g.box(iron, [0, 0.159, 0.126], [0.079, 0.011, 0.016], 0.002)
  web(b, paper, 0.001, 0.065, 0.003, [
    [0.157, 0.121],
    [0.183, 0.127],
    [0.209, 0.148],
    [0.218, 0.182],
    [0.204, 0.216],
  ])
  for (let i = 0; i < 7; i++)
    g.box(i === 2 ? wick : tin, [0.011 + i * 0.021, 0.073, 0.189], [0.014, 0.021, 0.033], 0.003)
}

/** Seven captive counting discs with a small return pawl. The coupon
 * remains trapped under a spring fork instead of being laid on the desk. */
export function wheels(b: Bench) {
  const { g, n, fine, tube } = b
  const c: V = [-0.019, 0.144, -0.058]
  g.loft(
    pine,
    [
      [0, 0.192, 0.131, 0.021],
      [0.034, 0.206, 0.159, 0.031],
      [0.059, 0.182, 0.138, 0.026],
    ],
    [0, 0, 0.032],
    vertical,
  )
  for (const s of sides) {
    const x = s * 0.164 - 0.018
    g.loft(
      gun,
      [
        [0.042, 0.022, 0.115, 0.014],
        [0.089, 0.018, 0.112, 0.013],
        [0.209, 0.014, 0.065, 0.011, 0, 0.029],
      ],
      [x, 0, -0.018],
      vertical,
    )
    g.band(bronze, add(c, [x + 0.018, 0, 0]), -0.026, 0.028, 0.046, 0.011, 0.003, n, lateral)
  }
  g.band(iron, c, -0.2, 0.226, 0.021, 0, 0.004, n, lateral)
  // The digits themselves ride the facets and face out on the tangent.
  for (let j = -3; j <= 3; j++) {
    const p = add(c, [j * 0.039, 0, 0])
    const r = 0.098
    const material = shade(j === 1 ? oxide : ink, 0.872 + 0.034 * j)
    g.band(material, p, -0.017, 0.017, r, 0.018, 0.002, 10, lateral)
    g.band(bronze, p, -0.021, -0.015, 0.1, 0.082, 0.001, 10, lateral)
    for (let k = 0; k < 10; k++) {
      const a = ((k + 0.5) * tau) / 10
      const face: V = [0, Math.cos(a), Math.sin(a)]
      const up: V = [0, Math.sin(a), -Math.cos(a)]
      const q = add(p, mul(face, r * Math.cos(Math.PI / 10)))
      if (fine) stencil(b, String((k + j * j + 3) % 10), q, [face, X, up], 0.023, j === 1 ? paper : tin)
      else if (k % 2 === 0) g.box(tin, q, [0.014, 0.005, 0.022], 0, [X, face, [0, -up[1], -up[2]]])
    }
  }
  g.box(ink, [0, 0.088, 0.129], [0.333, 0.061, 0.097], 0.007)
  g.box(bronze, [0.068, 0.129, 0.143], [0.196, 0.032, 0.068], 0.005)
  ticket(b, [0.08, 0.131, 0.177], 0.119, 0.092, 222)
  tube(
    gun,
    [
      [-0.187, 0.147, -0.071],
      [-0.186, 0.193, 0.094],
      [0.177, 0.193, 0.094],
      [0.172, 0.132, -0.037],
    ],
    0.009,
    0.016,
  )
  for (const s of sides) {
    const x = s * 0.165 - 0.019
    g.box(gun, [x, 0.119, 0.069], [0.042, 0.11, 0.062], 0.005)
    screw(b, [x, 0.13, 0.1], Z, 0.01)
  }
  const pivot: V = [0.185, 0.147, -0.06]
  g.band(ink, pivot, -0.01, 0.024, 0.043, 0, 0.003, n, lateral)
  g.beam(iron, [0.192, 0.142, -0.058], [0.195, 0.284, -0.098], 0.031, 0.024, 0.005)
  g.band(hide, [0.199, 0.279, -0.097], -0.022, 0.029, 0.028, 0, 0.003, n, lateral)
  g.box(gun, [-0.114, 0.121, 0.127], [0.049, 0.071, 0.073], 0.006)
  g.pipe(copper, [-0.114, 0.153, 0.123], [-0.118, 0.222, 0.164], 0.008, n)
  g.band(hide, [-0.119, 0.201, 0.154], -0.008, 0.031, 0.017, 0, 0.002, n, vertical)
}
