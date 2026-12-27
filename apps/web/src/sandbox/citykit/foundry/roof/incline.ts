// Dust district. The larger traction drum stands over the car slot,
// while the short counterweight run turns round a low return pulley.
// An offset reduction drive puts the motor at deck level on the dry side.
import {
  add,
  along,
  cross,
  mul,
  sub,
  unit,
  X,
  Y,
  Z,
  type Axes,
  type V,
} from '../../../vessel/geometry.ts'
import { formedTube, metal } from '../../../port/metalwork.ts'
import {
  bezier,
  coordinate,
  forge,
  lateral,
  shade,
  sides,
  skin,
  socketHead,
  strand,
  tau,
  vertical,
} from '../form.ts'
import { cast } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  darkSteel,
  dial,
  fitting,
  hatch,
  ink,
  paper,
  stencil,
  strip,
  tag,
  wire,
  zinc,
} from './hardware.ts'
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
  ox,
  pale,
  trace,
  vent,
} from './field.ts'
import { black, bright, front, rubber, steel, up, type Plant } from './stock.ts'
import { grooves, reeve, spindle, wheel } from './reeving.ts'

const lacquer = metal.enamel(0x704236)
const ironwork = metal.carbon(0x453d39)
const graphite = metal.grit(0x383735)
const ballast = metal.grit(0x645649)
const oiled = metal.satin(0x716454)
const oxide = metal.grit(0x734f3f)
const wax = metal.cord(0x463e34)
const big = wheel(0.749, 2.09, 1)
const low = wheel(0.298, 0.698, -1)
const center = big.at

function turningGear(p: Plant) {
  const { g, fine, n } = p
  grooves(p, big)
  grooves(p, low)
  spindle(p, big, 1.396, 0.119)
  spindle(p, low, 0.764, 0.081)
  g.band(ironwork, low.at, -0.168, 0.171, 0.247, 0.097, 0.011, fine ? 31 : 12)
  g.band(darkSteel, low.at, -0.191, 0.191, 0.171, 0.098, 0.013, n)
  // Cast spokes split at the rim. Each fork bears on two distinct
  // pressure pads, narrower than the lead relief of the grooves.
  for (let j = 0; j < 6; j++) {
    const phi = (tau * j) / 6 + 0.174
    const r: V = [0, Math.cos(phi), Math.sin(phi)],
      t = cross(X, r)
    const ax: Axes = [r, t, X]
    forge(
      g,
      j === 4 ? oiled : lacquer,
      center,
      ax,
      [
        [0.159, 0.082, 0.128],
        [0.221, 0.082, 0.137],
        [0.287, 0.053, 0.089, 0.017],
        [0.402, 0.051, 0.097, 0.051],
        [0.531, 0.083, 0.126, 0.06],
        [0.581, 0.09, 0.141, 0.056],
      ],
      fine ? 14 : 6,
    )
    const shoe = coordinate(center, ax, 0.444, 0.056, 0)
    for (const s of sides) {
      const end = coordinate(center, ax, 0.575, 0.06 + s * 0.136, 0)
      g.beam(ironwork, shoe, end, 0.069, s < 0 ? 0.201 : 0.213, 0.008)
      g.band(steel, end, -0.134, 0.134, 0.057, 0, 0.009, n)
      if (!fine) continue
      for (const t of sides) {
        socketHead(g, add(end, [t * 0.134, 0, 0]), [t, 0, 0], 0.021)
        const a = add(shoe, [t * 0.093, 0, 0]),
          b = add(end, [t * 0.097, 0, 0])
        g.beam(iron, a, b, 0.021, 0.022, 0.003)
      }
    }
  }
  reeve(p, big, low)
}

