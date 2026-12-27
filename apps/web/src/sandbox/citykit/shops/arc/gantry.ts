import { formedTube, metal } from '../../../port/metalwork'
import { X, Z, add, mul, type V } from '../../../vessel/geometry'
import { bezier, strand, shade, socketHead, tau } from '../../foundry/form.ts'
import { scuff, weep, weld } from '../../foundry/wear.ts'
import { front, up, black, bright, sides, type Shop } from '../joinery.ts'
import { tin, copper, presswork, cornerBolts, dry, numerals, rivet } from '../bench.ts'
import { word } from '../signs.ts'
import { warning, gunmetal, blue, spindle } from './wheel.ts'

const cement = metal.grit(0x545652)
const steel = metal.satin(0x534c42)
const rigging = metal.cord(0x332b28)
const flaked = metal.enamel(0x685039)
const ink = metal.carbon(0x252829)

function legs(s: Shop) {
  const { g, fine, m } = s
  for (const x of [-3.376, 0.745]) {
    const p: V = [x, 0, 1.073]
    const a = x < 0 ? -1 : 1
    // The travelling bridge pushes into these raked foundations and into
    // the rear box beam via an angled compression strut behind the aperture.
    g.loft(
      cement,
      [
        [0.071, 0.329, 0.736, 0.093],
        [0.31, 0.312, 0.619, 0.064],
        [0.579, 0.248, 0.386, 0.071],
        [0.814, 0.207, 0.314, 0.059],
      ],
      p,
      up,
    )
    g.loft(
      blue,
      [
        [0.479, 0.202, 0.288, 0.031],
        [1.021, 0.141, 0.199, 0.027],
        [2.817, 0.123, 0.193, 0.021],
        [3.213, 0.184, 0.221, 0.023],
        [3.742, 0.219, 0.262, 0.037],
      ],
      p,
      up,
    )
    g.box(m.frame, [x, 2.041, 1.239], [0.302, 2.374, 0.153], 0.021)
    g.box(steel, [x, 2.047, 1.32], [0.083, 2.26, 0.051], 0.009)
    g.beam(gunmetal, [x, 2.263, 0.965], [x, 3.412, -0.937], 0.174, 0.201, 0.021)
    g.beam(m.frame, [x, 3.574, 1.073], [x, 3.187, -2.388], 0.206, 0.222, 0.008)
    g.box(black, [x, 3.498, 1.071], [0.591, 0.482, 0.729], 0.026)
    g.box(flaked, [x, 3.461, 1.407], [0.496, 0.402, 0.128], 0.026)
    presswork(s, gunmetal, [x, 1.465, 1.358], front, 0.397, 0.743, 0.092, 0.034, 0.009)
    if (!fine) continue
    for (const v of [0.797, 2.367, 2.921]) {
      presswork(s, black, [x, v, 1.087], up, 0.433, 0.612, 0.121, 0.042, 0.009, tin)
      for (const i of sides) socketHead(g, [x + 0.143 * i, v, 1.393], Z, 0.018)
    }
    g.box(black, [x, 1.466, 1.401], [0.341, 0.637, 0.029], 0.016)
    g.box(tin, [x, 1.664, 1.412], [0.278, 0.148, 0.038], 0.012)
    numerals(s, x < 0 ? '208' : '241', [x, 1.664, 1.431], 0.089, ink)
    for (let j = 0; j < 4; j++) {
      g.box(j === 2 ? warning : steel, [x, 1.231 + 0.078 * j, 1.419], [0.267, 0.058, 0.033], 0.006)
      g.box(black, [x - 0.031, 1.231 + 0.078 * j, 1.437], [0.132, 0.014, 0.008], 0.001)
    }
    cornerBolts(s, [x, 3.461, 1.471], front, 0.348, 0.274, 0.022)
    weep(g, [x + 0.174, 3.598, 1.471], [0.014, -0.19, 0], Z, 0.04, 4)
    g.box(m.frame, [x, 0.424, 1.581], [0.451, 0.266, 0.219], 0.021)
    for (let j = 0; j < 3; j++)
      g.box(
        j === 1 ? warning : tin,
        [x - 0.133 + 0.133 * j, 0.408, 1.692],
        [0.093, 0.163, 0.018],
        0.005,
      )
    for (let k = 0; k < 2; k++) {
      const z = 1.068 + 0.071 * k
      const u = x + 0.123 * a
      formedTube(
        g,
        k ? copper : dry,
        [
          [u, 0.549, z],
          [u + 0.138 * a, 0.549, z],
          [u + 0.138 * a, 3.203, z],
          [u - 0.031 * a, 3.203, z],
        ],
        0.026,
        0.081,
        12,
      )
      for (let j = 0; j < 3; j++) {
        const p: V = [u + 0.138 * a, 1.021 + 0.823 * j, z]
        g.band(tin, p, -0.034, 0.031, 0.039, 0.021, 0.006, 14, up)
        g.box(gunmetal, add(p, [-0.073 * a, 0, 0]), [0.166, 0.046, 0.053], 0.008)
      }
    }
  }
  // Exposed rolled steel section and a separate cable carrier on its back.
  g.box(blue, [-1.323, 3.563, 1.056], [4.76, 0.371, 0.112], 0.017)
  for (const y of [3.389, 3.749]) {
    g.box(gunmetal, [-1.319, y, 1.058], [4.748, 0.077, 0.489], 0.009)
    if (fine) g.box(steel, [-1.322, y + 0.037, 1.247], [4.623, 0.023, 0.049], 0.004)
  }
  g.box(black, [-1.318, 3.621, 0.804], [4.681, 0.162, 0.112], 0.024)
  if (fine)
    for (let i = 0; i < 13; i++) {
      const x = -3.238 + i * 0.319
      g.box(gunmetal, [x, 3.561, 1.158], [0.023, 0.328, 0.142], 0.004)
      if (i < 5 || i > 8) {
        for (const d of sides) rivet(s, [x, 3.558 + d * 0.116, 1.228], front, 0.012)
      }
    }
}

