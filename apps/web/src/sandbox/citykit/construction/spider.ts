// Marine glazing manipulator. A narrow belly and four independent
// knee jacks let the machine straddle wet drainage slots on a ramp.
import { add, cross, mul, unit, X, Y, type Axes, type V } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { stamp } from '../civic/joinery.ts'
import { sides, socketHead, tau } from '../foundry/form.ts'
import { scuff, weld, weep } from '../foundry/wear.ts'
import {
  aft,
  amber,
  ash,
  at,
  black,
  boot,
  bronze,
  chalk,
  cheek,
  chrome,
  cold,
  cylinder,
  dist,
  hatch,
  hose,
  iron,
  lerp,
  line,
  nickel,
  nose,
  oxide,
  ready,
  red,
  side,
  stripe,
  transverse,
  trunnion,
  up,
  zinc,
  type Rig,
} from './fabrication.ts'
import { vacuum } from './seal.ts'

const hub: V = [0, 0, -0.639]
const heel: V = [0, 1.121, -0.54]
const shoulder: V = [0, 3.071, 0.206]
const wrist: V = [0, 2.18, 1.668]

function jack(m: Rig, p: V, c: V, ax: Axes) {
  const { g, paint, fine, round } = m
  // Ball seat, annular replaceable tread and two opposing lifting ears.
  g.turn(
    boot,
    p,
    [
      [0, 0],
      [0, 0.277],
      [0.007, 0.297],
      [0.037, 0.301],
      [0.048, 0.282],
      [0.048, 0],
    ],
    round,
    up,
  )
  g.turn(
    iron,
    p,
    [
      [0.035, 0.076],
      [0.035, 0.292],
      [0.048, 0.295],
      [0.071, 0.289],
      [0.081, 0.238],
      [0.094, 0.182],
      [0.137, 0.138],
      [0.15, 0.118],
      [0.149, 0],
    ],
    round,
    up,
  )
  g.band(zinc, p, 0.14, 0.193, 0.124, 0, 0.014, round, up)
  g.band(chrome, p, 0.163, 0.399, 0.068, 0, 0, round, up)
  g.band(paint, p, 0.316, 0.68, 0.111, 0, 0.009, round, up)
  g.band(black, p, 0.299, 0.346, 0.119, 0, 0.005, round, up)
  g.band(iron, p, 0.633, 0.713, 0.118, 0, 0.01, round, up)
  g.band(stripe, p, 0.689, 0.727, 0.091, 0, 0.01, fine ? 16 : 6, up)
  trunnion(m, c, ax, 0.094, 0.163, paint)
  if (!fine) return
  g.band(nickel, p, 0.712, 0.744, 0.068, 0, 0.006, 12, up)
  socketHead(g, add(p, [0, 0.744, 0]), Y, 0.032)
  g.band(boot, p, 0.157, 0.184, 0.126, 0.112, 0.005, round, up)
  g.band(iron, p, 0.27, 0.316, 0.083, 0.059, 0.004, round, up)
  for (let k = 0; k < 8; k++) {
    const t = (tau * (k + 0.25)) / 8
    const n: V = [Math.sin(t), 0, Math.cos(t)]
    const a = add(add(p, mul(n, 0.237)), [0, 0.081, 0])
    g.band(oxide, a, -0.007, 0.002, 0.024, 0, 0.001, 12, up)
    g.band(nickel, a, 0.001, 0.013, 0.017, 0, 0.002, 6, up)
    const point = (r: number, h: number) => add(add(p, mul(n, r)), [0, h, 0])
    g.beam(iron, point(0.19, 0.087), point(0.133, 0.14), 0.009, 0.023, 0.003)
  }
  for (const s of sides) {
    const q = at(p, ax, s * 0.244, 0.071, 0)
    formedTube(
      g,
      zinc,
      [
        at(q, ax, 0, 0, -0.057),
        at(q, ax, 0, 0.059, -0.057),
        at(q, ax, 0, 0.059, 0.057),
        at(q, ax, 0, 0, 0.057),
      ],
      0.015,
      0.028,
      8,
    )
  }
  const a: V = at(c, ax, 0, 0.117, -0.077)
  g.pipe(iron, a, at(c, ax, 0, 0.117, -0.122), 0.032, 9)
  g.pipe(bronze, at(c, ax, 0, 0.117, -0.101), at(c, ax, 0, 0.117, -0.151), 0.023, 6)
}