function frame(p: Plant) {
  const { g, fine, n } = p
  const slope: V = [0, 0.342, -1.044]
  for (const s of sides) {
    const x = s * 0.491
    g.box(black, [x, 0.055, 0.015], [0.301, 0.11, 2.529], 0.014)
    g.loft(
      ironwork,
      [
        [-1.274, 0.16, 0.09, 0.02],
        [-1.074, 0.167, 0.108, 0.016],
        [0.65, 0.164, 0.097, 0.019],
        [1.275, 0.159, 0.082, 0.019],
      ],
      [x, 0.164, 0],
      front,
    )
    const summit = add(center, [x, 0, 0]),
      toe = add(slope, [x, 0, 0])
    const fore: V = [x, 0.212, 0.938]
    const gusset = add(summit, [0, -0.199, -0.145])
    const back = along(toe, gusset)
    g.loft(
      iron,
      [
        [-0.149, 0.136, 0.126, 0.014],
        [0.294, 0.092, 0.104, 0.009],
        [1.236, 0.066, 0.087, 0.011],
        [1.914, 0.093, 0.107, 0.011],
        [2.124, 0.126, 0.136, 0.017],
      ],
      toe,
      back,
    )
    g.beam(ironwork, fore, summit, 0.207, 0.183, 0.014)
    g.beam(oiled, add(fore, [0, 0.046, -0.122]), add(summit, [0, -0.077, -0.121]), 0.089, 0.111, 0.007)
    g.beam(soot, [x, 0.247, -0.186], add(summit, [0, 0.011, -0.026]), 0.069, 0.081, 0.006)
    g.beam(darkSteel, [x, 0.794, -0.659], [x, 0.933, 0.756], 0.084, 0.103, 0.007)
    g.box(soot, add(summit, [0, -0.122, 0]), [0.307, 0.319, 0.511], 0.031)
    g.box(ironwork, [x, 0.441, -0.789], [0.261, 0.469, 0.504], 0.026)
    g.box(iron, [x, 0.302, 0.912], [0.314, 0.179, 0.369], 0.017)
    g.box(iron, [x, 0.304, -1.041], [0.321, 0.194, 0.326], 0.021)
    if (!fine) continue
    for (const t of sides) {
      const pad: V = [x, 0.322, t * 0.963]
      g.box(bronze, pad, [0.369, 0.037, 0.232], 0.006)
      g.band(ink, add(pad, [0.126 * s, 0, 0.061 * t]), -0.021, 0.099, 0.044, 0, 0.008, n, up)
      socketHead(g, add(pad, [0.126 * s, 0.099, 0.061 * t]), Y, 0.027)
    }
    for (let j = 0; j < 5; j++) {
      const c = coordinate(toe, back, 0.588 + 0.234 * j, 0, 0.089 * s)
      g.band(soot, c, -0.068, 0.031, 0.041, 0, 0.007, n, facing(s))
      socketHead(g, add(c, [s * 0.031, 0, 0]), [s, 0, 0], 0.018)
    }
    const eye = add(summit, [0, 0.157, -0.018])
    g.box(oiled, eye, [0.287, 0.12, 0.334], 0.009)
    for (const t of sides) socketHead(g, add(eye, [0, 0.06, t * 0.123]), Y, 0.024)
  }
  cast(g, ballast, [1.26, 0.178, 0.343], front, 1.217, 0.356, 1.556, fine, {
    ties: [3, 1],
    batter: [0.109, 0.113],
    lot: 194,
  })
  for (const z of [-0.816, -0.167])
    g.beam(soot, [0.533, 0.183, z], [0.952, 0.309, z], 0.104, 0.133, 0.009)
  g.box(iron, [1.263, 0.362, -0.436], [1.089, 0.083, 1.374], 0.022)
  const footing: V = [-1.063, 0.144, 0.175]
  g.box(black, footing, [0.857, 0.288, 1.562], 0.026)
  for (const s of sides) {
    const bar: V = [-1.113, 0.253, 0.554 * s + 0.136]
    g.beam(iron, bar, [-0.561, 0.21, 0.554 * s + 0.136], 0.136, 0.162, 0.017)
  }
}
const bronze = metal.turned(0x8e6a4e)
const soot = metal.satin(0x4a4744)

export function incline(p: Plant) {
  turningGear(p)
  frame(p)
  reduction(p)
  cheek(p)
  brake(p)
  station(p)
  drySump(p)
}

// Offset power path. The small driving sprocket runs on a dedicated
// shaft, outboard of the return sheave. Pitch radii and tangent angles
// below also locate the two straight safety rails.
const fast: V = [1.238, 0.839, -0.673],
  slow: V = [1.238, 2.09, 0.344]
