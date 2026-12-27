import { metal } from '../../../port/metalwork'
import { Y, Z, add, sub, mul, cross, unit, along, type V, type Axes } from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { front, vertical, lateral, sides, tau, bezier, strand } from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  oil,
  bronze,
  gun,
  ink,
  iron,
  bone,
  tin,
  screw,
  amber,
  legend,
  hash,
  hide,
  copper,
  rust,
  oxide,
  stencil,
} from './hardware.ts'
import { padlock, station, coil } from './isolation.ts'

const crude = metal.carbon(0x39342e)
const field = metal.enamel(0x645344)
const umber = metal.grit(0x753f29)
const sand = metal.ceramic(0x9d7857)
const cable = metal.cord(0x342e29)
const yellow = metal.amber(0xb98743)
const spool: V = [0.062, 0.283, -0.091]
const jaw: V = [-0.196, 0.312, 0.035]

function carrier(b: Bench) {
  const { g, fine, n } = b
  // A shallow accumulator tray, cut down to accept the slim flywheel.
  g.loft(
    crude,
    [
      [0, 0.271, 0.181, 0.024],
      [0.009, 0.301, 0.192, 0.03],
      [0.016, 0.326, 0.202, 0.031],
      [0.027, 0.324, 0.21, 0.029],
      [0.031, 0.318, 0.206, 0.028],
    ],
    [0, 0, 0.011],
    vertical,
  )
  g.box(field, [-0.051, 0.051, -0.022], [0.47, 0.061, 0.315], 0.009)
  g.box(ink, [0.233, 0.036, -0.023], [0.108, 0.033, 0.302], 0.008)
  for (const s of sides) {
    const x = s * 0.3
    g.box(ink, [x, 0.061, -0.023], [0.036, 0.081, 0.319], 0.006)
    g.box(gun, [x, 0.071, -0.028], [0.042, 0.053, 0.338], 0.006)
    g.box(field, [x, 0.083, -0.028], [0.046, 0.04, 0.317], 0.005)
    const p: V = [x, 0.061, -0.112],
      q: V = [s * 0.278, 0.474, -0.098]
    g.beam(crude, p, q, 0.038, 0.046, 0.006)
    const v: V = [x, 0.066, 0.078]
    g.beam(gun, v, add(q, [0, -0.058, 0]), 0.028, 0.027, 0.004)
    g.box(ink, q, [0.066, 0.061, 0.057], 0.006)
    for (const h of [0.072, 0.452]) {
      const y = (h - 0.061) / 0.413
      const d = add(p, mul(sub(q, p), y))
      g.band(bronze, d, -0.029, 0.044, 0.016, 0, 0.002, n, front)
      g.band(gun, d, 0.042, 0.05, 0.013, 0, 0.002, 6, front)
      screw(b, add(d, [0, 0, 0.05]), Z, 0.0061)
    }
    for (const z of [-0.142, 0.071]) screw(b, [s * 0.323, 0.082, z], [s, 0, 0], 0.007)
    if (fine) {
      weep(g, [x, 0.095, 0.141], [0.002, -0.039, 0], Z, 0.004, 57)
      scuff(g, [x, 0.089, 0.141], [x + 0.014, 0.066, 0.141], Z, 0.0022, 81)
    }
  }
  g.box(crude, [0, 0.474, -0.099], [0.62, 0.043, 0.053], 0.005)
  // Welded carry yoke, wound later with a strip of repair hide.
  b.tube(
    gun,
    [
      [-0.147, 0.482, -0.099],
      [-0.147, 0.554, -0.099],
      [0.147, 0.554, -0.099],
      [0.147, 0.482, -0.099],
    ],
    0.013,
    0.047,
  )
  g.band(hide, [0, 0.554, -0.099], -0.095, 0.095, 0.019, 0, 0.003, n, lateral)
  for (const s of sides) {
    const x = 0.093 * s
    g.band(tin, [x, 0.554, -0.099], -0.006, 0.006, 0.021, 0, 0.002, n, lateral)
    g.box(iron, [0.147 * s, 0.486, -0.099], [0.041, 0.043, 0.039], 0.004)
    screw(b, [0.147 * s, 0.484, -0.0795], Z, 0.0059)
  }
  if (fine) {
    const cord = Array.from({ length: 136 }, (_, k): V => {
      const d = k / 135,
        a = d * tau * 13
      return [-0.087 + d * 0.174, 0.554 + 0.019 * Math.sin(a), -0.099 + 0.019 * Math.cos(a)]
    })
    strand(g, cable, cord, 0.001, 6)
    weld(g, [-0.117, 0.4955, -0.091], [-0.073, 0.4955, -0.091], Y, 0.002, 7)
    weld(g, [0.072, 0.4955, -0.091], [0.116, 0.4955, -0.091], Y, 0.002, 8)
  }
  station(b)
}

