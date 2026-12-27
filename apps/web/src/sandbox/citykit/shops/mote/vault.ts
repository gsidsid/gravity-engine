import { metal, formedTube } from '../../../port/metalwork'
import { Z, add, type V } from '../../../vessel/geometry'
import { shade, socketHead, strand, bezier, tau } from '../../foundry/form.ts'
import { weep, scuff } from '../../foundry/wear.ts'
import { front, up, black, bright, sides, type Shop } from '../joinery.ts'
import { tin, side, presswork, cornerBolts, copper, dry, numerals, rivet } from '../bench.ts'
import { word } from '../signs.ts'

const zinc = metal.satin(0x5a6061)
const concrete = metal.grit(0x686b68)
const shield = metal.enamel(0x313f43)
const rub = metal.elastic(0x25292f)
const lumen = metal.optic(0xa4b6c3)
const cap: V = [0.417, 3.912, -0.373]

function scrubber(s: Shop, center: V, r: number, reverse: boolean) {
  const { g, fine, m } = s,
    n = fine ? 33 : 14
  const p = (d: number, t = 0, rad = 0): V => add(center, [rad * Math.cos(t), rad * Math.sin(t), d])
  // Drum, annular expansion joints and the accessible drying cartridge.
  g.turn(
    m.frame,
    center,
    [
      [-1.51, 0],
      [-1.509, r * 0.828],
      [-1.433, r * 0.964],
      [-1.31, r],
      [0.921, 0.987 * r],
      [1.073, r * 0.852],
      [1.183, r * 0.826],
      [1.183, r * 0.451],
    ],
    n,
    front,
  )
  for (const [i, d] of [-1.273, -0.781, 0.019, 0.75].entries()) {
    g.band(
      i === 2 ? m.inlay : concrete,
      center,
      d - 0.081,
      d + 0.093,
      r + 0.054,
      r - 0.047,
      0.021,
      n,
      front,
    )
  }
  g.turn(
    reverse ? m.inlay : m.panel,
    center,
    [
      [0.912, 0.912 * r],
      [0.99, r + 0.051],
      [1.249, r + 0.047],
      [1.316, 0.951 * r],
      [1.324, 0.792 * r],
      [1.262, 0.736 * r],
      [1.162, 0.718 * r],
    ],
    n,
    front,
  )
  g.turn(
    black,
    center,
    [
      [1.139, r * 0.61],
      [1.187, r * 0.773],
      [1.193, 0],
    ],
    n,
    front,
  )
  if (reverse) {
    const count = fine ? 19 : 8
    for (let i = 0; i < count; i++) {
      const t = (tau * i) / count
      g.beam(
        i === 4 ? m.accent : zinc,
        p(1.178, t, r * 0.122),
        p(1.243, t + 0.373, 0.746 * r),
        0.043,
        0.055,
        0.007,
      )
    }
    g.turn(
      m.frame,
      center,
      [
        [1.178, 0.102],
        [1.194, r * 0.269],
        [1.299, r * 0.23],
        [1.317, r * 0.196],
        [1.317, 0],
      ],
      n,
      front,
    )
    if (fine) {
      g.band(bright, center, 1.299, 1.324, 0.182, 0.14, 0.003, n, front)
      for (let i = 0; i < 5; i++) socketHead(g, p(1.317, (tau * i) / 5, 0.072), Z, 0.009)
    }
  } else {
    const count = fine ? 16 : 7
    for (let i = 0; i < count; i++) {
      const h = ((i + 0.5) / count - 0.5) * 1.318 * r
      const width = Math.sqrt((r * 0.71) ** 2 - h * h) * 2
      g.box(i === 4 ? m.signal : gunmetal, add(center, [0, h, 1.209]), [width, 0.029, 0.058], 0.007)
    }
    g.box(black, p(1.246), [0.091, r * 1.472, 0.113], 0.011)
    if (fine)
      for (let j = 0; j < 6; j++)
        g.box(tin, add(center, [0, 0.112 * (j - 2.5), 1.302]), [0.064, 0.054, 0.022], 0.006)
  }
  if (fine) {
    for (let i = 0; i < 13; i++) {
      const t = (tau * i) / 13 + 0.317
      socketHead(g, p(1.32, t, r * 0.873), Z, 0.014, tin)
    }
    for (let i = 0; i < 8; i++) {
      const a = 0.291 + 0.367 * i
      g.beam(i % 5 ? rub : tin, p(-1.361, a, r), p(0.926, a, r * 0.983), 0.039, 0.034, 0.004)
    }
    g.band(dry, center, 1.233, 1.301, 0.769 * r, 0.71 * r, 0.009, n, front)
  }
}
const gunmetal = metal.satin(0x626c70)

