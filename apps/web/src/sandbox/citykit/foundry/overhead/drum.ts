// Rain district. A lockable capstan and offset motor hang in a pair of
// forged cheek plates. The spooling hose pays out between solid cheeks.
// The drum axis, shaft bearing and cable pitch intentionally share a datum.
import { X, Y, Z, add, mul, sub, along, type Axes, type V, type Shell } from '../../../vessel/geometry'
import { metal, formedTube, milled } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import {
  bezier,
  carbon,
  front,
  lateral,
  mercury,
  seal,
  sides,
  socketHead,
  steel,
  strand,
  tau,
  vertical,
} from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import { contact, wetHead, shoe, chargeSeat, isolator } from './contact.ts'
import {
  aft,
  boltRing,
  bronze,
  charcoal,
  cloth,
  cold,
  dog,
  down,
  enamel,
  heat,
  ivory,
  joist,
  kingpin,
  left,
  lettering,
  loom,
  mill,
  nut,
  oxide,
  polar,
  primer,
  ram,
  sector,
  tar,
  zinc,
} from './hardware.ts'

const center: V = [-0.39, 4.549, -0.092]
const drumRadius = 0.557,
  cableRadius = 0.041
const exit: V = [center[0] + drumRadius, center[1], shoe[2]]
const guide: V = [shoe[0], 3.465, shoe[2]]
const bearing = (s: number): V => add(center, [0, 0, s * 0.574])
const axial = (s: number): Axes => (s > 0 ? front : aft)

// Open cast spider. The toes of each spoke land on the hoop. Each face
// leaves the helix and the inside of the far flange visible through five
// tapered openings. Hard-faced edges are split into repairable segments.
function spider(g: Shell, s: number, fine: boolean) {
  const axis = axial(s),
    n = fine ? 56 : 16
  const stock = s === 1 ? enamel : dog
  g.turn(
    stock,
    center,
    [
      [0.316, 0.592],
      [0.32, 0.689],
      [0.334, 0.726],
      [0.351, 0.739],
      [0.388, 0.739],
      [0.403, 0.722],
      [0.396, 0.654],
      [0.368, 0.61],
      [0.345, 0.587],
      [0.316, 0.592],
    ],
    n,
    axis,
  )
  g.turn(
    dog,
    center,
    [
      [0.303, 0.081],
      [0.303, 0.197],
      [0.32, 0.243],
      [0.348, 0.263],
      [0.373, 0.253],
      [0.414, 0.219],
      [0.432, 0.177],
      [0.441, 0.099],
      [0.411, 0.083],
      [0.303, 0.081],
    ],
    n,
    axis,
  )
  g.band(steel, center, 0.401, 0.444, 0.198, 0.114, 0.008, n, axis)
  const count = 5,
    phase = s > 0 ? 0.31 : -0.023
  for (let j = 0; j < count; j++) {
    const a = (tau * j) / count + phase
    const p = polar(center, axis, 0.351, a - 0.17, 0.188)
    const q = polar(center, axis, 0.367, a + 0.094, 0.668)
    const v = along(p, q)
    g.loft(
      stock,
      [
        [0, 0.04, 0.105, 0.014],
        [0.091, 0.05, 0.09, 0.016],
        [0.307, 0.036, 0.051, 0.01],
        [0.404, 0.034, 0.056, 0.011],
        [0.493, 0.029, 0.101, 0.012],
      ],
      p,
      v,
    )
    g.pipe(
      zinc,
      polar(center, axis, 0.38, a - 0.102, 0.244),
      polar(center, axis, 0.393, a + 0.086, 0.626),
      0.018,
      fine ? 12 : 6,
    )
    if (fine) {
      const start = a + 0.182,
        end = a + tau / count - 0.134
      sector(g, j === 3 ? primer : mill, center, axis, 0.379, 0.402, 0.709, 0.74, start, end, 12)
      for (const k of [-1, 1]) {
        const t = a + 0.088 + k * 0.093
        const u = polar(center, axis, 0.394, t, 0.674)
        socketHead(g, u, axis[0], 0.014, mill)
      }
      const line = polar(center, axis, 0.4, a + 0.078, 0.694)
      g.pipe(steel, line, add(line, mul(axis[0], 0.008)), 0.018, 8)
    }
  }
  if (!fine) return
  g.band(bronze, center, 0.31, 0.336, 0.727, 0.711, 0.002, 56, axis)
  g.band(charcoal, center, 0.436, 0.452, 0.163, 0.091, 0.002, 36, axis)
  boltRing(g, center, axis, 0.444, 0.18, 12, 0.011, 0.19)
  for (let k = 0; k < 30; k++) {
    const a = ((k + 0.24) * tau) / 30,
      b = a + tau / 75
    const p = polar(center, axis, 0.377, a, 0.736),
      q = polar(center, axis, 0.377, b, 0.736)
    g.beam(k % 5 ? zinc : heat, p, q, 0.019, 0.015, 0.003)
  }
}