function drum(b: Bench) {
  const { g, n, fine } = b
  const c = spool
  const steps = fine ? 56 : 20
  // Driven from the face; strain relief and brake sit on the inside.
  g.box(ink, [0.089, 0.293, -0.208], [0.119, 0.36, 0.044], 0.008)
  g.box(field, [0.061, 0.25, -0.219], [0.072, 0.394, 0.032], 0.006)
  g.box(gun, [0.063, 0.292, -0.24], [0.299, 0.064, 0.023], 0.005)
  g.band(gun, c, -0.151, 0.21, 0.033, 0, 0.004, n, front)
  g.band(crude, c, -0.113, -0.088, 0.074, 0, 0.004, n, front)
  g.band(field, c, -0.09, 0.132, 0.086, 0, 0.005, n, front)
  const wheel = (z: number) => {
    const m = z > 0 ? sand : gun
    const base = add(c, [0, 0, z])
    g.turn(
      m,
      base,
      [
        [-0.012, 0.129],
        [-0.012, 0.161],
        [-0.009, 0.166],
        [0.004, 0.166],
        [0.01, 0.16],
        [0.01, 0.128],
        [0.007, 0.126],
        [-0.009, 0.126],
        [-0.012, 0.129],
      ],
      steps,
      front,
    )
    g.turn(
      ink,
      base,
      [
        [-0.005, 0.1653],
        [-0.005, 0.168],
        [0.002, 0.168],
        [0.002, 0.1653],
      ],
      steps,
      front,
    )
    g.band(gun, base, -0.019, 0.021, 0.071, 0.031, 0.004, n * 2, front)
    for (let k = 0; k < 6; k++) {
      const a = (tau * k) / 6 + 0.17
      const r: V = [Math.sin(a), Math.cos(a), 0]
      const edge = unit(cross(r, Z))
      const ax: Axes = [r, Z, edge]
      g.loft(
        m,
        [
          [0.054, 0.011, 0.023, 0.003],
          [0.076, 0.012, 0.021, 0.003],
          [0.119, 0.007, 0.016, 0.002],
          [0.137, 0.007, 0.021, 0.002],
        ],
        base,
        ax,
      )
      const p = add(base, mul(r, 0.146))
      screw(b, add(p, [0, 0, 0.01]), Z, 0.0068, gun)
      if (fine) {
        const q = add(base, mul(r, 0.104))
        g.box(z > 0 ? umber : crude, add(q, [0, 0, 0.008]), [0.033, 0.003, 0.013], 0.001, ax)
        const start = add(p, mul(edge, -0.023))
        scuff(
          g,
          add(start, [0, 0, 0.01]),
          add(p, add(mul(edge, -0.011), [0, 0, 0.01])),
          Z,
          0.0026,
          31 + k,
          gun,
        )
      }
    }
  }
  wheel(-0.068)
  wheel(0.13)
  // The cable is an actual paid-in helix, with two ferruled ends and
  // a length free between a snubber and the barrel cam.
  coil(b, add(c, [0, 0, -0.051]), front, 0.093, 13, cable, 0.0063)
  const cam = add(c, [0, 0, 0.162])
  g.band(crude, cam, -0.013, 0.019, 0.055, 0, 0.003, n, front)
  g.band(iron, cam, 0.011, 0.026, 0.042, 0, 0.002, n, front)
  g.band(gun, cam, 0.023, 0.037, 0.028, 0, 0.003, 8, front)
  g.band(oil, cam, 0.034, 0.041, 0.014, 0, 0.002, n, front)
  const end = add(cam, [0.048, -0.077, 0.03])
  g.beam(oxide, add(cam, [0.011, -0.011, 0.029]), end, 0.031, 0.016, 0.003)
  g.band(iron, end, -0.016, 0.062, 0.015, 0, 0.002, n, front)
  g.band(hide, end, 0.004, 0.053, 0.021, 0, 0.004, n, front)
  if (fine) {
    for (let j = 0; j < 6; j++)
      g.band(oil, end, 0.008 + j * 0.007, 0.011 + j * 0.007, 0.022, 0.019, 0.0006, n, front)
    for (let j = 0; j < 5; j++) {
      const t = (j * tau) / 5
      screw(b, add(cam, [0.036 * Math.sin(t), 0.036 * Math.cos(t), 0.026]), Z, 0.0037)
    }
  }
}