const LARGE = 0.446,
  SMALL = 0.186

function reduction(p: Plant) {
  const { g, n, fine } = p
  const u = unit(sub(slow, fast)),
    v = cross(X, u)
  const angle = Math.acos((SMALL - LARGE) / Math.hypot(...sub(slow, fast)))
  const ring: V[][] = []
  const count = fine ? 46 : 16
  function pulley(at: V, r: number, a: number, b: number) {
    const span = at === slow ? 0.124 : 0.09
    g.band(iron, at, -span, span, r - 0.012, 0.084, 0.012, fine ? 56 : 18)
    g.band(black, at, -0.168, 0.167, r * 0.648, 0, 0.009, n)
    g.band(castIron, at, 0.146, 0.189, r * 0.527, 0, 0.009, n)
    g.band(brass, at, 0.174, 0.222, r * 0.42, 0, 0.012, 8)
    for (const s of sides) {
      const ax = facing(s)
      g.band(soot, at, 0.081, 0.116, r + 0.025, r - 0.041, 0.004, fine ? 49 : 16, ax)
      g.band(steel, at, 0.108, 0.132, r + 0.014, r - 0.044, 0.006, fine ? 51 : 16, ax)
      if (fine) circle(p, at, ax, 0.132, r - 0.012, at === slow ? 16 : 8, 0.011, 0.068)
    }
    for (let i = 0; i <= count; i++) {
      const t = a + ((b - a) * i) / count
      const radial = add(mul(u, Math.cos(t)), mul(v, Math.sin(t)))
      const c = add(at, mul(radial, r))
      ring.push(
        [
          [-0.017, 0.078],
          [0.021, 0.074],
          [0.021, -0.074],
          [-0.017, -0.078],
        ].map(([d, x]) => add(add(c, mul(radial, d)), [x, 0, 0])),
      )
    }
    if (!fine) return
    circle(p, at, lateral, 0.189, 0.475 * r, 8, 0.013)
    socketHead(g, add(at, [0.222, 0, 0]), X, r * 0.188)
    for (let j = 0; j < (at === slow ? 16 : 9); j++) {
      const a = (tau * j) / (at === slow ? 16 : 9)
      const q = add(at, [0.13, 0.768 * r * Math.sin(a), 0.768 * r * Math.cos(a)])
      g.band(black, q, -0.026, 0.019, 0.047 * r, 0, 0.004, 6)
    }
  }
  pulley(slow, LARGE, -angle, angle)
  pulley(fast, SMALL, angle, tau - angle)
  ring.push(ring[0])
  // The larger arc and the two tangent runs share vertices, including
  // at the rear overlap. Four separate skins preserve the rolled edges.
  for (let k = 0; k < 4; k++)
    skin(
      g,
      ring.map((a) => [a[k], a[(k + 1) % 4]]),
      k === 1 ? wax : rubber,
    )
  const rollerPitch = Math.hypot(...sub(slow, fast))
  for (const s of sides) {
    const ray = add(mul(u, Math.cos(angle)), mul(v, s * Math.sin(angle)))
    const from = add(fast, mul(ray, SMALL)),
      to = add(slow, mul(ray, LARGE))
    const ax: Axes = [unit(sub(to, from)), ray, mul(X, s)]
    const a = add(from, mul(ray, 0.103)),
      b = add(to, mul(ray, 0.103))
    g.beam(s > 0 ? iron : graphite, a, b, 0.097, 0.312, 0.011)
    g.box(castIron, add(a, [-0.17, 0, 0]), [0.169, 0.259, 0.265], 0.019)
    g.box(castIron, add(b, [-0.17, 0, 0]), [0.172, 0.293, 0.26], 0.019)
    if (!fine) continue
    const axLength = Math.hypot(...sub(to, from))
    for (let i = 0; i < 18; i++) {
      const position = coordinate(from, ax, (axLength * (i + 0.56)) / 18, 0.019, 0)
      g.box(ironwork, position, [0.019, 0.019, 0.117], 0.003, ax)
    }
    g.beam(
      steel,
      coordinate(a, ax, 0.058, 0, s * 0.136),
      coordinate(b, ax, -0.053, 0, s * 0.136),
      0.067,
      0.097,
      0.008,
    )
    const stop = coordinate(a, ax, rollerPitch * 0.468, 0.011, s * 0.129)
    g.box(darkSteel, stop, [0.241, 0.153, 0.033], 0.006, ax)
    g.box(ox, add(stop, [0.017, 0, 0]), [0.177, 0.104, 0.028], 0.006, ax)
  }
  // The motor sits clear of the rope bearing axle and drives the belt
  // through the lower pulley. Staggered mesh protects the external fan.
  g.band(ironwork, fast, -0.426, 0.569, 0.104, 0, 0.012, n)
  g.band(iron, fast, 0.195, 0.293, 0.316, 0, 0.026, n)
  g.turn(
    lacquer,
    fast,
    [
      [0.261, 0.197],
      [0.278, 0.337],
      [0.331, 0.374],
      [0.529, 0.374],
      [0.589, 0.32],
      [0.619, 0.196],
      [0.623, 0],
    ],
    fine ? 39 : 13,
  )
  g.band(black, fast, 0.578, 0.631, 0.306, 0, 0.016, n)
  g.band(steel, fast, 0.613, 0.659, 0.289, 0.233, 0.009, n)
  g.box(iron, add(fast, [0.373, -0.419, 0]), [0.356, 0.134, 0.438], 0.013)
  g.beam(darkSteel, [0.823, 0.376, -0.626], [0.934, 0.819, -0.674], 0.117, 0.162, 0.011)
  g.band(ink, fast, -0.394, -0.273, 0.223, 0, 0.008, n)
  g.band(bright, fast, -0.423, -0.363, 0.128, 0, 0.009, n)
  if (!fine) return
  circle(p, fast, lateral, 0.659, 0.263, 10, 0.011)
  for (let i = 0; i < 13; i++) {
    const t = (tau * i) / 13
    const q = add(fast, [0.652, 0, 0])
    g.beam(
      iron,
      add(q, [0, 0.043 * Math.cos(t), 0.043 * Math.sin(t)]),
      add(q, [0, 0.248 * Math.cos(t + 0.196), 0.248 * Math.sin(t + 0.196)]),
      0.027,
      0.019,
      0.003,
    )
  }
  g.band(soot, fast, 0.62, 0.674, 0.068, 0, 0.009, n)
  for (let j = 0; j < 4; j++)
    g.band(iron, fast, 0.352 + j * 0.046, 0.373 + j * 0.046, 0.397, 0.331, 0.003, 34)
}

