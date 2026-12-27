import { X, Y, Z, add, mul, type V, type Axes } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { web } from '../../market/craft.ts'
import { front, sides, strand, tau, vertical } from '../form.ts'
import {
  bone,
  bronze,
  copper,
  gun,
  ink,
  iron,
  oil,
  oxide,
  screw,
  stencil,
  tin,
} from '../household/hardware.ts'
import { vernier } from '../kiosk/fixtures.ts'
import { scuff, weep } from '../wear.ts'
import { block, blue, flap, ironstone, pilot, rub, spruce, wick, zinc, type Bench } from './trim.ts'

export const ring: V = [0, 0.216, 0]

/** Resistive element in a dished spun-steel reflector. A removable hot
 * shoe with a full centre bears the weight and keeps the coils unloaded. */
export function radiant(b: Bench) {
  const { g, fine, n, tube } = b,
    c: V = [0, 0, 0],
    k = fine ? 48 : 18
  g.loft(
    oil,
    [
      [0, 0.198, 0.171, 0.017],
      [0.024, 0.201, 0.183, 0.022],
      [0.031, 0.192, 0.168, 0.024],
    ],
    c,
    vertical,
  )
  g.loft(
    spruce,
    [
      [0.017, 0.212, 0.187, 0.042],
      [0.03, 0.231, 0.201, 0.053],
      [0.124, 0.247, 0.218, 0.061],
      [0.138, 0.242, 0.215, 0.056],
    ],
    c,
    vertical,
  )
  g.loft(
    ink,
    [
      [0.126, 0.245, 0.218, 0.06],
      [0.141, 0.25, 0.222, 0.061],
      [0.15, 0.238, 0.21, 0.064],
    ],
    c,
    vertical,
  )
  g.turn(
    zinc,
    c,
    [
      [0.14, 0.207],
      [0.159, 0.213],
      [0.167, 0.209],
      [0.169, 0.197],
      [0.163, 0.19],
      [0.155, 0.171],
      [0.149, 0.151],
      [0.149, 0],
    ],
    k,
    vertical,
  )
  g.band(oil, c, 0.143, 0.157, 0.164, 0, 0.003, k, vertical)
  const count = fine ? 219 : 79
  const coil = Array.from({ length: count }, (_, i): V => {
    const t = i / (count - 1),
      q = t * 6 * tau + 0.12,
      r = 0.034 + 0.141 * t
    return [Math.cos(q) * r, 0.171, Math.sin(q) * r]
  })
  strand(g, metal.amber(0xa34e2e), coil, 0.009, fine ? 9 : 6)
  for (const i of [0, count - 1]) {
    const p = coil[i]
    g.band(iron, p, -0.037, 0.005, 0.011, 0, 0.001, n, vertical)
  }
  g.band(iron, c, 0.136, 0.211, 0.026, 0, 0.002, n, vertical)
  for (let j = 0; j < 5; j++) {
    const a = (tau * (j + 0.5)) / 5
    const at = (r: number, y: number): V => [r * Math.cos(a), y, r * Math.sin(a)]
    g.beam(ink, at(0.011, 0.194), at(0.195, 0.177), 0.016, 0.018, 0.003)
    g.beam(ink, at(0.179, 0.155), at(0.186, 0.191), 0.024, 0.025, 0.003)
    if (fine) screw(b, at(0.187, 0.193), Y, 0.006)
  }
  g.turn(
    gun,
    c,
    [
      [0.197, 0],
      [0.197, 0.089],
      [0.19, 0.118],
      [0.195, 0.137],
      [0.209, 0.137],
      [0.216, 0.131],
      [0.216, 0],
    ],
    k,
    vertical,
  )
  for (const s of sides) {
    const x = 0.238 * s
    tube(
      iron,
      [
        [x * 0.844, 0.087, -0.117],
        [x * 1.121, 0.087, -0.117],
        [x * 1.121, 0.087, 0.111],
        [x * 0.844, 0.087, 0.111],
      ],
      0.009,
      0.024,
    )
    g.pipe(oil, [x * 1.121, 0.087, -0.067], [x * 1.121, 0.087, 0.061], 0.012, n)
    g.box(gun, [s * 0.189, 0.189, 0], [0.042, 0.089, 0.042], 0.008)
    g.box(ink, [s * 0.189, 0.226, 0], [0.045, 0.028, 0.052], 0.005)
    screw(b, [s * 0.189, 0.24, 0], Y, 0.009)
  }
  flap(b, gun, [0.008, 0.082, 0.195], 0.297, 0.091, 0.028, 0.014)
  vernier(b, [0.079, 0.081, 0.223], 0.04, -0.77)
  g.band(ink, [-0.107, 0.084, 0.219], 0, 0.009, 0.017, 0, 0.003, n, front)
  g.band(wick, [-0.107, 0.084, 0.219], 0.006, 0.014, 0.011, 0, 0.003, n, front)
  stencil(b, '1800', [-0.041, 0.088, 0.223], front, 0.021, bone)
  rub(b, [-0.031, 0.052, 0.223], 0.153, 40)
  if (fine)
    for (let j = 0; j < 7; j++) {
      const a = j * 0.76 + 1.1
      const r = 0.119 + 0.00111 * j
      const p: V = [r * Math.sin(a), 0.216, r * Math.cos(a)]
      scuff(g, p, add(p, [Math.cos(a) * 0.026, 0, -Math.sin(a) * 0.026]), Y, 0.002, 387 + j)
    }
}