function winding(g: Shell, fine: boolean) {
  const n = fine ? 44 : 14
  g.band(dog, center, -0.32, 0.32, 0.524, 0.472, 0.011, n, front)
  g.band(charcoal, center, -0.328, 0.328, 0.147, 0, 0.009, n, front)
  // The core is carried by two recessed webs. The stiffening ring stands
  // clear of the hose so six turns can leave the drum without snagging.
  for (const s of sides) {
    const axis = axial(s)
    g.band(carbon, center, 0.284, 0.313, 0.499, 0.126, 0.004, n, axis)
    g.band(zinc, center, 0.304, 0.327, 0.521, 0.466, 0.004, n, axis)
    spider(g, s, fine)
  }
  const turns = 6,
    steps = fine ? 52 : 17,
    start = shoe[2] - turns * 0.089
  const coil = Array.from({ length: turns * steps + 1 }, (_, j): V => {
    const a = (-tau * j) / steps
    return [
      center[0] + drumRadius * Math.cos(a),
      center[1] + drumRadius * Math.sin(a),
      start + (0.089 * j) / steps,
    ]
  })
  // Tangent downward at the last turn. The hose feeds a pair of bronze
  // rollers. It ends inside the upper strain relief of the plug.
  const feed = bezier(
    exit,
    [exit[0], 3.971, shoe[2]],
    [guide[0], 4.187, shoe[2]],
    guide,
    fine ? 31 : 11,
  )
  strand(g, loom, [...coil, ...feed.slice(1), [guide[0], 3.124, shoe[2]]], cableRadius, fine ? 14 : 6)
  // Keeper and hose-entry clamp. The cover strap is offset so the last
  // full turn does not touch the dead end of the coil.
  g.pipe(
    heat,
    [exit[0], exit[1] + 0.054, start],
    [exit[0], exit[1] - 0.016, start],
    0.048,
    fine ? 18 : 7,
  )
  g.pipe(dog, [0.077, exit[1] + 0.048, start], [exit[0], exit[1] + 0.048, start], 0.041, fine ? 12 : 7)
  if (!fine) return
  for (const i of [6, 7, 22]) {
    const a = feed[i - 1],
      b = feed[i + 1],
      ax = along(a, b)
    g.band(i === 7 ? primer : cloth, feed[i], -0.011, 0.011, 0.044, 0.036, 0.001, 18, ax)
  }
  // Longitudinal braid. Follow the outermost fibres around the reel,
  // including the transition from the shaft to the fairlead.
  const thread = coil.map((p, j): V => {
    const a = (-tau * j) / steps,
      b = (tau * j) / 17
    const radius = cableRadius * 0.982
    return [
      p[0] + radius * Math.cos(a) * Math.cos(b),
      p[1] + radius * Math.sin(a) * Math.cos(b),
      p[2] + radius * Math.sin(b),
    ]
  })
  strand(g, metal.cord(0x625547), thread, 0.0037, 5)
  const stripe = feed.map((p) => add(p, [0, 0, cableRadius * 0.954]))
  strand(g, cloth, stripe, 0.0044, 6)
}