const castIron = metal.satin(0x625d57)

// Inclined back of the reducer takes torque through two bearing castings.
// The outer guard has an open sight gap between the two upper latches.
function cheek(p: Plant) {
  const { g, fine, n } = p
  const sole = add(fast, [-0.287, 0, 0]),
    head = add(slow, [-0.287, 0, 0])
  const a = along(sole, head),
    len = Math.hypot(...sub(sole, head))
  g.loft(
    ironwork,
    [
      [-0.372, 0.19, 0.127, 0.021],
      [0, 0.24, 0.112, 0.023],
      [0.387, 0.139, 0.093, 0.017],
      [len - 0.299, 0.221, 0.096, 0.015],
      [len - 0.108, 0.387, 0.112, 0.021],
      [len + 0.116, 0.396, 0.123, 0.03],
      [len + 0.339, 0.213, 0.136, 0.021],
    ],
    sole,
    a,
  )
  for (const c of [sole, head]) {
    g.band(ink, c, -0.161, 0.126, 0.246, 0, 0.019, n)
    g.band(iron, c, -0.238, -0.132, 0.231, 0, 0.009, n)
    g.band(steel, c, -0.277, -0.19, 0.149, 0, 0.009, n)
  }
  const t = along(fast, slow)
  const hot = add(slow, [0, 0, 0])
  g.turn(
    soot,
    hot,
    [
      [-0.232, 0.513],
      [-0.233, 0.571],
      [0.164, 0.572],
      [0.174, 0.514],
    ],
    fine ? 29 : 8,
    lateral,
    -0.831,
    1.033,
  )
  g.turn(
    lacquer,
    hot,
    [
      [-0.209, 0.56],
      [-0.209, 0.585],
      [0.103, 0.594],
      [0.103, 0.563],
    ],
    fine ? 26 : 8,
    lateral,
    -0.771,
    0.971,
  )
  for (const i of [-1, 1]) {
    const pivot: V = [0.987, 2.238, 0.344 + 0.427 * i]
    g.box(ironwork, pivot, [0.231, 0.286, 0.176], 0.027)
    g.beam(castIron, pivot, [0.966, 2.094, 0.344 + 0.193 * i], 0.119, 0.093, 0.011)
    if (!fine) continue
    const q = coordinate(sole, a, len - 0.183, 0.293 * i, 0.081)
    g.beam(oiled, add(pivot, [-0.127, 0, 0]), q, 0.044, 0.068, 0.007)
  }
  const feed = coordinate(fast, t, 0.619, 0.173, 0.239)
  g.box(soot, feed, [0.383, 0.257, 0.096], 0.017, t)
  vent(p, add(feed, [-0.056, 0, 0]), 0.253, 0.173, 6, iron, facing(-1))
  if (!fine) return
  for (const j of [-1, 0, 1]) {
    const q = 0.388 * j
    const v: V = [0, Math.cos(q), Math.sin(q)]
    const at = add(hot, mul(v, 0.587))
    g.box(darkSteel, at, [0.432, 0.074, 0.114], 0.006, [X, v, cross(X, v)])
    socketHead(g, add(at, [0.216, 0, 0]), X, 0.021)
  }
  g.beam(
    ash,
    coordinate(sole, a, 0.089, 0.09, 0.093),
    coordinate(sole, a, 1.294, 0.196, 0.094),
    0.038,
    0.041,
    0.005,
  )
  const contact: V = [1.565, 1.046, -0.425]
  g.box(black, contact, [0.173, 0.186, 0.161], 0.016)
  conduit(
    p,
    [
      contact,
      [1.558, 1.14, -0.214],
      [1.469, 0.806, -0.104],
      [1.321, 0.451, -0.117],
      [1.034, 0.378, -0.082],
    ],
    0.026,
    0.092,
  )
  // Spring-loaded slack adjuster on the guarded back of the drive.
  const pivot = coordinate(slow, t, -0.212, -0.392, 0.247)
  g.beam(iron, pivot, add(pivot, [0.29, 0, 0]), 0.042, 0.059, 0.009)
  g.band(iron, pivot, -0.043, 0.084, 0.091, 0, 0.009, n)
  g.beam(black, pivot, add(slow, [-0.22, -0.156, 0.194]), 0.083, 0.064, 0.006)
}