/** Sealed induction puck. The brackets and the removable thermal fuse
 * are accessible without lifting the ceramic top from its gasket. */
export function induction(b: Bench) {
  const { g, fine, n } = b,
    p: V = [0, 0, 0],
    k = fine ? 44 : 16
  g.band(oil, p, 0, 0.043, 0.141, 0, 0.009, k, vertical)
  g.turn(
    blue,
    p,
    [
      [0.028, 0],
      [0.028, 0.152],
      [0.051, 0.187],
      [0.061, 0.184],
      [0.077, 0.137],
      [0.136, 0.141],
      [0.149, 0.19],
      [0.165, 0.193],
      [0.165, 0],
    ],
    k,
    vertical,
  )
  for (let i = 0; i < 4; i++) {
    const y = 0.074 + i * 0.017
    g.band(zinc, p, y, y + 0.006, 0.176, 0.131, 0.001, k, vertical)
  }
  g.band(ink, p, 0.152, 0.199, 0.186, 0, 0.005, k, vertical)
  g.turn(
    metal.ceramic(0x4a5053),
    p,
    [
      [0.183, 0],
      [0.183, 0.168],
      [0.197, 0.175],
      [0.205, 0.175],
      [0.213, 0.163],
      [0.216, 0.143],
      [0.216, 0],
    ],
    k * 2,
    vertical,
  )
  g.band(tin, p, 0.195, 0.21, 0.18, 0.17, 0.002, k, vertical)
  for (const s of sides) {
    const x = s * 0.179
    web(b, blue, x, 0.073, 0.018, [
      [0.073, 0.131],
      [0.047, 0.084],
      [0.032, -0.073],
      [0.168, -0.136],
      [0.246, -0.116],
      [0.251, -0.064],
    ])
    web(b, zinc, x, 0.034, 0.012, [
      [0.129, 0.147],
      [0.061, 0.122],
      [0.021, 0.033],
      [0.024, -0.087],
      [0.127, -0.162],
    ])
    const c: V = [x, 0.166, -0.095]
    g.band(gun, c, -0.049, 0.049, 0.046, 0, 0.005, n, [X, Y, Z])
    g.band(tin, c, -0.061, 0.061, 0.022, 0, 0.004, n, [X, Y, Z])
    screw(b, add(c, [0.061 * s, 0, 0]), mul(X, s), 0.012)
    g.loft(
      ink,
      [
        [0.13, 0.038, 0.046, 0.013],
        [0.191, 0.041, 0.049, 0.013],
        [0.211, 0.037, 0.044, 0.009],
      ],
      [x, 0, 0.08],
      vertical,
    )
    g.box(iron, [x, 0.201, 0.078], [0.048, 0.026, 0.074], 0.007)
    for (let j = 0; j < 3; j++) g.box(oil, [x, 0.216, 0.053 + 0.024 * j], [0.039, 0.011, 0.009], 0.002)
  }
  const panel: V = [0, 0.106, 0.165]
  block(b, blue, 0, 0.107, 0.118, 0.213, 0.211, 0.147, 0.047)
  flap(b, gun, add(panel, [0, 0.001, 0.041]), 0.18, 0.114, 0.021, 0.024)
  flap(b, ink, add(panel, [0, 0.017, 0.06]), 0.137, 0.048, 0.011, 0.011)
  g.box(metal.glass(0x213a44), add(panel, [0, 0.017, 0.071]), [0.123, 0.039, 0.004], 0.001)
  stencil(b, '86 C', add(panel, [0, 0.016, 0.073]), front, 0.024, pilot)
  for (let i = -2; i <= 2; i++)
    g.box(i === -2 ? oxide : tin, add(panel, [i * 0.028, -0.027, 0.062]), [0.023, 0.018, 0.015], 0.003)
  const port: V = [0, 0.078, -0.167]
  g.band(ink, port, -0.063, 0.048, 0.059, 0, 0.013, n, front)
  g.band(zinc, port, -0.069, -0.031, 0.047, 0.022, 0.002, n, front)
  if (fine)
    for (const s of sides)
      g.pipe(copper, add(port, [s * 0.012, 0, -0.071]), add(port, [s * 0.012, 0, -0.056]), 0.005, n)
}

