// Alpine stacks recover drain water through a removable sediment screen.
// Each support lands on a battered splash curb and cross-braced shoe.
import { add, Y, Z, type V } from '../../../vessel/geometry.ts'
import { formedTube, metal } from '../../../port/metalwork.ts'
import { sides, socketHead, vertical } from '../form.ts'
import { cast, basalt } from '../mineral.ts'
import { weep, scuff } from '../wear.ts'
import { fitting, ink, tag, zinc } from './hardware.ts'
import { aft, circle, conduit, emergency, facing, iron, live, pale, vent } from './field.ts'
import { black, bright, front, rubber, steel, up, type Plant } from './stock.ts'

const graphite = metal.grit(0x393736)
const dark = metal.satin(0x404748)
const water = metal.glass(0x273435)

function curb(p: Plant) {
  const { g, fine, n } = p
  for (const s of sides) {
    const x = 1.164 * s
    cast(g, basalt, [x, 0.503, 0.448], front, 0.486, 0.92, 0.933, fine, {
      batter: s === 1 ? [0.164, 0.049] : [0.049, 0.164],
      ties: [1, 3],
      lot: 149 + s,
    })
    const face = facing(s)
    g.loft(
      dark,
      [
        [0.167, 0.177, 0.374, 0.036],
        [0.29, 0.2, 0.453, 0.029],
        [0.444, 0.159, 0.322, 0.017],
      ],
      [x, 0, -0.021],
      vertical,
    )
    g.loft(
      iron,
      [
        [0.886, 0.13, 0.339, 0.028],
        [0.989, 0.148, 0.337, 0.017],
        [1.174, 0.089, 0.227, 0.021, 0.016 * s],
        [1.71, 0.054, 0.121, 0.012, -0.021 * s],
        [1.883, 0.077, 0.159, 0.017],
      ],
      [x, 0, 0.031],
      vertical,
    )
    const end: V = [s * 1.28, 1.932, 0.026]
    g.band(black, end, 0.071, 0.158, 0.169, 0, 0.011, n, face)
    g.band(steel, end, 0.134, 0.185, 0.11, 0, 0.009, n, face)
    g.band(graphite, end, 0.173, 0.219, 0.081, 0, 0.009, 6, face)
    const lip: V = [s * 1.174, 0.774, 0.466]
    g.box(black, lip, [0.24, 0.119, 0.051], 0.008)
    g.box(steel, add(lip, [0, 0, 0.022]), [0.201, 0.084, 0.031], 0.005)
    const arm: V = [s * 1.185, 1.962, 0.169]
    g.band(iron, arm, -0.031, 0.06, 0.092, 0, 0.009, n, front)
    g.band(rubber, arm, 0.042, 0.089, 0.061, 0, 0.006, 8, front)
    if (!fine) continue
    socketHead(g, add(arm, [0, 0, 0.089]), Z, 0.021)
    circle(p, end, face, 0.158, 0.138, 7, 0.019, 0.175)
    socketHead(g, add(end, [s * 0.219, 0, 0]), face[0], 0.037)
    for (const t of sides) {
      const pos = add(lip, [0.079 * t, 0, 0.0375])
      socketHead(g, pos, Z, 0.014)
      weep(g, pos, [0.004, -0.031, 0], Z, 0.009, 486 + s + t)
      g.box(iron, [x, 0.234, t * 0.32], [0.141, 0.104, 0.196], 0.007)
      socketHead(g, [x, 0.286, t * 0.32], Y, 0.029)
    }
    const plinth: V = [s * 1.084, 0.412, -0.324]
    g.band(dark, plinth, -0.091, 0.086, 0.105, 0, 0.008, n, face)
    g.band(black, plinth, 0.066, 0.12, 0.051, 0, 0.008, n, face)
  }
}