function leg(m: Rig, s: number, q: number) {
  const { g, paint, fine, trim } = m
  const p: V = [s * 1.627, 0, q > 0 ? 0.86 : -2.063]
  const a: V = add(hub, [s * 0.389, 0.537, q * 0.311])
  const tip: V = add(p, [0, 0.487, 0])
  const t = unit([tip[0] - a[0], 0, tip[2] - a[2]])
  const hinge = unit(cross(Y, t))
  const axis: Axes = [hinge, Y, t]
  const knee = add(lerp(a, tip, 0.5), [0, 0.312, 0])
  jack(m, p, tip, axis)
  trunnion(m, a, axis, 0.153, 0.183, trim)
  trunnion(m, knee, axis, 0.128, 0.188, trim)
  const bottom = at(a, axis, 0, -0.146, 0.189)
  const guide = lerp(knee, tip, 0.604)
  cylinder(m, bottom, guide, 0.062, iron)
  trunnion(m, guide, axis, 0.066, 0.154, iron)
  g.beam(iron, at(a, axis, 0, 0.016, 0), bottom, 0.081, 0.124)
  for (const h of sides) {
    const root = at(a, axis, 0.126 * h, 0, 0),
      center = at(knee, axis, 0.126 * h, 0, 0)
    const arm = cheek(root, center, hinge),
      span = dist(root, center)
    g.loft(
      paint,
      [
        [0, 0.044, 0.089, 0.012],
        [0.112, 0.043, 0.139, 0.016],
        [0.471 * span, 0.032, 0.128, 0.011, 0, -0.017],
        [span - 0.118, 0.04, 0.114, 0.013],
        [span, 0.039, 0.075, 0.011],
      ],
      root,
      arm,
    )
    const b = add(knee, mul(hinge, h * 0.093)),
      end = add(tip, mul(hinge, h * 0.093))
    const endAxis = cheek(b, end, hinge),
      l = dist(b, end)
    g.loft(
      iron,
      [
        [0, 0.036, 0.091, 0.007],
        [0.124, 0.038, 0.102, 0.008],
        [l - 0.082, 0.03, 0.079, 0.006],
        [l, 0.031, 0.063, 0.008],
      ],
      b,
      endAxis,
    )
    if (!fine) continue
    // Bearing race seal, dark steel stiffener, wear insert and hinge bolt.
    const rib = (u: number, r: number) => at(root, arm, span * u, h * 0.031, r)
    g.beam(m.trim, rib(0.191, -0.064), rib(0.728, -0.053), 0.027, 0.047, 0.003)
    g.beam(zinc, rib(0.166, 0.068), rib(0.684, 0.044), 0.018, 0.027, 0.004)
    const bandPoint = (u: number, r: number) => at(b, endAxis, l * u, h * 0.038, r)
    g.beam(black, bandPoint(0.209, 0), bandPoint(0.778, 0.015), 0.026, 0.079, 0.003)
    for (const k of [0.258, 0.42, 0.564, 0.722]) {
      const u = bandPoint(k, (k - 0.209) * 0.028)
      g.pipe(k < 0.3 ? stripe : zinc, u, add(u, mul(hinge, h * 0.025)), 0.019, 6)
    }
    const start = at(a, axis, h * 0.148, 0.094, -0.043)
    const bend = at(knee, axis, h * 0.127, 0.086, 0)
    const stop = at(tip, axis, h * 0.06, 0.107, -0.108)
    const stock = h === 1 ? cold : line
    hose(
      m,
      start,
      at(start, axis, 0.069 * h, 0.16, 0.21),
      at(bend, axis, 0.031 * h, 0.061, -0.327),
      bend,
      0.015,
      stock,
    )
    hose(m, bend, at(bend, axis, 0, 0.137, 0.211), at(stop, axis, 0, 0.093, -0.199), stop, 0.015, stock)
    g.pipe(zinc, stop, at(tip, axis, 0, 0.11, -0.098), 0.023, 10)
  }
  if (fine) {
    const brace = at(knee, axis, 0, -0.038, -0.16)
    g.pipe(zinc, at(brace, axis, -0.136, 0, 0), at(brace, axis, 0.136, 0, 0), 0.038, 12)
    const y = knee[1] + 0.118
    g.band(black, [knee[0], y, knee[2]], -0.009, 0.056, 0.073, 0, 0.008, 16, up)
    g.band(amber, [knee[0], y, knee[2]], 0.051, 0.072, 0.047, 0, 0.004, 12, up)
  }
}