function bearings(g: Shell, fine: boolean) {
  const n = fine ? 32 : 9
  g.band(mill, center, -0.716, 0.721, 0.102, 0, 0.012, n, front)
  for (const s of sides) {
    const axis = axial(s),
      b = bearing(s)
    const u: V = [-1.52, 5.505, b[2]]
    const v: V = [0.373, 5.49, b[2]]
    g.band(heat, center, 0.477, 0.544, 0.138, 0.091, 0.009, n, axis)
    g.band(charcoal, center, 0.519, 0.62, 0.183, 0.086, 0.012, n, axis)
    g.loft(
      enamel,
      [
        [0.506, 0.173, 0.175, 0.048],
        [0.532, 0.193, 0.19, 0.044],
        [0.64, 0.189, 0.19, 0.039],
        [0.682, 0.162, 0.175, 0.039],
      ],
      center,
      axis,
    )
    kingpin(g, add(b, [0, 0, s * 0.11]), axis, 0.144, fine)
    for (const [k, p] of [u, v].entries()) {
      const span = Math.hypot(...sub(p, b))
      const frame = along(b, p)
      g.loft(
        k ? dog : enamel,
        [
          [0, 0.046, 0.116, 0.014],
          [0.246, 0.055, 0.108, 0.013],
          [span - 0.243, 0.043, 0.064, 0.007],
          [span - 0.102, 0.055, 0.079, 0.011],
          [span, 0.049, 0.082, 0.01],
        ],
        b,
        frame,
      )
      kingpin(g, add(p, [0, 0, s * 0.079]), axis, 0.083, fine)
      g.beam(zinc, p, [p[0], 5.6, p[2]], 0.128, 0.143, 0.009)
      if (fine) {
        const from = add(b, mul(sub(p, b), 0.244)),
          to = add(b, mul(sub(p, b), 0.842))
        const side = mul(frame[2], s * 0.068)
        g.beam(steel, add(from, side), add(to, side), 0.013, 0.028)
        g.band(mill, b, 0.554 * span, 0.582 * span, 0.091, 0, 0.005, 12, frame)
      }
    }
    if (fine) {
      for (const x of [-0.133, 0.133])
        for (const y of [-0.118, 0.118]) nut(g, add(b, [x, y, 0.108 * s]), axis, 0.018, true, zinc)
      // Lock the expander screw in a fixed socket below the hub.
      g.pipe(heat, add(b, [0, -0.214, 0]), add(b, [0, -0.152, 0]), 0.036, 14)
      nut(g, add(b, [0, -0.214, 0]), down, 0.023, true)
    }
  }
}

export function marine(g: Shell, fine: boolean) {
  contact(g, fine)
  wetHead(g, fine)
  winding(g, fine)
  bearings(g, fine)
  bridge(g, fine)
  drive(g, fine)
  fairlead(g, fine)
  park(g, fine)
}