export function reel(b: Bench) {
  carrier(b)
  drum(b)
  clamp(b)
  lockbox(b)
  brake(b)
  tags(b)
}

function clamp(b: Bench) {
  const { g, fine, n, tube } = b
  const c = jaw
  g.box(crude, add(c, [0, -0.062, -0.134]), [0.082, 0.317, 0.084], 0.009)
  g.loft(
    field,
    [
      [0.074, 0.062, 0.065, 0.013],
      [0.112, 0.068, 0.075, 0.015],
      [0.214, 0.051, 0.053, 0.012],
      [0.258, 0.043, 0.052, 0.009],
      [0.305, 0.04, 0.046, 0.006],
    ],
    [-0.196, 0, -0.034],
    vertical,
  )
  g.band(iron, c, -0.083, 0.046, 0.032, 0, 0.004, n, front)
  g.band(crude, c, 0.035, 0.061, 0.03, 0, 0.002, n, front)
  const hub = add(c, [0, 0.047, 0.025])
  const size = fine ? 21 : 8
  for (const s of sides) {
    const start = s > 0 ? -1.446 : 1.65
    const end = start + 2.973
    const p = add(hub, [0, 0, 0.011 * s])
    // Two hot-stamped jaws clamp over the switch. Tooth liners return
    // around the steel where it meets the two insulation pads.
    g.turn(
      s > 0 ? bronze : gun,
      p,
      [
        [-0.018, 0.041],
        [-0.018, 0.084],
        [0.018, 0.084],
        [0.018, 0.041],
      ],
      size,
      front,
      start,
      end,
    )
    g.turn(
      s > 0 ? oxide : ink,
      p,
      [
        [0.014, 0.063],
        [0.014, 0.078],
        [0.021, 0.078],
        [0.021, 0.063],
      ],
      size,
      front,
      start + 0.16,
      end - 0.1,
    )
    g.turn(
      oil,
      p,
      [
        [-0.021, 0.037],
        [-0.021, 0.046],
        [0.02, 0.046],
        [0.02, 0.037],
      ],
      size,
      front,
      start + 0.06,
      end - 0.087,
    )
    for (const k of [0, 1]) {
      const a = start + 0.306 + k * 2.358
      const q = add(p, [0.071 * Math.cos(a), 0.071 * Math.sin(a), 0.021])
      screw(b, q, Z, 0.0058)
    }
    const arm = add(c, [0.033 * s, -0.124, 0.059 + s * 0.012])
    g.beam(iron, add(c, [0.019 * s, -0.012, 0.021 * s]), arm, 0.019, 0.017, 0.002)
    const tip = add(arm, [0.003 * s, -0.045, 0.037])
    g.beam(cable, add(arm, [-0.005 * s, 0.038, -0.029]), tip, 0.026, 0.025, 0.005)
    if (fine) {
      const d = unit(sub(tip, arm))
      for (let j = 0; j < 5; j++) {
        const v = add(arm, mul(d, 0.011 * j))
        g.band(hide, v, -0.003, 0.003, 0.015, 0.008, 0.001, 9, along(v, tip))
      }
    }
  }
  g.band(bronze, c, 0.055, 0.07, 0.02, 0, 0.002, n, front)
  g.band(gun, c, 0.065, 0.074, 0.014, 0, 0.002, 6, front)
  g.band(ink, c, 0.073, 0.076, 0.006, 0, 0.0007, n, front)
  // Pay out from the rear ferrule, over the guide rollers.
  const u = add(spool, [0.093, 0, -0.051])
  tube(
    cable,
    [
      u,
      add(u, [0, -0.066, 0]),
      [0.219, 0.124, -0.116],
      [0.219, 0.124, 0.091],
      [0.124, 0.124, 0.091],
      [-0.16, 0.124, 0.091],
      [-0.16, 0.183, 0.091],
    ],
    0.0061,
    0.023,
  )
  for (const x of [0.021, 0.151]) {
    g.box(ink, [x, 0.098, 0.096], [0.026, 0.046, 0.031], 0.004)
    g.band(iron, [x, 0.124, 0.091], -0.015, 0.015, 0.014, 0.005, 0.002, n, lateral)
    g.box(oxide, [x, 0.126, 0.105], [0.028, 0.015, 0.01], 0.002)
    screw(b, [x, 0.126, 0.11], Z, 0.004)
  }
  g.band(gun, [-0.16, 0.164, 0.091], -0.025, 0.021, 0.011, 0.005, 0.001, n, vertical)
  g.band(bronze, [-0.16, 0.176, 0.091], -0.008, 0.012, 0.018, 0, 0.003, n, front)
  g.band(rust, [-0.16, 0.169, 0.091], -0.015, 0.007, 0.014, 0.009, 0.001, n, vertical)
  if (fine) {
    for (let j = 0; j < 7; j++) {
      const a = 0.34 + 0.144 * j
      const p = add(hub, [-0.064 * Math.cos(a), 0.064 * Math.sin(a), -0.011])
      g.band(gun, p, 0.016, 0.023, 0.003, 0, 0.0006, 9, front)
    }
  }
}