/** Low-draft burner. Three refractory wings carry the pan rim. An
 * inboard spreader shields the pot from direct flame and catches spills. */
export function draft(b: Bench) {
  const { g, fine, n } = b,
    p: V = [0, 0, 0]
  const lining = metal.grit(0x593b2b)
  g.turn(
    ironstone,
    p,
    [
      [0, 0],
      [0, 0.106],
      [0.012, 0.126],
      [0.039, 0.129],
      [0.059, 0.157],
      [0.119, 0.168],
      [0.141, 0.172],
      [0.159, 0.158],
      [0.161, 0.133],
      [0.119, 0.103],
      [0.105, 0],
    ],
    n + 2,
    vertical,
    0,
    tau,
    true,
  )
  g.band(ink, p, 0.044, 0.063, 0.15, 0.119, 0.002, n + 2, vertical)
  g.band(gun, p, 0.101, 0.123, 0.17, 0.154, 0.002, n + 2, vertical)
  g.band(lining, p, 0.099, 0.123, 0.109, 0, 0.004, n, vertical)
  g.band(oxide, p, 0.118, 0.138, 0.093, 0.051, 0.003, n, vertical)
  g.band(ink, p, 0.109, 0.18, 0.041, 0, 0.003, n, vertical)
  g.turn(
    iron,
    p,
    [
      [0.167, 0.034],
      [0.168, 0.063],
      [0.173, 0.087],
      [0.198, 0.1],
      [0.203, 0.124],
      [0.216, 0.121],
      [0.216, 0],
    ],
    n + 4,
    vertical,
  )
  for (let j = 0; j < 3; j++) {
    const a = (tau * j) / 3 + Math.PI
    const x: V = [Math.cos(a), 0, -Math.sin(a)],
      z: V = [Math.sin(a), 0, Math.cos(a)]
    const at = (r: number, y: number) => add(mul(z, r), [0, y, 0])
    const frame: Axes = [Y, x, mul(z, -1)]
    g.loft(
      gun,
      [
        [0.022, 0.047, 0.035, 0.019, 0, -0.181],
        [0.046, 0.051, 0.051, 0.015, 0, -0.157],
        [0.111, 0.038, 0.043, 0.012, 0, -0.17],
        [0.196, 0.033, 0.043, 0.009, 0, -0.164],
        [0.216, 0.03, 0.039, 0.006, 0, -0.164],
      ],
      p,
      frame,
    )
    g.box(lining, at(0.177, 0.196), [0.079, 0.026, 0.062], 0.005, [x, Y, z])
    g.band(ink, at(0.175, 0.201), -0.019, 0.064, 0.029, 0, 0.003, n, vertical)
    g.band(ironstone, at(0.175, 0.234), -0.021, 0.027, 0.034, 0.027, 0.002, n, vertical)
    screw(b, at(0.175, 0.265), Y, 0.014)
    screw(b, at(0.211, 0.132), z, 0.016)
    if (fine)
      for (const s of sides)
        g.beam(
          zinc,
          add(at(0.215, 0.096), mul(x, 0.024 * s)),
          add(at(0.203, 0.181), mul(x, 0.021 * s)),
          0.009,
          0.008,
          0.002,
        )
  }
  const q: V = [0, 0.081, 0.159]
  g.box(gun, q, [0.153, 0.068, 0.071], 0.008)
  g.box(oil, add(q, [0, 0, 0.036]), [0.126, 0.047, 0.014], 0.003)
  for (let i = -3; i <= 3; i++)
    g.box(bronze, add(q, [0.018 * i, 0, 0.044]), [0.008, 0.039, 0.015], 0.002)
  g.box(oxide, add(q, [0.019, 0.006, 0.055]), [0.084, 0.046, 0.017], 0.003)
  g.pipe(iron, add(q, [0.037, 0.002, 0.06]), add(q, [0.037, 0.002, 0.081]), 0.009, n)
  g.band(ink, add(q, [0.037, 0.002, 0.079]), -0.009, 0.004, 0.017, 0, 0.001, n, front)
  if (fine) weep(g, add(q, [-0.008, 0.019, 0.0635]), [0.006, -0.028, 0], Z, 0.008, 436)
}