function bridge(g: Shell, fine: boolean) {
  for (const s of sides) {
    const seat = chargeSeat(s)
    isolator(g, s, fine)
    const x = seat[0]
    joist(g, dog, [x, 5.582, -0.793], [x, 5.582, 0.622], 0.181, 0.236, 0.026)
    if (fine)
      for (const t of sides) {
        const z = bearing(t)[2]
        g.box(zinc, [x, 5.68, z], [0.266, 0.035, 0.238], 0.006)
        for (const i of sides)
          for (const j of sides) nut(g, [x + i * 0.088, 5.6975, z + j * 0.061], vertical, 0.021, true)
      }
  }
  for (const s of sides) {
    const z = bearing(s)[2]
    joist(g, enamel, [-1.577, 5.539, z], [1.624, 5.539, z], 0.137, 0.114, 0.019)
    if (fine) {
      for (const x of [-1.011, -0.431, 0.102, 0.717, 1.291]) {
        g.box(zinc, [x, 5.54, z], [0.032, 0.129, 0.107], 0.003)
        if (s > 0) weld(g, [x - 0.015, 5.503, z + 0.0535], [x - 0.015, 5.577, z + 0.0535], Z, 0.0037)
      }
    }
  }
  // Oblique tie in the upper plane, tying off against the rear girder.
  g.beam(zinc, [-1.488, 5.579, -0.506], [0.413, 5.57, 0.49], 0.038, 0.064, 0.006)
  g.beam(dog, [0.451, 5.565, 0.488], [1.508, 5.577, -0.544], 0.048, 0.07, 0.005)
  if (!fine) return
  // Feed from a recessed roof connection to a lockable wet contactor.
  const box: V = [0.081, 5.476, 0.551]
  milled(g, charcoal, box, 0.517, 0.291, 0.119, 0.016, 0.004, 4)
  milled(g, primer, add(box, [0, 0, 0.059]), 0.469, 0.256, 0.042, 0.011, 0.003, 4)
  const plate = add(box, [0.032, 0.007, 0.081])
  g.box(dog, plate, [0.312, 0.171, 0.01], 0.003)
  stamp(g, 'L21', add(plate, [0, 0, 0.005]), 0.112, lettering, X, Y, 0.0014)
  for (const s of sides)
    for (const t of sides) socketHead(g, add(box, [s * 0.207, t * 0.101, 0.08]), Z, 0.011)
  for (let k = 0; k < 3; k++) {
    const y = box[1] - 0.048 + 0.045 * k
    g.band(charcoal, [-0.096, y, 0], 0.613, 0.653, 0.019, 0, 0.002, 16, front)
    g.band(k === 2 ? cold : mercury, [-0.096, y, 0], 0.648, 0.656, 0.014, 0, 0.003, 16, front)
  }
  weep(g, [-0.126, 5.578, 0.631], [0.015, -0.195, 0], Z, 0.019)
  scuff(g, [0.203, 5.379, 0.631], [0.289, 5.373, 0.631], Z, 0.0031)
  const path: V[] = [
    [-1.54, 5.678, -0.056],
    [-1.54, 5.725, 0.378],
    [-0.661, 5.734, 0.378],
    [0.028, 5.633, 0.37],
    [0.028, 5.527, 0.552],
  ]
  formedTube(g, loom, path, 0.026, 0.094, 12)
  for (const x of [-1.2, -0.814]) {
    g.box(steel, [x, 5.637, 0.366], [0.049, 0.197, 0.045], 0.004)
    g.box(charcoal, [x, 5.668, 0.433], [0.039, 0.124, 0.153], 0.004)
  }
}