function lockbox(b: Bench) {
  const { g, fine, n } = b
  g.box(crude, [-0.072, 0.061, 0.174], [0.426, 0.072, 0.084], 0.008)
  g.box(ink, [-0.099, 0.088, 0.177], [0.35, 0.031, 0.089], 0.005)
  for (let j = 0; j < 3; j++) {
    const x = -0.236 + 0.067 * j
    g.box(gun, [x, 0.112, 0.182], [0.061, 0.026, 0.061], 0.004)
    padlock(b, [x, 0.144, 0.193], front, j * 97)
    for (const s of sides) g.box(hide, [x + s * 0.025, 0.134, 0.202], [0.006, 0.038, 0.044], 0.002)
  }
  // Punched maintenance flags and an open key slot.
  for (let j = 0; j < 5; j++) {
    const d = j * 0.006,
      z = 0.177 + j * 0.002
    g.box(j === 4 ? yellow : hide, [0.008 + d, 0.105 + j * 0.0038, z], [0.103, 0.0038, 0.055], 0.001)
  }
  g.band(bronze, [0.064, 0.117, 0.182], -0.007, 0.011, 0.008, 0.003, 0.001, n, vertical)
  stencil(b, 'HOLD', [0.024, 0.1221, 0.185], vertical, 0.011, crude)
  g.box(ink, [-0.097, 0.064, 0.218], [0.303, 0.044, 0.012], 0.003)
  legend(b, 'SHIFT  316', [-0.087, 0.064, 0.224], 0.019, field, bone)
  for (const s of sides) screw(b, [-0.094 + s * 0.136, 0.061, 0.224], Z, 0.007)
  g.box(tin, [0.102, 0.071, 0.215], [0.038, 0.048, 0.019], 0.005)
  g.band(ink, [0.102, 0.071, 0.221], -0.004, 0.011, 0.015, 0, 0.001, n, front)
  g.band(gun, [0.102, 0.071, 0.221], 0.008, 0.014, 0.011, 0, 0.001, n, front)
  g.box(oil, [0.102, 0.071, 0.235], [0.014, 0.004, 0.0018], 0.0005)
  if (fine) {
    scuff(g, [-0.152, 0.034, 0.216], [-0.097, 0.04, 0.216], Z, 0.004, 791, tin)
    scuff(g, [-0.205, 0.087, 0.221], [-0.173, 0.082, 0.221], Z, 0.0023, 175, tin)
  }
}