// Brake pack and manual override sit at the end of the high shaft.
// Bell crank and spring line can be removed without opening a rope slot.
function brake(p: Plant) {
  const { g, fine, n } = p
  const ax = facing(-1)
  g.band(darkSteel, center, 0.719, 1.337, 0.233, 0, 0.026, n, ax)
  g.band(steel, center, 0.886, 1.052, 0.504, 0, 0.018, fine ? 46 : 16, ax)
  g.band(ironwork, center, 1.042, 1.208, 0.412, 0, 0.018, n, ax)
  g.band(soot, center, 1.154, 1.231, 0.377, 0.221, 0.011, n, ax)
  g.band(bright, center, 1.198, 1.32, 0.279, 0, 0.016, n, ax)
  g.band(ink, center, 1.274, 1.476, 0.208, 0, 0.012, n, ax)
  g.band(lacquer, center, 1.452, 1.547, 0.137, 0, 0.012, 8, ax)
  g.band(steel, center, 1.511, 1.6, 0.083, 0, 0.009, n, ax)
  const stem: V = [-0.976, 0, -0.033]
  g.loft(
    ironwork,
    [
      [0.247, 0.173, 0.237, 0.019],
      [0.447, 0.213, 0.207, 0.016],
      [1.587, 0.102, 0.109, 0.012],
      [1.848, 0.176, 0.181, 0.016],
      [2.148, 0.173, 0.157, 0.011],
    ],
    stem,
    vertical,
  )
  g.beam(iron, [-1.155, 0.251, 0.817], [-1.027, 1.854, 0.109], 0.147, 0.166, 0.017)
  const c = add(stem, [0, 2.145, -0.063])
  g.box(soot, c, [0.468, 0.337, 0.238], 0.034)
  g.band(iron, c, -0.327, 0.315, 0.121, 0, 0.014, n)
  g.band(ox, c, -0.339, -0.216, 0.096, 0, 0.007, 8)
  g.box(black, [-0.975, 2.361, -0.111], [0.346, 0.261, 0.223], 0.017)
  const handle: V = [-0.957, 2.456, -0.113]
  g.pipe(steel, handle, [-1.16, 2.918, -0.114], 0.037, n)
  g.band(rubber, [-1.151, 2.917, -0.115], -0.146, 0.128, 0.039, 0, 0.005, n, front)
  const yoke: V = [-0.99, 1.464, 0.245]
  g.band(ink, yoke, -0.209, 0.184, 0.101, 0, 0.019, n, front)
  g.box(iron, yoke, [0.297, 0.228, 0.281], 0.019)
  // Spring seat is longitudinal to the open slot, under the brake disc.
  g.pipe(steel, [-0.985, 1.462, -0.338], [-0.981, 1.462, 0.214], 0.041, n)
  g.band(soot, [-0.981, 1.462, -0.343], -0.064, 0.041, 0.117, 0, 0.009, n, front)
  trace(p, [-0.983, 1.462, 0], front, -0.334, 0.467, 0.097, 8, 0.019, castIron)
  if (!fine) return
  circle(p, center, ax, 1.231, 0.328, 12, 0.019)
  circle(p, center, ax, 1.052, 0.461, 14, 0.018)
  socketHead(g, add(center, [-1.6, 0, 0]), ax[0], 0.038)
  socketHead(g, add(c, [-0.339, 0, 0]), ax[0], 0.041)
  for (let i = 0; i < 21; i++) {
    const t = (tau * i) / 21
    const v: V = [0, Math.cos(t), Math.sin(t)]
    const at = add(add(center, [-1.12, 0, 0]), mul(v, 0.405))
    g.box(zinc, at, [0.084, 0.028, 0.031], 0.004, [X, v, cross(X, v)])
  }
  // Cable-retained locking pin.
  const anchor = add(c, [-0.319, -0.103, 0])
  const path = bezier(
    anchor,
    [-1.491, 1.762, -0.132],
    [-1.126, 1.969, -0.28],
    [-1.055, 1.861, -0.142],
    23,
  )
  strand(g, wire, path, 0.011, 8)
  g.pipe(iron, add(anchor, [0, -0.041, 0]), add(anchor, [0, 0.079, 0]), 0.023, n)
  const cover: V = [-0.988, 1.463, -0.394]
  socketHead(g, cover, aft[0], 0.047)
  fitting(p, [-0.982, 1.46, 0.028], Z, 0.041)
}