function drive(g: Shell, fine: boolean) {
  // Eccentric reduction box drives the rear axle through an oil bath.
  const box: V = [-1.031, 4.06, -0.556]
  const n = fine ? 28 : 10
  g.loft(
    enamel,
    [
      [-0.221, 0.121, 0.133, 0.035],
      [-0.175, 0.196, 0.176, 0.049],
      [0.084, 0.202, 0.181, 0.058],
      [0.236, 0.119, 0.136, 0.022],
    ],
    box,
    lateral,
  )
  const elbow = add(box, [0.095, 0.067, -0.01])
  const axle = bearing(-1)
  const d = Math.hypot(...sub(axle, elbow))
  g.loft(
    dog,
    [
      [0, 0.147, 0.111, 0.022],
      [0.296, 0.119, 0.092, 0.013],
      [d - 0.134, 0.141, 0.086, 0.026],
      [d, 0.165, 0.081, 0.011],
    ],
    elbow,
    along(elbow, axle),
  )
  const motor: V = add(box, [-0.192, 0, 0])
  g.band(zinc, motor, -0.016, 0.062, 0.181, 0, 0.012, n, left)
  g.band(charcoal, motor, 0.045, 0.366, 0.145, 0, 0.013, n, left)
  g.turn(
    dog,
    motor,
    [
      [0.31, 0.131],
      [0.33, 0.168],
      [0.36, 0.169],
      [0.427, 0.139],
      [0.445, 0.118],
      [0.445, 0],
    ],
    n,
    left,
  )
  const ribs = fine ? 22 : 8
  for (let k = 0; k < ribs; k++) {
    const a = ((k + 0.131) * tau) / ribs
    const u = polar(motor, left, 0.046, a, 0.151),
      v = polar(motor, left, 0.328, a, 0.151)
    g.beam(k % 6 ? zinc : enamel, u, v, 0.026, 0.022, 0.004)
  }
  // Lug behind the motor unloads the seal and resists start-up torque.
  ram(g, [-1.538, 5.517, -0.669], [-1.301, 4.205, -0.626], 0.047, zinc, fine)
  g.beam(enamel, [-1.445, 4.192, -0.61], [-1.192, 4.196, -0.61], 0.074, 0.116, 0.013)
  if (!fine) return
  const fan: V = add(motor, [-0.445, 0, 0])
  g.band(carbon, fan, -0.016, 0.011, 0.113, 0, 0.006, 24, left)
  g.band(mill, fan, 0.007, 0.019, 0.111, 0.095, 0.003, 24, left)
  for (let k = -5; k <= 5; k++) {
    const y = 0.017 * k,
      z = Math.sqrt(0.0107 - y * y)
    g.pipe(zinc, add(fan, [-0.014, y, -z]), add(fan, [-0.014, y, z]), 0.005, 6)
  }
  g.box(zinc, add(box, [-0.066, 0.184, -0.03]), [0.166, 0.124, 0.14], 0.013)
  formedTube(
    g,
    tar,
    [
      [-1.087, 4.24, -0.59],
      [-1.235, 4.31, -0.742],
      [-1.482, 5.46, -0.704],
    ],
    0.024,
    0.1,
    10,
  )
  for (const s of sides) {
    const p = add(box, [0.007, 0.091 * s, -0.143])
    g.pipe(steel, p, add(p, [0, 0, -0.067]), 0.036, 16)
    nut(g, add(p, [0, 0, -0.067]), aft, 0.026, true)
  }
  g.band(heat, box, 0.16, 0.208, 0.058, 0, 0.004, 18, down)
  nut(g, add(box, [0, -0.208, 0]), down, 0.039, true)
}