// The handwheel can only be turned with the pawl lifted. The friction
// stack and the ratchet sit outside the back strap for service access.
function brake(b: Bench) {
  const { g, n, fine } = b
  const back: V = [0, 0, -1]
  const reverse: Axes = [back, [-1, 0, 0], Y]
  g.box(crude, [0.066, 0.465, -0.16], [0.128, 0.033, 0.146], 0.006)
  g.box(gun, [0.064, 0.063, -0.189], [0.117, 0.074, 0.106], 0.005)
  g.box(field, [0.057, 0.085, -0.212], [0.144, 0.034, 0.07], 0.004)
  for (const s of sides) {
    const x = 0.061 + 0.048 * s
    screw(b, [x, 0.085, -0.247], back, 0.006)
    screw(b, [x, 0.47, -0.233], back, 0.006)
    if (fine) weld(g, [x, 0.454, -0.233], [x + 0.011, 0.454, -0.233], back, 0.0019, 53)
  }
  const c: V = [0.062, 0.284, -0.25]
  g.turn(
    ink,
    c,
    [
      [-0.015, 0.03],
      [-0.015, 0.066],
      [-0.011, 0.072],
      [0.003, 0.072],
      [0.009, 0.066],
      [0.009, 0.024],
    ],
    2 * n,
    reverse,
  )
  g.band(copper, c, 0.006, 0.018, 0.059, 0.022, 0.002, 2 * n, reverse)
  g.band(tin, c, 0.013, 0.024, 0.044, 0, 0.002, n * 2, reverse)
  g.band(gun, c, 0.019, 0.045, 0.024, 0, 0.003, 8, reverse)
  g.band(oil, c, 0.042, 0.048, 0.015, 0, 0.002, n, reverse)
  screw(b, add(c, [0, 0, -0.048]), back, 0.008)
  for (let j = 0; j < 16; j++) {
    const t = (tau * j) / 16
    const axis: V = [Math.cos(t), Math.sin(t), 0]
    const p = add(c, add(mul(axis, 0.062), [0, 0, -0.011]))
    const edge = unit(cross(axis, back))
    g.loft(
      bronze,
      [
        [-0.009, 0.005, 0.011, 0.001],
        [0.009, 0.005, 0.006, 0.001, 0.001, 0.004],
      ],
      p,
      [axis, back, edge],
    )
    if (fine && j % 2 === 0) screw(b, add(c, add(mul(axis, 0.034), [0, 0, -0.024])), back, 0.004)
  }
  const lever: V = [-0.044, 0.286, -0.25]
  g.band(oil, lever, -0.004, 0.028, 0.025, 0, 0.003, n, reverse)
  g.band(tin, lever, 0.025, 0.037, 0.014, 0, 0.001, 8, reverse)
  g.beam(
    gun,
    add(lever, [0.003, 0.013, -0.012]),
    add(lever, [0.047, 0.045, -0.012]),
    0.016,
    0.011,
    0.002,
  )
  g.beam(
    iron,
    add(lever, [-0.005, -0.011, -0.012]),
    add(lever, [-0.004, -0.102, -0.012]),
    0.016,
    0.014,
    0.002,
  )
  g.box(oxide, [-0.048, 0.185, -0.267], [0.044, 0.043, 0.031], 0.007)
  for (const x of [-0.06, -0.049, -0.038]) g.box(ink, [x, 0.185, -0.283], [0.003, 0.027, 0.004], 0.001)
  for (const x of [0.156, 0.179]) screw(b, [x, 0.293, -0.2515], back, 0.006)
  if (fine) {
    for (const y of [0.167, 0.39]) {
      g.box(oil, [0.062, y, -0.235], [0.06, 0.067, 0.012], 0.003)
      for (let j = 0; j < 4; j++)
        g.box(iron, [0.062, y - 0.021 + j * 0.014, -0.241], [0.043, 0.007, 0.005], 0.0014)
    }
    weep(g, [0.18, 0.286, -0.2515], [0.004, -0.019, 0], back, 0.0068, 72)
    scuff(g, [-0.087, 0.487, -0.1255], [-0.184, 0.469, -0.1255], back, 0.0036, 17, tin)
  }
}