function platform(m: Rig) {
  const { g, paint, fine, big } = m
  for (const s of sides) for (const q of sides) leg(m, s, q)
  g.loft(
    iron,
    [
      [0.282, 0.378, 0.41, 0.106],
      [0.337, 0.49, 0.526, 0.183],
      [0.443, 0.59, 0.605, 0.179],
      [0.616, 0.582, 0.605, 0.172],
      [0.688, 0.519, 0.54, 0.128],
    ],
    hub,
    up,
  )
  g.band(black, hub, 0.636, 0.725, 0.544, 0, 0.017, big, up)
  g.band(paint, hub, 0.715, 0.798, 0.556, 0, 0.009, big, up)
  g.band(nickel, hub, 0.757, 0.82, 0.531, 0.457, 0.004, big, up)
  g.band(iron, hub, 0.802, 0.906, 0.49, 0, 0.016, big, up)
  if (!fine) return
  for (let i = 0; i < 28; i++) {
    const a = (tau * i) / 28
    const p = add(hub, [0.512 * Math.sin(a), 0.82, 0.512 * Math.cos(a)])
    g.band(black, p, -0.008, 0.005, 0.019, 0, 0.001, 9, up)
    g.band(i % 7 ? nickel : stripe, p, 0.003, 0.015, 0.015, 0, 0.002, 6, up)
  }
  for (const s of sides) {
    const f = side(s),
      p = add(hub, [0.604 * s, 0.499, 0])
    hatch(m, p, f, 0.426, 0.182, paint, s === 1 ? 'R12' : '', s + 57)
    g.pipe(zinc, at(p, f, -0.041, -0.147, 0.137), at(p, f, 0.056, -0.147, 0.137), 0.033, 12)
    socketHead(g, at(p, f, 0.056, -0.147, 0.137), f[0], 0.014)
  }
  g.turn(
    black,
    hub,
    [
      [0.826, 0.484],
      [0.841, 0.502],
      [0.855, 0.49],
    ],
    big,
    up,
  )
}