function station(p: Plant) {
  const { g, fine, n } = p
  const base: V = [-1.368, 0, 0.646]
  g.loft(
    casing,
    [
      [0.225, 0.127, 0.178, 0.018],
      [0.398, 0.12, 0.193, 0.017],
      [1.111, 0.087, 0.141, 0.012, 0.059, -0.093],
      [1.331, 0.11, 0.146, 0.016, 0.062, -0.081],
    ],
    base,
    vertical,
  )
  const c: V = [-1.249, 1.129, 0.873]
  g.box(ironwork, c, [0.698, 0.678, 0.308], 0.037)
  g.box(oiled, add(c, [0, 0, 0.146]), [0.64, 0.58, 0.102], 0.016)
  g.box(ink, add(c, [0, 0.317, 0.046]), [0.777, 0.079, 0.484], 0.013)
  const monitor = add(c, [-0.122, 0.071, 0.186])
  g.band(black, monitor, -0.041, 0.039, 0.153, 0, 0.012, n, front)
  if (fine) dial(p, add(monitor, [0, 0, 0.051]), 0.133, 0.731)
  else g.band(pale, monitor, 0.011, 0.073, 0.121, 0, 0.009, n, front)
  const glass = add(c, [0.159, 0.075, 0.192])
  g.box(black, glass, [0.198, 0.167, 0.057], 0.009)
  g.box(p.glass, add(glass, [0, 0, 0.029]), [0.163, 0.127, 0.033], 0.009)
  if (!fine) g.box(live, add(glass, [0, 0, 0.047]), [0.113, 0.039, 0.006])
  for (let j = 0; j < 4; j++) {
    const a = add(c, [-0.214 + 0.119 * j, -0.162, 0.211])
    g.band(black, a, -0.037, 0.041, 0.051, 0, 0.007, n, front)
    g.band(j === 0 ? emergency : steel, a, 0.029, 0.069, 0.036, 0, 0.007, n, front)
  }
  conduit(
    p,
    [
      [-1.486, 0.85, 0.827],
      [-1.637, 0.768, 0.675],
      [-1.581, 0.629, 0.205],
      [-1.361, 0.243, 0.217],
    ],
    0.027,
    0.098,
  )
  conduit(
    p,
    [
      [-1.177, 1.137, 0.754],
      [-0.974, 1.161, 0.651],
      [-0.966, 1.241, 0.287],
      [-0.975, 1.446, 0.233],
    ],
    0.027,
    0.082,
  )
  const grit: V = [-0.96, 0.55, 0.792]
  g.band(soot, grit, -0.112, 0.127, 0.187, 0, 0.008, n, front)
  g.band(steel, grit, 0.101, 0.17, 0.141, 0, 0.012, n, front)
  g.band(lacquer, grit, 0.143, 0.192, 0.101, 0, 0.008, 8, front)
  g.beam(black, [-1.159, 0.348, 0.757], [-0.956, 0.537, 0.804], 0.111, 0.134, 0.007)
  if (!fine) return
  stencil(p, add(glass, [0, 0.018, 0.0455]), 'F-2', 0.052, live)
  for (let j = 0; j < 7; j++)
    strip(
      p,
      j < 5 ? paper : emergency,
      glass[0] - 0.059 + 0.019 * j,
      glass[1] - 0.031,
      glass[2] + 0.0455,
      0.012,
      0.016,
    )
  for (const s of sides)
    for (const t of sides) {
      const a = add(c, [0.29 * s, 0.237 * t, 0.197])
      socketHead(g, a, Z, 0.016)
      if (t > 0) weep(g, a, [0.003, -0.179, 0], Z, 0.016, 473 + s)
    }
  scuff(g, add(c, [-0.213, -0.246, 0.197]), add(c, [0.211, -0.241, 0.197]), Z, 0.006, 35)
  const tab = add(c, [0.117, -0.04, 0.198])
  g.box(black, tab, [0.274, 0.053, 0.017], 0.004)
  stencil(p, add(tab, [0, 0, 0.0085]), 'H-341', 0.031, paper)
  socketHead(g, add(grit, [0, 0, 0.192]), Z, 0.034)
  const side = facing(-1)
  vent(p, add(c, [-0.339, 0, 0]), 0.47, 0.217, 7, casing, side)
  weld(g, add(c, [-0.327, 0.307, 0.288]), add(c, [-0.165, 0.304, 0.288]), Z, 0.005, 52)
}