function tags(b: Bench) {
  const { g, n, fine } = b
  // Insulated lock tester, held open in a steel spring clip
  g.box(ink, [-0.195, 0.19, 0.023], [0.103, 0.177, 0.034], 0.009)
  g.box(bronze, [-0.195, 0.25, 0.049], [0.09, 0.026, 0.033], 0.004)
  for (const s of sides) screw(b, [-0.194 + s * 0.031, 0.25, 0.0655], Z, 0.005)
  g.box(crude, [-0.192, 0.189, 0.046], [0.085, 0.061, 0.014], 0.004)
  legend(b, 'NO  3', [-0.192, 0.196, 0.053], 0.012, ink)
  // Captive stack of stamped lock keys in the open cradle
  g.box(rust, [-0.083, 0.095, -0.006], [0.065, 0.032, 0.132], 0.005)
  for (let j = 0; j < 3; j++) {
    const y = 0.116 + j * 0.009
    const z = 0.019 - j * 0.028
    g.box(iron, [-0.089, y, 0.002], [0.049 - 0.002 * j, 0.009, 0.081 - 0.003 * j], 0.003)
    g.box(j ? gun : yellow, [-0.084, y, z], [0.043 - 0.001 * j, 0.01, 0.021], 0.002)
  }
  for (const s of sides) {
    g.band(copper, [-0.102, 0.117, 0.026 * s], -0.011, 0.038, 0.006, 0, 0.001, n, vertical)
    g.band(iron, [-0.102, 0.153, 0.026 * s], -0.002, 0.006, 0.008, 0, 0.001, 6, vertical)
  }
  // A repair cuff on the return strap carries the hand-stamped inventory.
  g.box(hide, [-0.196, 0.246, -0.149], [0.13, 0.216, 0.025], 0.009)
  g.box(gun, [-0.196, 0.274, -0.165], [0.114, 0.116, 0.011], 0.005)
  const reverse: Axes = [[0, 0, -1], [-1, 0, 0], Y]
  g.box(field, [-0.196, 0.275, -0.172], [0.09, 0.097, 0.006], 0.002)
  stencil(b, 'REEL', [-0.196, 0.296, -0.175], reverse, 0.016, bone)
  stencil(b, '673', [-0.196, 0.267, -0.175], reverse, 0.022, bone)
  for (const s of sides) {
    const y = 0.244 + s * 0.091
    g.box(ink, [-0.196, y, -0.161], [0.143, 0.029, 0.018], 0.004)
    for (const t of sides) screw(b, [-0.196 + t * 0.054, y, -0.17], [0, 0, -1], 0.0059)
  }
  if (!fine) return
  const lead = bezier(
    [-0.237, 0.433, -0.101],
    [-0.34, 0.276, -0.238],
    [-0.107, 0.098, -0.204],
    [-0.196, 0.138, -0.13],
    27,
  )
  strand(g, hide, lead, 0.0044, 6)
  g.band(tin, [-0.237, 0.433, -0.1], -0.019, 0.018, 0.013, 0, 0.002, n, front)
  g.beam(gun, [-0.247, 0.406, -0.102], [-0.196, 0.361, -0.099], 0.011, 0.016, 0.002)
  const flag: V = [-0.248, 0.396, -0.159]
  g.box(amber, flag, [0.047, 0.068, 0.008], 0.002)
  g.pipe(iron, [-0.248, 0.426, -0.163], [-0.237, 0.433, -0.09], 0.0036, 8)
  stencil(b, '087', add(flag, [0, 0.008, -0.004]), reverse, 0.012, ink)
  for (let k = 0; k < 7; k++) {
    const w = 0.001 + hash(k, 19) * 0.0019
    g.box(gun, add(flag, [-0.014 + k * 0.005, -0.015, -0.004]), [w, 0.012, 0.001])
  }
  for (const s of sides) {
    const x = 0.3 * s
    g.box(bronze, [x, 0.067, 0.147], [0.052, 0.057, 0.014], 0.004)
    screw(b, [x, 0.067, 0.154], Z, 0.007)
    weep(g, [x, 0.058, 0.154], [0.009, -0.012, 0], Z, 0.004, 76)
    g.box(crude, [s * 0.279, 0.476, -0.063], [0.055, 0.047, 0.018], 0.004)
    screw(b, [s * 0.279, 0.478, -0.054], Z, 0.0073)
  }
}