function fairlead(g: Shell, fine: boolean) {
  // The two rollers oppose each other across an 88 mm opening. Leave
  // the centreline and a 3 mm radial tolerance clear around the jacket.
  const n = fine ? 22 : 8
  for (const s of sides) {
    const axle: V = add(guide, [s * 0.137, 0, 0])
    g.turn(
      bronze,
      axle,
      [
        [-0.123, 0],
        [-0.123, 0.09],
        [-0.108, 0.102],
        [-0.086, 0.102],
        [-0.038, 0.094],
        [0, 0.09],
        [0.038, 0.094],
        [0.086, 0.102],
        [0.108, 0.102],
        [0.123, 0.09],
        [0.123, 0],
      ],
      n,
      front,
    )
    g.band(zinc, axle, -0.194, 0.194, 0.031, 0, 0.003, n, front)
    const cheek = add(guide, [0, 0, 0.15 * s])
    g.loft(
      dog,
      [
        [-0.224, 0.051, 0.022, 0.007],
        [-0.18, 0.086, 0.027, 0.008],
        [0.164, 0.088, 0.028, 0.008],
        [0.254, 0.071, 0.022, 0.008],
        [0.301, 0.031, 0.022, 0.007],
      ],
      cheek,
      lateral,
    )
    for (const q of sides)
      kingpin(g, add(cheek, [q * 0.137, 0, 0.032 * s]), axial(s), 0.055, fine, primer)
    // A pair of skew links carries the cradle from an asymmetric
    // cantilever. No bearing load is taken by the cable or its boot.
    const a = add(cheek, [0.237, 0.008, 0]),
      b: V = [1.496, 5.482, bearing(s)[2]]
    const run = Math.hypot(...sub(b, a))
    const v = along(a, b)
    g.loft(
      enamel,
      [
        [0, 0.046, 0.032, 0.007],
        [0.107, 0.066, 0.037, 0.01],
        [0.34 * run, 0.053, 0.029, 0.01],
        [run - 0.27, 0.055, 0.04, 0.009],
        [run - 0.029, 0.091, 0.046, 0.011],
        [run, 0.063, 0.047, 0.011],
      ],
      a,
      v,
    )
    if (fine) {
      const lower = add(a, mul(sub(b, a), 0.103)),
        upper = add(a, mul(sub(b, a), 0.764))
      const offset = mul(v[1], 0.044)
      g.beam(steel, add(lower, offset), add(upper, offset), 0.03, 0.033, 0.006)
      for (const j of [0.136, 0.324, 0.652]) {
        g.band(j === 0.136 ? primer : dog, a, j * run, j * run + 0.044, 0.074, 0.046, 0.004, 12, v)
      }
    }
  }
  const elbow: V = [1.019, 3.47, 0.176]
  g.band(carbon, elbow, -0.238, 0.216, 0.061, 0, 0.004, n, front)
  ram(g, [1.526, 5.5, -0.633], [1.021, 3.471, -0.038], 0.053, zinc, fine)
  // Oil reservoir and pressure switch protected by a serrated cover.
  const oil: V = [1.329, 4.479, 0.43]
  g.loft(
    charcoal,
    [
      [-0.203, 0.118, 0.066, 0.012],
      [-0.129, 0.154, 0.109, 0.016],
      [0.109, 0.161, 0.114, 0.013],
      [0.169, 0.12, 0.082, 0.009],
    ],
    oil,
    vertical,
  )
  g.box(primer, add(oil, [0, 0, 0.118]), [0.252, 0.247, 0.064], 0.008)
  if (!fine) return
  for (const s of sides) {
    for (const h of sides) socketHead(g, add(oil, [s * 0.101, h * 0.097, 0.15]), Z, 0.012)
    g.band(dog, add(oil, [0.04 * s, 0.131, 0]), -0.036, 0.095, 0.029, 0, 0.006, 12, vertical)
    nut(g, add(oil, [0.04 * s, 0.226, 0]), vertical, 0.022, true)
  }
  g.box(seal, add(oil, [0.017, 0, 0.15]), [0.143, 0.169, 0.019], 0.008)
  for (let i = 0; i < 6; i++) {
    const y = -0.061 + i * 0.025
    g.beam(zinc, add(oil, [-0.036, y, 0.159]), add(oil, [0.078, y + 0.006, 0.163]), 0.018, 0.011, 0.003)
  }
  formedTube(
    g,
    heat,
    [
      [1.329, 4.288, 0.459],
      [1.335, 4.095, 0.442],
      [1.065, 3.496, 0.386],
      [1.009, 3.47, 0.32],
    ],
    0.013,
    0.064,
    9,
  )
  weep(g, add(oil, [-0.099, 0.08, 0.15]), [0.011, -0.116, 0], Z, 0.018)
}