const casing = metal.satin(0x645c53)

// Return oil passes through two scrubbers before crossing the open bay.
// The cable tail sits in a bolted socket above the deck seal.
function drySump(p: Plant) {
  const { g, n, fine } = p
  const foot: V = [1.291, 0.408, -0.143]
  g.box(ironwork, foot, [0.457, 0.114, 0.396], 0.014)
  g.box(iron, add(foot, [0, 0.061, 0]), [0.404, 0.067, 0.317], 0.011)
  const pickup = add(foot, [0.182, 0.062, 0.008])
  g.band(darkSteel, pickup, -0.068, 0.074, 0.069, 0, 0.009, n, up)
  g.band(steel, pickup, 0.045, 0.111, 0.051, 0, 0.008, 6, up)
  const left: V = [1.687, 0.412, -0.008]
  g.box(coal, left, [0.189, 0.161, 0.319], 0.017)
  g.turn(
    ironwork,
    left,
    [
      [0.076, 0],
      [0.076, 0.112],
      [0.111, 0.146],
      [0.436, 0.143],
      [0.483, 0.112],
      [0.49, 0],
    ],
    n,
    up,
  )
  g.band(black, left, 0.418, 0.512, 0.159, 0, 0.013, n, up)
  g.band(steel, left, 0.487, 0.534, 0.117, 0, 0.006, n, up)
  g.band(brass, left, 0.514, 0.574, 0.057, 0, 0.005, 6, up)
  const elbow = add(left, [0, 0.54, 0])
  formedTube(
    g,
    bronze,
    [elbow, add(elbow, [0, 0.141, 0]), [1.594, 1.169, -0.219], [1.496, 1.016, -0.339]],
    0.024,
    0.061,
    fine ? 13 : 7,
  )
  const box = add(left, [0.006, 0.251, 0.141])
  if (fine) hatch(p, box, 0.217, 0.159, soot)
  else g.box(soot, box, [0.225, 0.167, 0.046], 0.007)
  // Countershaft oil catch, fall guard and maintenance marker.
  for (const s of sides) {
    const p0: V = [0.478 * s, 0.412, 0.939]
    const n0: V = [0.354 * s, 0.541, 1.077]
    g.beam(soot, p0, n0, 0.083, 0.096, 0.011)
    g.band(casing, n0, -0.038, 0.056, 0.076, 0, 0.009, n, front)
    g.pipe(iron, n0, [0.249 * s, 0.54, 1.07], 0.041, n)
    const socket: V = [0.232 * s, 0.54, 1.078]
    g.band(black, socket, -0.09, 0.092, 0.057, 0, 0.008, n, front)
    if (fine) socketHead(g, add(n0, [0, 0, 0.056]), Z, 0.018)
  }
  if (!fine) return
  tag(p, add(box, [0, 0, 0.029]), 0.154, 'F-4')
  for (const s of sides) {
    for (const t of sides) socketHead(g, add(foot, [s * 0.151, 0.0945, t * 0.126]), Y, 0.01)
    const at: V = [0.488 * s, 0.198, 1.274]
    g.box(black, at, [0.206, 0.102, 0.043], 0.006)
    g.box(oxide, add(at, [0, 0, 0.022]), [0.174, 0.084, 0.013], 0.004)
    tag(p, add(at, [0, 0, 0.033]), 0.131, s > 0 ? 'H-7' : 'H-8')
  }
  circle(p, left, up, 0.534, 0.092, 6, 0.012)
  for (let j = 0; j < 5; j++) {
    const h = 0.156 + j * 0.043
    g.band(shade(oiled, 0.87 + 0.096 * Math.sin(j)), left, h, h + 0.013, 0.148, 0.121, 0.003, n, up)
  }
  const brace: V = [1.151, 1.879, 0.679]
  g.band(ink, brace, -0.084, 0.083, 0.073, 0, 0.009, n, front)
  g.band(steel, brace, 0.056, 0.114, 0.041, 0, 0.007, 6, front)
  g.beam(castIron, brace, [0.966, 1.889, 0.512], 0.089, 0.093, 0.008)
  conduit(
    p,
    [
      [1.157, 1.857, 0.726],
      [1.208, 1.716, 0.801],
      [1.109, 0.998, 0.427],
      [1.14, 0.728, 0.139],
      [1.193, 0.476, -0.052],
    ],
    0.021,
    0.119,
    wax,
  )
  const seal: V = [-1.168, 1.853, 0.058]
  g.band(bronze, seal, -0.066, 0.043, 0.051, 0, 0.009, 6)
  g.beam(darkSteel, seal, [-1.063, 1.907, -0.033], 0.073, 0.097, 0.007)
  formedTube(
    g,
    iron,
    [
      seal,
      [-1.263, 1.81, 0.141],
      [-1.28, 1.418, 0.113],
      [-1.143, 0.914, 0.286],
      [-1.328, 0.447, 0.331],
      [-1.332, 0.443, 0.543],
    ],
    0.024,
    0.08,
    11,
  )
}