function trolley(s: Shop) {
  const { g, m, fine, w } = s,
    x = spindle[0],
    z = spindle[2]
  const c: V = [x, 3.556, z]
  // Four flange rollers run on two machined lands. The hoist motor sits
  // outside the race, coupled through the chain cover and the drive pinion.
  for (const a of sides)
    for (const b of sides) {
      const wheel = add(c, [0.389 * a, -0.008, b * 0.141])
      g.turn(
        black,
        wheel,
        [
          [-0.058, 0.038],
          [-0.058, 0.119],
          [-0.032, 0.122],
          [-0.024, 0.091],
          [0.029, 0.091],
          [0.036, 0.119],
          [0.055, 0.118],
          [0.055, 0.024],
        ],
        fine ? 24 : 10,
        front,
      )
      if (b < 0)
        g.pipe(tin, add(wheel, [0, 0, -0.181]), add(wheel, [0, 0, 0.465]), 0.036, fine ? 12 : 6)
    }
  presswork(s, gunmetal, add(c, [0, -0.331, 0]), up, 1.182, 0.783, 0.229, 0.082, 0.018, black)
  for (const a of sides) {
    const p = add(c, [0, 0.039, a * 0.322])
    presswork(s, a > 0 ? flaked : blue, p, front, 1.091, 0.791, 0.159, 0.107, 0.023, gunmetal)
    if (fine)
      for (const d of sides)
        for (const v of [-0.283, 0.268]) {
          socketHead(g, add(p, [d * 0.422, v, a * 0.0795]), mul(Z, a), 0.021)
        }
  }
  g.loft(
    blue,
    [
      [3.891, 0.314, 0.276, 0.069],
      [4.092, 0.462, 0.253, 0.031],
      [4.262, 0.406, 0.218, 0.046],
      [4.297, 0.298, 0.177, 0.029],
    ],
    [x, 0, z],
    up,
  )
  presswork(s, tin, [x, 4.291, z], up, 0.572, 0.346, 0.098, 0.076, 0.012, ink)
  const hub = add(c, [-0.146, 0.087, 0.392])
  const n = fine ? 28 : 12
  g.turn(
    black,
    hub,
    [
      [0, 0.221],
      [0.018, 0.239],
      [0.071, 0.234],
      [0.079, 0.213],
      [0.083, 0.149],
      [0.097, 0.133],
      [0.1, 0],
    ],
    n,
    front,
  )
  g.band(steel, hub, 0.062, 0.089, 0.214, 0.168, 0.004, n, front)
  presswork(s, gunmetal, add(c, [0.219, 0.109, 0.415]), front, 0.363, 0.367, 0.089, 0.079, 0.011, tin)
  presswork(s, m.glass, add(c, [0.231, 0.123, 0.463]), front, 0.269, 0.147, 0.024, 0.033, 0.004)
  g.box(warning, add(c, [0, -0.234, 0.422]), [0.699, 0.149, 0.064], 0.008)
  const down = add(c, [0, -0.471, 0.263])
  presswork(s, black, down, up, 0.796, 0.226, 0.123, 0.051, 0.012)
  presswork(s, m.signal, add(down, [0, -0.057, 0]), up, 0.673, 0.124, 0.024, 0.035, 0.006)
  w.lamp(add(down, [0, -0.112, 0]), 0xc2d9d3, 1.183, -0.88)
  if (!fine) return
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 9
    socketHead(g, add(hub, [0.188 * Math.cos(a), 0.188 * Math.sin(a), 0.089]), Z, 0.012)
  }
  numerals(s, '047', add(c, [0.235, 0.133, 0.475]), 0.077, m.signal)
  for (let i = 0; i < 6; i++) {
    const u = -0.291 + 0.111 * i
    g.beam(ink, add(c, [u - 0.031, -0.298, 0.455]), add(c, [u + 0.032, -0.172, 0.455]), 0.052, 0.013)
  }
  // Slack and return legs of the travelling flex are clamped together at
  // the dead end. Their unequal sag keeps the hose loops legible side-on.
  for (let j = 0; j < 3; j++) {
    const left: V = [-3.287, 3.566, 0.827],
      q = add(c, [-0.217, 0.419, -0.314 + 0.041 * j])
    strand(
      g,
      j === 2 ? blue : rigging,
      bezier(left, [-2.972, 2.477 - 0.18 * j, 0.681], [-1.382, 2.281 + 0.031 * j, 0.468], q, 39),
      0.019 + j * 0.002,
      9,
    )
  }
  for (let j = 0; j < 5; j++) {
    const p = add(c, [0.168 + j * 0.048, 0.556, 0.238])
    g.box(ink, p, [0.024, 0.097, 0.022], 0.003)
  }
}