function power(m: Rig) {
  const { g, paint, trim, fine, n, round } = m
  g.loft(
    iron,
    [
      [-1.865, 0.478, 0.037, 0.023],
      [-1.737, 0.583, 0.085, 0.027],
      [-0.833, 0.59, 0.107, 0.036],
      [-0.151, 0.424, 0.119, 0.049],
      [0.006, 0.267, 0.066, 0.024],
    ],
    [0, 0.934, 0],
    nose,
  )
  // Dense scroll ballast carries the power pack behind the slew axis.
  // The gasket steps up to the universal lift-off seal at y=1.441.
  g.loft(
    paint,
    [
      [-1.86, 0.425, 0.116, 0.041, 0, -0.033],
      [-1.774, 0.56, 0.207, 0.032],
      [-1.604, 0.566, 0.226, 0.041],
      [-1.184, 0.566, 0.223, 0.051],
      [-0.927, 0.448, 0.183, 0.033],
    ],
    [0, 1.142, 0],
    nose,
  )
  g.box(black, [0, 1.359, -1.402], [0.899, 0.091, 0.508], 0.021)
  g.box(zinc, [0, 1.397, -1.402], [0.857, 0.088, 0.476], 0.013)
  g.box(iron, [0, 0.946, -1.687], [1.135, 0.258, 0.141], 0.027)
  // A pair of removable bottles. Independent check valves keep the
  // corner circuit alive during a central seal failure.
  for (const s of sides) {
    const x = 0.614 * s,
      p: V = [x, 1.208, -1.239]
    const ax = side(s),
      d: V = add(p, [0, 0.012, -0.519])
    g.turn(
      s === 1 ? zinc : iron,
      p,
      [
        [-0.507, 0],
        [-0.498, 0.092],
        [-0.448, 0.149],
        [-0.387, 0.162],
        [0.147, 0.162],
        [0.208, 0.126],
        [0.244, 0.066],
        [0.244, 0],
      ],
      round,
      nose,
    )
    for (const z of [-0.354, 0.047]) {
      g.band(black, p, z - 0.036, z + 0.036, 0.171, 0.14, 0.004, fine ? 20 : 8, nose)
      g.box(iron, add(p, [-s * 0.02, -0.166, z]), [0.158, 0.101, 0.094], 0.012)
    }
    g.band(trim, p, 0.223, 0.297, 0.079, 0, 0.006, n, nose)
    g.pipe(black, [s * 0.514, 1.061, -1.611], [s * 0.591, 1.094, -1.296], 0.049, n)
    g.band(iron, d, -0.015, 0.041, 0.104, 0, 0.006, n, aft)
    g.band(amber, d, 0.029, 0.064, 0.067, 0, 0.006, n, aft)
    const c: V = [s * 0.43, 1.187, -0.741]
    g.box(iron, c, [0.107, 0.419, 0.44], 0.016)
    if (!fine) continue
    for (const z of [-0.355, 0.047]) {
      g.band(oxide, p, z - 0.022, z + 0.022, 0.177, 0.169, 0.002, round, nose)
      const pad = add(p, [s * 0.17, 0.001, z])
      g.box(iron, pad, [0.032, 0.088, 0.071], 0.004)
      socketHead(g, add(pad, [s * 0.016, 0.017, 0]), ax[0], 0.01)
    }
    const valve = add(p, [0, 0, 0.281])
    g.band(nickel, valve, -0.044, 0.094, 0.04, 0, 0.004, 12, up)
    g.band(s < 0 ? red : trim, valve, 0.082, 0.121, 0.079, 0, 0.004, 16, up)
    g.band(chrome, valve, 0.112, 0.137, 0.024, 0, 0.002, 6, up)
    const port = add(p, [0, 0, 0.276])
    hose(
      m,
      port,
      [s * 0.553, 1.138, -0.829],
      [s * 0.536, 1.427, -0.792],
      [s * 0.398, 1.266, -0.701],
      0.022,
      s < 0 ? cold : line,
    )
    g.band(black, d, 0.057, 0.069, 0.073, 0.057, 0.002, 20, aft)
    for (let i = 0; i < 5; i++) {
      const u = 0.124 - 0.062 * i
      g.box(zinc, add(c, [0.054 * s, u, -0.076]), [0.023, 0.022, 0.216], 0.005)
      g.pipe(nickel, add(c, [0.038 * s, u, 0.112]), add(c, [0.076 * s, u, 0.112]), 0.021, 6)
    }
    weep(g, [s * 0.475, 1.07, -1.863], [-s * 0.006, -0.068, 0], aft[0], 0.031, 66 + s)
    const lift: V = [s * 0.353, 1.441, -1.422]
    formedTube(
      g,
      iron,
      [
        add(lift, [0, -0.036, -0.103]),
        add(lift, [0, 0.058, -0.103]),
        add(lift, [0, 0.058, 0.103]),
        add(lift, [0, -0.036, 0.103]),
      ],
      0.014,
      0.041,
      10,
    )
    for (const t of sides) socketHead(g, add(lift, [-s * 0.042, 0, 0.163 * t]), Y, 0.011)
    g.box(iron, [s * 0.475, 1.049, -1.834], [0.178, 0.133, 0.058], 0.009)
    socketHead(g, [s * 0.475, 1.049, -1.863], aft[0], 0.018)
  }
  hatch(m, [0, 1.127, -1.865], aft, 0.737, 0.261, iron, '', 4)
  const p: V = [0, 1.121, -1.891]
  g.box(black, p, [0.642, 0.176, 0.042], 0.012)
  for (let i = 0; i < (fine ? 8 : 4); i++) {
    const y = 0.07 - (i * 0.14) / (fine ? 7 : 3)
    g.beam(
      i === 2 ? trim : zinc,
      add(p, [-0.282, y, -0.026]),
      add(p, [0.282, y, -0.026]),
      fine ? 0.011 : 0.021,
      0.035,
    )
  }
  if (!fine) return
  g.box(iron, [0, 0.878, -1.751], [0.476, 0.127, 0.14], 0.008)
  stamp(g, 'B12', [0, 0.878, -1.821], 0.069, chalk, [-1, 0, 0], Y, 0.0016)
  for (const s of sides) {
    socketHead(g, [s * 0.192, 0.878, -1.821], aft[0], 0.012)
    const p: V = [s * 0.178, 1.441, -1.448]
    for (let i = 0; i < 8; i++) {
      const z = i * 0.033 - 0.098
      g.box(black, add(p, [0, 0, z]), [0.196, 0.011, 0.019], 0.003)
    }
  }
  weld(g, [-0.249, 1.441, -1.239], [0.219, 1.441, -1.239], Y, 0.0034)
  scuff(g, [0.146, 1.441, -1.616], [0.25, 1.441, -1.608], Y, 0.006)
}