function jacket(s: Shop) {
  const { g, m, fine } = s
  // One wall protects the indexing mechanism, the other seals a live water
  // jacket around the incubator. They have independent return air stacks.
  g.loft(
    shield,
    [
      [0.084, 0.144, 1.691, 0.048],
      [0.443, 0.148, 1.589, 0.087],
      [2.166, 0.096, 1.481, 0.034],
      [2.493, 0.117, 1.732, 0.071],
      [3.077, 0.156, 1.602, 0.044],
    ],
    [-2.733, 0, -0.156],
    up,
  )
  g.loft(
    concrete,
    [
      [0.073, 0.183, 1.762, 0.061],
      [0.31, 0.198, 1.617, 0.042],
      [2.336, 0.141, 1.631, 0.066],
      [2.613, 0.198, 1.829, 0.059],
      [3.373, 0.191, 1.817, 0.062],
    ],
    [2.676, 0, -0.218],
    up,
  )
  presswork(s, black, [0.044, 2.827, -0.231], up, 5.633, 3.357, 0.513, 0.136, 0.027, zinc)
  for (const a of sides) {
    const x = a * 2.633
    const z = a > 0 ? 1.392 : 1.343
    g.loft(
      m.frame,
      [
        [0.081, 0.178, 0.32, 0.061],
        [0.553, 0.168, 0.286, 0.042],
        [2.126, 0.106, 0.186, 0.027],
        [2.763, 0.161, 0.323, 0.061],
      ],
      [x, 0, z],
      up,
    )
    presswork(s, m.panel, [x, 1.29, z + 0.209], front, 0.241, 1.981, 0.166, 0.059, 0.011, black)
    presswork(s, black, [x, 1.236, z + 0.29], front, 0.172, 1.671, 0.067, 0.048, 0.008)
    presswork(s, gunmetal, [x, 1.247, z + 0.318], front, 0.106, 1.591, 0.047, 0.039, 0.008)
    if (fine) {
      for (const y of [0.842, 1.193, 1.739]) {
        g.box(m.inlay, [x, y, z + 0.333], [0.147, 0.149, 0.059], 0.009)
        rivet(s, [x, y, z + 0.361], front, 0.019)
      }
      g.box(lumen, [x, 0.69, z + 0.341], [0.029, 0.19, 0.011], 0.004)
    }
  }
  if (!fine) return
  // Slotted outer panels return air to the chloride trap.
  for (let i = 0; i < 4; i++) {
    const z = -1.339 + 0.721 * i
    g.box(m.frame, [2.815, 1.621, z], [0.128, 1.817, 0.681], 0.039)
    g.box(m.inlay, [2.878, 1.179, z], [0.029, 0.371, 0.59], 0.011)
    for (let k = 0; k < 8; k++)
      g.box(k === 0 ? zinc : tin, [2.88, 1.524 + k * 0.103, z], [0.032, 0.048, 0.532], 0.007)
    for (const d of sides) rivet(s, [2.879, 0.851, z + 0.273 * d], side, 0.013)
  }
  for (let k = 0; k < 9; k++) {
    const q: V = [-2.839, 0.607 + 0.217 * k, -0.316]
    g.box(ink, q, [0.067, 0.156, 2.413], 0.013)
    g.box(k === 4 ? zinc : m.inlay, add(q, [-0.039, 0, 0]), [0.034, 0.074, 2.281], 0.009)
  }
  for (const a of sides) {
    const y = 2.677 + 0.021 * a
    g.beam(gunmetal, [2.714 * a, y, -1.641], [2.709 * a, y, 1.671], 0.096, 0.241, 0.019)
  }
}