function eaves(s: Shop) {
  const { g, m, fine } = s
  // Projecting wet-bay gutter under broken ranks of north-facing sawteeth.
  presswork(s, ink, [-1.25, 3.201, -1.075], up, 4.821, 3.132, 0.271, 0.107, 0.024, tin)
  for (let i = 0; i < 3; i++) {
    const x = -2.764 + i * 1.499
    g.loft(
      i === 1 ? gunmetal : blue,
      [
        [-0.741, 0.069, 1.434, 0.037, 3.311, 0],
        [0.602, 0.083, 1.427, 0.039, 3.743, 0],
        [0.687, 0.091, 1.412, 0.037, 3.748, 0],
      ],
      [x, 0, -1.109],
    )
    g.box(m.glass, [x + 0.611, 3.526, -1.108], [0.105, 0.452, 2.711], 0.015)
    if (fine) {
      for (let j = 0; j < 6; j++)
        g.box(gunmetal, [x + 0.651, 3.529, -2.389 + j * 0.503], [0.083, 0.509, 0.047], 0.007)
      for (const d of sides) {
        const z = -1.107 + d * 1.467
        g.beam(flaked, [x - 0.694, 3.339, z], [x + 0.671, 3.751, z], 0.066, 0.082, 0.009)
      }
    }
  }
  const x = -3.548
  g.loft(
    cement,
    [
      [0.074, 0.218, 1.373, 0.117],
      [0.633, 0.202, 1.198, 0.086],
      [2.712, 0.156, 0.941, 0.062],
      [3.331, 0.189, 1.279, 0.061],
    ],
    [x, 0, -1.257],
    up,
  )
  if (fine) {
    g.box(black, [x - 0.134, 1.69, -1.31], [0.086, 1.814, 1.361], 0.013)
    for (let j = 0; j < 15; j++) {
      const p: V = [x - 0.187, 0.927 + j * 0.107, -1.32]
      g.box(steel, p, [0.098, 0.056, 1.237], 0.008)
    }
    formedTube(
      g,
      copper,
      [
        [x, 0.073, -0.134],
        [x, 3.104, -0.134],
        [x, 3.104, 0.487],
        [x, 3.229, 0.487],
      ],
      0.057,
      0.114,
      14,
    )
  }
}