function jib(m: Rig) {
  const { g, fine, paint, trim } = m
  // A cut-through truss with two deep plates, four short verticals and
  // a captive screw-adjusted stop at the elbow. The upper arm slews
  // between the cheek plates without piercing the piston guide.
  trunnion(m, heel, transverse, 0.167, 0.371)
  trunnion(m, shoulder, transverse, 0.168, 0.228, paint)
  trunnion(m, wrist, transverse, 0.127, 0.162, paint)
  const brace = lerp(heel, shoulder, 0.618)
  const lower: V = [0, 1.007, -0.092]
  const bRoot = lerp(heel, shoulder, 0.773)
  const bEnd = lerp(shoulder, wrist, 0.478)
  trunnion(m, brace, transverse, 0.089, 0.329)
  trunnion(m, lower, transverse, 0.086, 0.326)
  trunnion(m, bRoot, transverse, 0.079, 0.214)
  trunnion(m, bEnd, transverse, 0.072, 0.144)
  cylinder(m, bRoot, bEnd, 0.075)
  const a = cheek(heel, shoulder),
    length = dist(heel, shoulder)
  for (const s of sides) {
    const local = (t: number, v: number, d = 0) => at(heel, a, t * length, s * (0.151 + d), v)
    for (const q of sides) {
      const A = local(0.012, q * 0.071),
        B = local(0.994, q * 0.046)
      const axis = cheek(A, B)
      const span = dist(A, B)
      g.loft(
        paint,
        [
          [0, 0.063, 0.057, 0.012],
          [0.12, 0.061, 0.074, 0.013],
          [0.337, 0.053, 0.058, 0.012, 0, q * 0.103],
          [0.678, 0.052, 0.057, 0.011, 0, q * 0.108],
          [1.186, 0.051, 0.048, 0.009, 0, q * 0.058],
          [span - 0.092, 0.056, 0.063, 0.011],
          [span, 0.048, 0.041, 0.009],
        ],
        A,
        axis,
      )
    }
    // Varying depth follows bending load. Openings admit a socket and
    // the return loop. The second stage service bundle runs aft.
    const stations = [
      [0.056, 0.084],
      [0.184, -0.146],
      [0.471, 0.127],
      [0.592, -0.092],
      [0.788, 0.071],
      [0.94, -0.049],
    ]
    for (let j = 1; j < stations.length; j++) {
      const [t, h] = stations[j],
        [u, k] = stations[j - 1]
      g.beam(
        j === 2 ? zinc : paint,
        local(t, h),
        local(u, k),
        0.074,
        j % 2 ? 0.087 : 0.072,
        fine ? 0.009 : 0,
      )
      g.pipe(iron, local(t, h, -0.054), local(t, h, 0.064), 0.057, m.n)
      if (fine) socketHead(g, local(t, h, 0.064), [s, 0, 0], 0.025)
    }
    const ramA = add(lower, [0.274 * s, 0, 0]),
      ramB = add(brace, [0.274 * s, 0, 0])
    cylinder(m, ramA, ramB, 0.073, trim)
    if (fine) {
      const returnHose = local(0.419, -0.184, 0.049)
      hose(
        m,
        returnHose,
        local(0.278, -0.293, 0.063),
        [s * 0.417, 1.379, -0.888],
        [s * 0.412, 1.131, -0.695],
        0.019,
      )
      const entry = local(0.874, -0.111, 0.039)
      hose(m, returnHose, local(0.473, -0.237, 0.068), local(0.734, -0.217, 0.035), entry, 0.019)
      formedTube(
        g,
        line,
        [
          entry,
          add(shoulder, [s * 0.203, -0.085, -0.196]),
          add(shoulder, [s * 0.206, 0.111, -0.076]),
          add(shoulder, [s * 0.19, 0.119, 0.177]),
          [s * 0.113, 2.689, 1.02],
          [s * 0.031, 2.203, 1.735],
        ],
        0.017,
        0.087,
        9,
      )
      const tag = local(0.341, 0.045, 0.074)
      const f = side(s)
      hatch(m, tag, f, 0.204, 0.116, iron, s === 1 ? 'L2' : 'R2')
      g.pipe(paint, local(0.341, 0.078), tag, 0.054, 10)
    }
  }
  const upper = cheek(shoulder, wrist),
    l = dist(shoulder, wrist)
  g.loft(
    trim,
    [
      [0, 0.102, 0.117, 0.018],
      [0.191, 0.105, 0.169, 0.021],
      [0.571, 0.099, 0.16, 0.022],
      [0.66 * l, 0.087, 0.131, 0.013],
      [0.684 * l, 0.086, 0.126, 0.012],
    ],
    shoulder,
    upper,
  )
  g.loft(
    zinc,
    [
      [0.66 * l, 0.076, 0.113, 0.008],
      [l - 0.121, 0.072, 0.092, 0.009],
      [l, 0.067, 0.087, 0.007],
    ],
    shoulder,
    upper,
  )
  g.box(iron, at(shoulder, upper, l * 0.66, 0, 0), [0.124, 0.209, 0.308], 0.015, upper)
  if (!fine) return
  for (const s of sides) {
    for (const v of [-0.067, 0.066]) {
      const r = at(shoulder, upper, 0.261, 0.098 * s, v)
      g.pipe(iron, r, at(shoulder, upper, 1.046, 0.094 * s, v), 0.017, 9)
      g.pipe(nickel, r, add(r, [0.019 * s, 0, 0]), 0.024, 6)
    }
    g.pipe(
      iron,
      at(shoulder, upper, l * 0.681, 0.079 * s, -0.099),
      at(shoulder, upper, l * 0.913, 0.066 * s, -0.099),
      0.016,
      12,
    )
    const work = add(wrist, [s * 0.188, 0.088, 0.028])
    g.box(iron, work, [0.153, 0.113, 0.124], 0.014)
    g.band(black, work, 0.042, 0.076, 0.049, 0, 0.006, 16, nose)
    g.band(ready, work, 0.061, 0.08, 0.039, 0, 0.002, 16, nose)
  }
}