function plenum(s: Shop) {
  const { g, m, w, fine } = s
  const support: V = [0.423, 3.394, -0.199]
  presswork(s, m.inlay, support, up, 1.271, 3.286, 0.897, 0.172, 0.023, tin)
  presswork(s, shield, cap, up, 1.042, 2.893, 0.264, 0.174, 0.027, gunmetal)
  presswork(s, zinc, add(cap, [0, 0.134, 0]), up, 0.524, 2.281, 0.028, 0.089, 0.006)
  presswork(s, m.frame, [1.84, 3.194, -0.349], up, 1.682, 3.277, 0.673, 0.184, 0.024, zinc)
  const sign: V = [1.245, 3.013, 1.493]
  presswork(s, zinc, sign, front, 2.507, 0.901, 0.478, 0.153, 0.023, ink)
  presswork(s, rub, add(sign, [0, 0, 0.23]), front, 2.271, 0.714, 0.082, 0.087, 0.009)
  presswork(s, shield, add(sign, [-0.207, 0, 0.271]), front, 1.712, 0.548, 0.036, 0.056, 0.011)
  word(w, 'MOTE', add(sign, [-0.201, 0.019, 0.289]), 0.283, metal.ceramic(0xbdc2b3), fine)
  presswork(s, m.glass, add(sign, [0.831, -0.006, 0.274]), front, 0.309, 0.511, 0.022, 0.037, 0.004)
  if (fine) {
    for (let i = 0; i < 9; i++)
      g.box(
        i < 3 ? lumen : tin,
        add(sign, [0.831, 0.171 - 0.043 * i, 0.283]),
        [0.232, 0.023, 0.009],
        0.004,
      )
    for (const a of sides) {
      const p = add(sign, [0.617 * a - 0.201, -0.198, 0.289])
      socketHead(g, p, Z, 0.01)
      weep(g, add(p, [0.041, 0.374, 0]), [0, -0.241, 0], Z, 0.026, 7)
    }
    for (let i = 0; i < 7; i++) {
      const p: V = [1.867, 3.523, -1.644 + 0.411 * i]
      g.box(i === 4 ? m.panel : gunmetal, p, [1.164, 0.198, 0.339], 0.021)
      g.box(m.frame, add(p, [0, 0.089, 0]), [0.893, 0.096, 0.226], 0.009)
    }
    for (let j = 0; j < 5; j++) {
      const p: V = [0.407, 3.928, -1.623 + j * 0.481]
      g.box(black, p, [1.101, 0.113, 0.153], 0.018)
      for (let k = 0; k < 5; k++)
        g.box(tin, add(p, [-0.391 + 0.186 * k, 0, 0]), [0.063, 0.149, 0.229], 0.011)
    }
  }
  // The air curtain under the canopy is aimed into the collection lane.
  const curtain: V = [0.821, 2.477, 1.164]
  presswork(s, ink, curtain, up, 2.769, 0.568, 0.221, 0.069, 0.018, zinc)
  presswork(s, lumen, add(curtain, [0, -0.116, 0]), up, 2.541, 0.254, 0.048, 0.037, 0.006)
  w.lamp([0.817, 2.276, 1.191], 0xb6d8ed, 1.28, -0.941)
  if (fine) {
    for (let i = 0; i < 17; i++) {
      const x = -0.411 + 0.154 * i
      g.box(i === 8 ? m.accent : tin, [x, 2.489, 1.446], [0.104, 0.103, 0.023], 0.005)
    }
    const control: V = [2.456, 2.385, 1.593]
    presswork(s, m.frame, control, front, 0.298, 0.341, 0.174, 0.044, 0.012, tin)
    numerals(s, '34', add(control, [0, 0.014, 0.087]), 0.102, lumen)
    strand(
      g,
      dry,
      bezier(
        add(control, [0, 0.122, 0]),
        [2.125, 2.351, 1.64],
        [2.041, 2.442, 1.529],
        [2.009, 2.613, 1.485],
        19,
      ),
      0.016,
      8,
    )
  }
}
const ink = metal.carbon(0x2c3030)

function heatRecovery(s: Shop) {
  const { g, m } = s
  // A leaking first-stage collector has been bypassed in copper. The drain
  // has its own union so maintenance can change the lower filter in situ.
  const shelf: V = [-1.301, 2.817, 1.506]
  presswork(s, gunmetal, shelf, front, 2.243, 0.401, 0.148, 0.049, 0.007, black)
  presswork(s, black, add(shelf, [0, 0.014, 0.071]), front, 2.004, 0.273, 0.041, 0.028, 0.008)
  for (let i = 0; i < 18; i++) {
    const x = -2.188 + i * 0.107
    g.box(
      i === 13 ? m.accent : shade(zinc, 0.833 + 0.14 * Math.cos(i)),
      [x, 2.843, 1.598],
      [0.069, 0.179, 0.043],
      0.009,
    )
  }
  cornerBolts(s, add(shelf, [0, 0, 0.074]), front, 2.107, 0.303, 0.01)
  for (const a of sides) {
    const x = -1.301 + a * 0.977
    formedTube(
      g,
      a === 1 ? copper : m.trim,
      [
        [x, 2.704, 1.437],
        [x, 2.704, 1.716],
        [x, 3.217, 1.716],
        [x, 3.217, 0.616],
      ],
      0.026,
      0.084,
      10,
    )
    for (const y of [2.897, 3.004])
      g.band(black, [x, y, 1.716], -0.021, 0.022, 0.039, 0.022, 0.003, 12, up)
    g.beam(m.frame, [x, 2.785, 1.622], [x, 3.284, 0.616], 0.077, 0.075, 0.013)
  }
  for (let j = 0; j < 6; j++) {
    const z = -1.42 + 0.392 * j
    for (const a of sides) {
      const u = 0.417 + 0.391 * a
      g.box(black, [u, 4.043, z], [0.177, 0.021, 0.329], 0.006)
      g.box(m.trim, [u, 4.044, z + 0.062], [0.109, 0.022, 0.092], 0.004)
    }
  }
  // Cover plate and stencilled serial recessed in the left shutter housing.
  const p: V = [-2.191, 2.412, 1.299]
  presswork(s, m.inlay, p, front, 0.578, 0.169, 0.236, 0.037, 0.006, zinc)
  numerals(s, '218', add(p, [0, 0.018, 0.118]), 0.079, lumen)
  scuff(g, add(p, [-0.164, -0.054, 0.118]), add(p, [0.041, -0.061, 0.118]), Z, 0.006, 19)
}

export function vault(s: Shop) {
  jacket(s)
  plenum(s)
  if (s.fine) heatRecovery(s)
  scrubber(s, [-1.894, 3.267, -0.387], 0.662, true)
  scrubber(s, [-0.654, 3.318, -0.493], 0.487, false)
}