function booth(s: Shop) {
  const { g, m, fine, w } = s
  // Sales hatch inserted beneath the rain collector. Worn steel bridge
  // plates between the stone jamb and the deep-set window.
  g.loft(
    cement,
    [
      [0.082, 0.172, 2.063, 0.071],
      [1.287, 0.137, 1.836, 0.064],
      [2.426, 0.169, 1.926, 0.052],
      [3.175, 0.204, 2.176, 0.075],
    ],
    [3.536, 0, -0.492],
    up,
  )
  g.box(ink, [0.992, 1.531, -1.106], [0.143, 2.897, 2.902], 0.027)
  presswork(s, gunmetal, [2.274, 2.951, -0.394], up, 2.937, 4.191, 0.361, 0.092, 0.021, ink)
  g.loft(
    blue,
    [
      [1.412, 1.281, 0.287, 0.084],
      [1.682, 1.206, 0.231, 0.049],
      [1.869, 1.168, 0.144, 0.031],
    ],
    [2.282, 2.931, 0],
    front,
  )
  presswork(s, black, [2.269, 2.992, 1.861], front, 1.681, 0.457, 0.092, 0.048, 0.009)
  word(w, 'ARC', [2.264, 2.989, 1.907], 0.312, metal.ceramic(0xa99366), fine)
  presswork(s, m.glow, [2.231, 2.758, 1.342], up, 1.893, 0.138, 0.077, 0.036, 0.011)
  w.lamp([2.231, 2.674, 1.342], 0xdbc6a4, 0.891, -0.84)
  for (const a of sides) {
    const x = 2.236 + a * 1.123
    g.beam(m.frame, [x, 1.019, 0.474], [x, 2.916, 1.148], 0.078, 0.084, 0.013)
    g.pipe(tin, [x, 1.046, 0.581], [x, 2.907, 1.263], 0.023, fine ? 12 : 7)
  }
  if (!fine) return
  for (let i = 0; i < 3; i++) {
    const x = 1.771 + 0.571 * i
    g.box(ink, [x, 3.257, 0.231], [0.491, 0.311, 1.695], 0.039)
    for (let j = 0; j < 7; j++) g.box(tin, [x, 3.411, -0.432 + 0.207 * j], [0.407, 0.029, 0.118], 0.009)
  }
  const left: V = [1.556, 2.977, 1.907]
  scuff(g, [1.744, 2.827, 1.907], [1.959, 2.836, 1.907], Z, 0.008, 36)
  cornerBolts(s, [2.269, 2.992, 1.907], front, 1.534, 0.346, 0.012)
  weep(g, add(left, [0, 0.073, 0]), [0, -0.204, 0], Z, 0.018, 3)
  weld(g, [3.373, 3.029, 1.869], [3.397, 2.888, 1.869], Z, 0.004, 8)
}

function maintenance(s: Shop) {
  const { g, m } = s
  // Three separate sawtooth panes. Lapped flashing and scuppers interrupt
  // the sheets where they discharge into the black rear collector.
  for (let i = 0; i < 3; i++) {
    const x = -2.764 + i * 1.499
    for (let k = 0; k < 8; k++) {
      const z = -2.374 + 0.359 * k
      g.beam(
        shade(tin, 0.749 + 0.159 * Math.sin(k * 4.61)),
        [x - 0.694, 3.392, z],
        [x + 0.571, 3.824, z],
        0.025,
        0.031,
        0.005,
      )
    }
    g.box(black, [x + 0.424, 3.763, -1.741], [0.355, 0.115, 0.678], 0.02)
    for (let j = 0; j < 5; j++)
      g.box(steel, [x + 0.424, 3.821, -1.969 + 0.111 * j], [0.281, 0.026, 0.063], 0.006)
  }
  // The right return supports a rain downpipe with two removable cartridges.
  const end: V = [3.649, 0, -0.653]
  g.pipe(steel, add(end, [0, 0.083, 0]), add(end, [0, 2.914, 0]), 0.094, 18)
  for (const y of [0.536, 1.927]) {
    const p = add(end, [0, y, 0])
    g.turn(
      blue,
      p,
      [
        [-0.331, 0.083],
        [-0.247, 0.128],
        [0.242, 0.131],
        [0.319, 0.096],
      ],
      19,
      up,
    )
    for (const d of sides)
      g.band(tin, p, 0.195 * d - 0.027, 0.195 * d + 0.027, 0.146, 0.118, 0.004, 16, up)
  }
  const plate: V = [-3.736, 0.728, -1.412]
  g.box(blue, plate, [0.078, 0.324, 1.478], 0.011)
  for (let i = 0; i < 5; i++) {
    const q = add(plate, [-0.039, 0.099, 0.242 * (i - 2)])
    socketHead(g, q, [-1, 0, 0], 0.016, bright)
    weep(g, q, [0, -0.156, 0.019], mul(X, -1), 0.023, i)
  }
  for (const x of [0.954, 3.482]) {
    const c: V = [x, 1.803, 1.109]
    g.box(m.frame, c, [0.083, 1.731, 0.154], 0.014)
    for (let j = 0; j < 7; j++)
      g.box(j === 4 ? warning : tin, add(c, [0, 0.188 * (j - 3), 0.077]), [0.047, 0.127, 0.02], 0.004)
  }
  for (let j = 0; j < 4; j++) {
    const y = 2.382 + j * 0.104
    const p: V = [2.211, y, 1.143]
    g.box(shade(blue, 1 - 0.04 * j), p, [2.541, 0.104 - 0.009, 0.064], 0.011)
    g.box(steel, add(p, [0, 0.038, 0.034]), [2.395, 0.014, 0.015], 0.003)
  }
}

export function gantry(s: Shop) {
  legs(s)
  trolley(s)
  eaves(s)
  booth(s)
  if (s.fine) maintenance(s)
}