export function spider(m: Rig) {
  platform(m)
  power(m)
  jib(m)
  pendant(m)
  vacuum(m)
}

// Field pendant clipped to the high side. The release catch and the tee
// exit sit below the hand guard. Coiled lead permits remote operation.
function pendant(m: Rig) {
  const { g, fine } = m
  const target: V = [0.67, 1.287, -0.467],
    f = side(1)
  const p = (d: number, u: number, v: number) => at(target, f, d, u, v)
  g.beam(zinc, [0.421, 1.087, -0.577], p(-0.095, 0, -0.022), 0.079, 0.061, fine ? 0.009 : 0)
  g.loft(
    black,
    [
      [-0.112, 0.089, 0.138, 0.024],
      [-0.061, 0.123, 0.186, 0.017],
      [-0.009, 0.124, 0.181, 0.017],
      [0.005, 0.11, 0.173, 0.016],
    ],
    target,
    f,
  )
  g.box(m.trim, p(0.013, 0, 0.003), [0.026, 0.203, 0.323], 0.009, f)
  g.box(iron, p(0.029, 0, 0.091), [0.019, 0.172, 0.116], 0.006, f)
  g.box(ready, p(0.038, 0, 0.09), [0.006, 0.138, 0.057], 0.002, f)
  for (const k of [-1, 1]) {
    const q = p(0, k * 0.046, -0.073)
    g.band(black, q, 0.021, 0.044, 0.04, 0, 0.004, fine ? 18 : 7, f)
    g.band(k < 0 ? red : ash, q, 0.042, 0.081, 0.027, 0, 0.004, fine ? 14 : 7, f)
  }
  if (!fine) return
  g.box(black, p(0.041, 0.013, 0.091), [0.002, 0.112, 0.046], 0.001, f)
  stamp(g, 'C2', p(0.042, 0.005, 0.091), 0.032, ready, [0, 0, -1], Y, 0.0008)
  for (const s of sides) {
    const u = 0.105 * s
    formedTube(
      g,
      nickel,
      [p(-0.062, u, 0.136), p(0.072, u, 0.173), p(0.072, u, -0.154), p(-0.062, u, -0.146)],
      0.01,
      0.021,
      9,
    )
    for (const t of sides) socketHead(g, p(0.026, s * 0.081, t * 0.143), X, 0.0047)
    for (let k = 0; k < 3; k++) {
      const a = p(0, (k - 1) * 0.021 + s * 0.043, 0.009)
      g.band(black, a, 0.019, 0.03, 0.009, 0, 0.001, 9, f)
      g.band(k === 2 ? amber : nickel, a, 0.025, 0.034, 0.007, 0, 0.001, 8, f)
    }
  }
  const plug = p(-0.054, 0, -0.157)
  g.band(iron, plug, -0.084, 0.014, 0.029, 0, 0.002, 10, up)
  const lead = add(plug, [0, -0.073, 0])
  hose(m, lead, [0.729, 0.792, -0.322], [0.515, 0.852, -0.124], [0.32, 0.943, -0.286], 0.017)
  // Two parallel oil lines from the pump stack to the mast feed.
  for (const s of sides) {
    const start: V = [-0.46, 1.136 + s * 0.046, -0.732]
    hose(
      m,
      start,
      [-0.603, 1.348 + s * 0.041, -0.498],
      [-0.513, 1.412 + s * 0.032, -0.087],
      [-0.25, 1.049, -0.102],
      0.017,
      s === 1 ? cold : line,
    )
  }
}