function catchment(p: Plant) {
  const { g, fine, n } = p
  const c: V = [0, 1.69, -0.864]
  g.loft(
    black,
    [
      [0.874, 0.231, 0.194, 0.034],
      [1.319, 0.464, 0.144, 0.017],
      [1.448, 0.488, 0.163, 0.022],
      [2.468, 0.462, 0.193, 0.014],
      [2.553, 0.417, 0.181, 0.029],
    ],
    [0, 0, -0.846],
    vertical,
  )
  g.box(iron, add(c, [0, 0.179, -0.15]), [0.845, 1.163, 0.119], 0.021)
  vent(p, add(c, [0, 0.383, -0.219]), 0.691, 0.462, 11, dark, aft)
  const port: V = [0.183, 1.553, -1.064]
  g.band(dark, port, -0.067, 0.091, 0.183, 0, 0.013, n, aft)
  g.band(bright, port, 0.082, 0.131, 0.149, 0.103, 0.009, n, aft)
  g.band(water, port, 0.071, 0.12, 0.11, 0, 0.007, n, aft)
  const sump: V = [0, 0, -1.013]
  g.band(dark, sump, 0.281, 1.153, 0.118, 0, 0.014, n, up)
  g.band(black, sump, 0.237, 0.443, 0.173, 0, 0.013, n, up)
  g.band(steel, sump, 0.597, 0.728, 0.153, 0, 0.008, n, up)
  for (const s of sides) {
    const x = s * 0.276
    g.beam(iron, [s * 0.323, 0.74, -0.716], [0, 0.641, -1.016], 0.054, 0.067, 0.004)
    g.beam(dark, [x, 2.462, -0.686], [x, 2.628, -0.933], 0.061, 0.094, 0.008)
    if (fine) {
      const at: V = [x, 2.324, -1.081]
      g.box(iron, at, [0.145, 0.071, 0.08], 0.008)
      socketHead(g, add(at, [0, 0, -0.04]), aft[0], 0.018)
    }
  }
  conduit(
    p,
    [
      [-0.308, 1.46, -0.848],
      [-0.666, 1.382, -0.793],
      [-0.946, 1.21, -0.377],
      [-1.123, 1.199, -0.119],
    ],
    0.024,
    0.12,
  )
  if (!fine) return
  circle(p, port, aft, 0.131, 0.123, 7, 0.011)
  for (const h of [0.443, 0.937]) fitting(p, [0, h, -1.013], Y, 0.109)
  for (const s of sides) {
    const elbow: V = [s * 0.237, 1.153, -0.844]
    g.pipe(iron, elbow, add(elbow, [0, 0, -0.241]), 0.062, 17)
    g.band(black, elbow, 0.193, 0.273, 0.084, 0, 0.008, n, aft)
    socketHead(g, add(elbow, [0, 0, -0.273]), aft[0], 0.03)
  }
  const tray: V = [-0.201, 1.593, -1.048]
  g.box(dark, tray, [0.327, 0.271, 0.091], 0.008)
  g.box(ink, add(tray, [0, 0.042, -0.042]), [0.281, 0.11, 0.031], 0.006)
  for (let i = 0; i < 11; i++) {
    const pos = add(tray, [-0.119 + i * 0.024, 0.041, -0.06])
    g.box(i < 7 ? live : iron, pos, [0.014, 0.047, 0.006])
  }
  const sensor: V = [0.397, 2.536, -0.848]
  formedTube(
    g,
    iron,
    [sensor, [0.462, 2.762, -0.912], [0.27, 2.958, -0.923], [0.274, 3.293, -0.911]],
    0.034,
    0.072,
    11,
  )
  fitting(p, [0.275, 3.144, -0.916], Y, 0.047)
}

export function weir(p: Plant) {
  const { g, n, fine } = p
  curb(p)
  catchment(p)
  const backing: V = [0.934, 1.721, 0.88]
  g.box(iron, backing, [0.54, 0.063, 0.294], 0.009)
  g.box(black, add(backing, [0, 0.018, 0.12]), [0.424, 0.061, 0.096], 0.008)
  for (const s of sides) {
    g.beam(iron, [0.921 + 0.16 * s, 1.352, 0.832], [0.935 + 0.16 * s, 1.729, 0.764], 0.03, 0.047, 0.003)
    const c: V = [s * 1.197, 3.42, 0.026]
    g.band(black, c, -0.089, 0.008, 0.129, 0.061, 0.011, n, up)
    g.band(dark, c, 0.003, 0.125, 0.123, 0.063, 0.014, n, up)
    g.beam(iron, [s * 0.771, 3.293, 0.061], add(c, [0, 0.026, 0]), 0.066, 0.098, 0.009)
    if (fine) {
      const plate: V = [s * 1.196, 3.419, 0.154]
      g.box(black, plate, [0.179, 0.139, 0.053], 0.009)
      g.box(zinc, add(plate, [0, 0, 0.025]), [0.126, 0.071, 0.022], 0.005)
      for (const q of sides) socketHead(g, add(plate, [0.047 * q, 0, 0.036]), Z, 0.011)
    }
  }
  if (!fine) {
    // The approach mesh includes the side door, its hinge, the unsampled
    // pressure dial and both cylinder feeds.
    const c: V = [-0.785, 1.783, 0]
    g.band(dark, c, 0.409, 0.659, 0.346, 0, 0.022, 14, front)
    g.band(steel, c, 0.641, 0.707, 0.342, 0.254, 0.009, 14, front)
    g.band(black, c, 0.652, 0.731, 0.273, 0, 0.012, 14, front)
    g.band(water, c, 0.708, 0.742, 0.186, 0, 0.006, 14, front)
    formedTube(
      g,
      iron,
      [
        [-1.054, 1.768, 0.597],
        [-1.064, 1.768, 0.838],
        [-0.48, 1.768, 0.837],
        [-0.477, 1.768, 0.621],
      ],
      0.023,
      0.087,
      7,
    )
    g.box(black, [0.902, 1.503, 0.873], [0.237, 0.27, 0.117], 0.009)
    g.band(iron, [0.901, 1.553, 0.915], -0.04, 0.041, 0.132, 0, 0.009, 11, front)
    g.band(pale, [0.901, 1.553, 0.915], 0.026, 0.058, 0.103, 0, 0.009, 11, front)
    for (const s of sides) {
      const x = s * 1.196
      conduit(
        p,
        [
          [x, 2.211, 0.079],
          [x, 2.184, 0.286],
          [x, 1.63, 0.264],
          [x, 1.629, 0.048],
        ],
        0.024,
        0.074,
      )
      g.band(black, [x, 0, 0.026], 2.253, 2.453, 0.148, 0.114, 0.008, n, up)
    }
    return
  }
  const card: V = [0.931, 1.734, 1.047]
  g.box(ink, card, [0.255, 0.078, 0.033], 0.004)
  tag(p, add(card, [0, 0, 0.018]), 0.172, 'F-1')
  for (const s of sides) {
    const c = add(card, [0.105 * s, 0, 0.0165])
    socketHead(g, c, Z, 0.01)
  }
  scuff(g, [0.693, 1.702, 1.027], [0.807, 1.719, 1.027], Z, 0.005, 22)
  g.box(emergency, [0.925, 1.757, 0.778], [0.202, 0.059, 0.063], 0.005)
}