// The parking brake is fixed to the near yoke. The two lined jaws
// straddle the rim, separate from the hub, leaving the exit quadrant free.
function park(g: Shell, fine: boolean) {
  const bracket: V = [-1.191, 4.657, 0.309]
  const arm: V = [-1.067, 5.135, 0.487]
  g.beam(dog, arm, add(bracket, [-0.059, 0.046, 0.112]), 0.116, 0.099, 0.013)
  g.box(charcoal, arm, [0.19, 0.12, 0.158], 0.016)
  g.box(carbon, bracket, [0.123, 0.216, 0.328], 0.015)
  const cheek: V = add(bracket, [0.064, 0.015, 0.121])
  g.loft(
    primer,
    [
      [-0.042, 0.145, 0.127, 0.031],
      [-0.013, 0.155, 0.146, 0.032],
      [0.044, 0.151, 0.144, 0.033],
      [0.067, 0.142, 0.126, 0.022],
    ],
    cheek,
    front,
  )
  g.box(oxide, add(bracket, [0.095, 0.007, -0.119]), [0.139, 0.222, 0.086], 0.017)
  const jaw: V = add(bracket, [0.115, 0.013, 0.021])
  g.band(carbon, jaw, -0.02, 0.097, 0.096, 0, 0.007, fine ? 24 : 9, front)
  g.band(heat, add(jaw, [0, 0, -0.104]), -0.063, 0.012, 0.079, 0, 0.006, fine ? 16 : 7, front)
  const brake = add(cheek, [0.038, 0, 0.064])
  kingpin(g, brake, front, 0.09, fine, dog)
  g.pipe(zinc, add(bracket, [-0.088, 0, 0]), add(bracket, [0.039, 0, 0]), 0.047, fine ? 18 : 6)
  if (!fine) return
  nut(g, add(bracket, [-0.088, 0, 0]), left, 0.029, true)
  nut(g, add(arm, [0, 0, 0.079]), front, 0.037, true)
  for (const s of sides) {
    socketHead(g, add(cheek, [-0.102, 0.092 * s, 0.067]), Z, 0.015)
    g.band(mill, add(cheek, [-0.063, s * 0.122, 0]), -0.03, 0.063, 0.022, 0, 0.003, 14, vertical)
  }
  weep(g, add(cheek, [-0.107, 0.084, 0.067]), [0.009, -0.147, 0], Z, 0.048, 88)
  const elbow: V = [-1.19, 4.801, 0.423]
  formedTube(
    g,
    heat,
    [elbow, [-1.194, 4.928, 0.42], [-1.277, 5.132, 0.445], [-1.278, 5.514, 0.478]],
    0.014,
    0.061,
    9,
  )
  formedTube(
    g,
    loom,
    [
      [-1.196, 4.763, 0.246],
      [-1.263, 4.936, 0.222],
      [-1.315, 5.129, 0.215],
      [-1.319, 5.392, 0.278],
      [-1.392, 5.5, 0.461],
    ],
    0.019,
    0.063,
    9,
  )
  // Replaceable abrasion shroud over the return side of the drum.
  const g0 = 2.972,
    g1 = 4.458
  sector(g, metal.grit(0x4e4e48), center, front, 0.217, 0.473, 0.791, 0.809, g0, g1, 27)
  for (const d of [0.214, 0.446]) {
    sector(g, enamel, center, front, d, d + 0.032, 0.767, 0.817, g0 + 0.017, g1 - 0.017, 29)
  }
  for (const a of [3.087, 3.36, 3.63, 3.9, 4.17, 4.389]) {
    const p = polar(center, front, 0.45, a, 0.792)
    socketHead(g, add(p, [0, 0, 0.028]), Z, 0.013)
    g.beam(
      zinc,
      polar(center, front, 0.241, a, 0.806),
      polar(center, front, 0.458, a, 0.806),
      0.031,
      0.027,
      0.004,
    )
  }
  g.beam(dog, polar(center, front, 0.458, 4.377, 0.803), [-0.527, 4.463, 0.435], 0.042, 0.034, 0.007)
  for (let j = 0; j < 4; j++)
    sector(
      g,
      j === 3 ? ivory : primer,
      center,
      front,
      0.236,
      0.442,
      0.806,
      0.812,
      3.259 + j * 0.124,
      3.318 + j * 0.124,
      3,
    )
}
