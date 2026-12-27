// Frost-line hoist. Two synchronized direct drives share the change of
// direction. Both discs and both spring brakes come off sideways under
// the low insulated lintel. No shaft end or inspection door faces the drop.
import { add, X, Y, Z, type V } from '../../../vessel/geometry.ts'
import { formedTube, metal, milled } from '../../../port/metalwork.ts'
import { lateral, shade, sides, socketHead, tau, vertical } from '../form.ts'
import { cast, basalt, slag } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import { darkSteel, fitting, hatch, ink, paper, stencil, strip, tag, wire, zinc } from './hardware.ts'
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
import { grooves, reeve, spindle, wheel, type Wheel } from './reeving.ts'

const ceramic = metal.ceramic(0x959b9d)
const navy = metal.enamel(0x3a4754)
const glass = metal.glass(0x2d3e43)
const casing = metal.satin(0x565955)
const soot = metal.grit(0x3d4142)
const washed = metal.grit(0x989b95)
const frontSheave = wheel(0.482, 1.138, 1)
const tailSheave = wheel(0.482, 1.138, -1)

function drums(p: Plant, c: Wheel) {
  const { g, n, fine } = p
  const { at } = c
  grooves(p, c)
  spindle(p, c, 1.227, 0.119)
  // Dished torque web with machined counterbores on both cheeks.
  g.turn(
    navy,
    at,
    [
      [-0.201, 0.143],
      [-0.212, 0.197],
      [-0.168, 0.234],
      [-0.128, 0.337],
      [-0.159, 0.383],
      [0.156, 0.383],
      [0.129, 0.338],
      [0.16, 0.229],
      [0.211, 0.182],
      [0.197, 0.14],
    ],
    fine ? 39 : 12,
  )
  for (const s of sides) {
    const side = facing(s)
    g.band(iron, at, 0.105, 0.167, 0.345, 0.277, 0.011, n, side)
    if (fine) circle(p, at, side, 0.167, 0.312, 7, 0.017, 0.142)
  }
  // The two rotor drums run directly into the pair of left-hand stators.
  const left = facing(-1)
  g.band(soot, at, 0.579, 0.861, 0.269, 0, 0.014, n, left)
  g.band(steel, at, 0.728, 1.051, 0.366, 0, 0.024, n, left)
  g.turn(
    navy,
    at,
    [
      [0.886, 0.224],
      [0.909, 0.433],
      [1.031, 0.469],
      [1.382, 0.469],
      [1.458, 0.454],
      [1.528, 0.354],
      [1.555, 0.227],
      [1.559, 0],
    ],
    fine ? 44 : 15,
    left,
  )
  g.band(iron, at, 1.323, 1.412, 0.495, 0.418, 0.013, n, left)
  g.band(black, at, 1.5, 1.581, 0.342, 0, 0.019, n, left)
  g.band(ceramic, at, 1.549, 1.621, 0.301, 0.206, 0.011, n, left)
  g.band(bright, at, 1.553, 1.652, 0.223, 0, 0.017, n, left)
  const right = facing(1)
  g.band(soot, at, 0.571, 1.159, 0.236, 0, 0.022, n, right)
  g.band(steel, at, 0.864, 0.977, 0.41, 0, 0.021, fine ? 44 : 15, right)
  g.band(iron, at, 0.941, 1.086, 0.308, 0, 0.016, fine ? 27 : 10, right)
  g.band(black, at, 1.061, 1.171, 0.189, 0, 0.013, n, right)
  g.band(steel, at, 1.106, 1.213, 0.134, 0, 0.019, n, right)
  if (!fine) return
  circle(p, at, right, 0.977, 0.351, 10, 0.018)
  circle(p, at, right, 1.086, 0.26, 8, 0.014)
  circle(p, at, left, 1.621, 0.26, 8, 0.017)
  circle(p, at, left, 1.652, 0.182, 6, 0.019)
  for (let j = 0; j < 16; j++) {
    const t = (tau * j) / 16
    const a = add(at, [-1.386, 0.47 * Math.cos(t), 0.47 * Math.sin(t)])
    g.beam(j % 4 ? iron : steel, a, add(a, [0.352, 0, 0]), 0.041, 0.02, 0.004)
  }
  const end = add(at, [-1.661, 0, 0])
  g.band(ink, end, -0.043, 0.051, 0.132, 0, 0.009, n, left)
  g.band(steel, end, 0.042, 0.119, 0.088, 0, 0.006, 8, left)
  socketHead(g, add(end, [-0.119, 0, 0]), left[0], 0.034)
}

function foundation(p: Plant) {
  const { g, fine, n } = p
  for (const s of sides) {
    const x = s * 0.517
    g.box(black, [x, 0.078, 0], [0.408, 0.156, 2.513], 0.026)
    g.loft(
      casing,
      [
        [0.114, 0.192, 1.323, 0.051],
        [0.196, 0.239, 1.361, 0.07],
        [0.336, 0.204, 1.316, 0.031],
        [0.414, 0.19, 1.218, 0.047],
      ],
      [x, 0, 0],
      vertical,
    )
    // Twin crowns support both pins and leave the rope grooves visible.
    for (const t of sides) {
      const z = t * 0.611
      const pos: V = [x, 0, z]
      g.loft(
        p.frame,
        [
          [0.382, 0.158, 0.508, 0.036],
          [0.516, 0.143, 0.474, 0.041],
          [0.966, 0.126, 0.217, 0.021],
          [1.177, 0.139, 0.186, 0.022],
        ],
        pos,
        vertical,
      )
      g.box(soot, add(pos, [0, 1.281, 0]), [0.268, 0.212, 0.346], 0.022)
      g.band(casing, add(pos, [0, 1.142, 0]), -0.112, 0.121, 0.267, 0.127, 0.016, n)
      for (const a of sides) {
        const key = add(pos, [0, 1.392, a * 0.128])
        g.band(zinc, key, -0.077, 0.028, 0.046, 0, 0.007, n, up)
        g.band(iron, key, 0.024, 0.062, 0.031, 0, 0.005, 6, up)
      }
      if (!fine) continue
      for (let j = 0; j < 3; j++) {
        const anchor: V = [x + (0.108 * j - 0.108), 0.401, 1.215 * t]
        g.band(darkSteel, anchor, -0.021, 0.033, 0.041, 0, 0.004, n, up)
        socketHead(g, add(anchor, [0, 0.033, 0]), Y, 0.023)
      }
    }
    for (const t of sides) {
      const c: V = [s * 0.921, 0.276, t * 0.734]
      g.beam(darkSteel, add(c, [-0.357 * s, 0, 0]), add(c, [0.688 * s, 0, 0]), 0.159, 0.231, 0.013)
    }
  }
  cast(g, slag, [-1.27, 0.341, 1.15], front, 0.934, 0.682, 2.313, fine, {
    lot: 53,
    ties: [2, 1],
    batter: [0.074, 0.116],
  })
  cast(g, basalt, [1.406, 0.283, 1.102], front, 0.764, 0.566, 2.218, fine, {
    lot: 134,
    ties: [2, 1],
    batter: [0.119, 0.041],
  })
  g.box(ink, [-1.236, 0.694, 0], [0.791, 0.119, 2.268], 0.014)
  g.box(casing, [1.376, 0.58, 0], [0.648, 0.089, 2.169], 0.013)
  for (const s of sides) {
    const anchor: V = [1.249, 0.619, 0.582 * s]
    g.loft(
      iron,
      [
        [0, 0.147, 0.303, 0.021],
        [0.312, 0.083, 0.139, 0.011],
        [0.598, 0.079, 0.118, 0.009, -0.113],
      ],
      anchor,
      vertical,
    )
    g.box(soot, [-1.239, 0.592, s * 1.027], [0.789, 0.231, 0.316], 0.024)
  }
}

export function tandem(p: Plant) {
  drums(p, frontSheave)
  drums(p, tailSheave)
  reeve(p, frontSheave, tailSheave)
  foundation(p)
  clamp(p, frontSheave)
  clamp(p, tailSheave)
  consoleBank(p)
  heatedCowl(p)
  combs(p)
  isolators(p)
}

// The two brakes use opposed, spring-applied jaws. A common hydraulic
// release equalises pressure. Mechanical override remains on the dry side.
function clamp(p: Plant, c: Wheel) {
  const { g, n, fine } = p
  const z = c.at[2],
    s = z > 0 ? 1 : -1
  const b: V = [0.932, 1.452, z]
  g.loft(
    soot,
    [
      [-0.24, 0.156, 0.199, 0.027],
      [-0.151, 0.184, 0.174, 0.039],
      [0.231, 0.182, 0.156, 0.027],
      [0.371, 0.114, 0.128, 0.019, 0.031],
    ],
    b,
    lateral,
  )
  g.box(darkSteel, add(b, [0.061, 0.16, 0]), [0.536, 0.141, 0.368], 0.024)
  g.box(ox, add(b, [0.033, 0.216, 0]), [0.443, 0.079, 0.305], 0.017)
  const spring = add(b, [0.161, 0.035, 0])
  g.band(black, spring, 0.138, 0.271, 0.129, 0, 0.012, n)
  g.band(bright, spring, 0.242, 0.567, 0.051, 0, 0.004, n)
  g.band(iron, spring, 0.506, 0.631, 0.14, 0, 0.012, n)
  trace(p, spring, lateral, 0.236, 0.289, 0.102, 6, 0.016, iron)
  g.band(steel, spring, 0.602, 0.674, 0.102, 0, 0.006, 8)
  g.box(navy, add(b, [0.611, -0.416, 0]), [0.181, 0.919, 0.212], 0.022)
  g.box(black, add(b, [0.611, -0.802, 0]), [0.291, 0.109, 0.34], 0.017)
  const a = add(b, [0.617, 0.015, 0])
  for (const t of sides) {
    const tab = add(a, [0, 0, 0.113 * t])
    g.box(steel, tab, [0.14, 0.189, 0.079], 0.021)
    if (fine) socketHead(g, add(tab, [0, 0, 0.0395 * t]), [0, 0, t], 0.019)
  }
  const returnPort: V = [0.824, 1.594, z + 0.087 * s]
  g.band(black, returnPort, -0.079, 0.157, 0.079, 0, 0.012, n, up)
  g.band(brass, returnPort, 0.127, 0.193, 0.051, 0, 0.006, 6, up)
  formedTube(
    g,
    iron,
    [
      add(returnPort, [0, 0.171, 0]),
      add(returnPort, [0, 0.263, 0]),
      [0.99, 1.839, 0.435 * s],
      [1.369, 1.806, 0.235 * s],
      [1.369, 1.633, 0.235 * s],
    ],
    0.032,
    0.061,
    fine ? 11 : 6,
  )
  if (!fine) return
  socketHead(g, add(spring, [0.674, 0, 0]), X, 0.047)
  for (const t of sides)
    for (const k of sides) {
      const cap = add(b, [t * 0.168 + 0.033, 0.2555, k * 0.09])
      socketHead(g, cap, Y, 0.019)
      const foot = add(b, [0.611 + t * 0.119, -0.7475, k * 0.13])
      socketHead(g, foot, Y, 0.017)
    }
  const pad = add(b, [0.006, 0.137, s * 0.193])
  g.box(ink, pad, [0.306, 0.111, 0.043], 0.009)
  if (s > 0) tag(p, add(pad, [0, 0, 0.026]), 0.226, 'F-37')
  for (const j of sides) {
    const toe = add(pad, [j * 0.128, 0, s * 0.0215])
    socketHead(g, toe, [0, 0, s], 0.009)
  }
  const grip = add(b, [0.183, 0.327, 0])
  g.pipe(brass, add(grip, [0, -0.139, 0]), add(grip, [0, 0.053, 0]), 0.031, n)
  g.beam(black, grip, add(grip, [0.301, -0.031, 0.011]), 0.041, 0.033, 0.006)
  g.band(rubber, add(grip, [0, -0.023, 0.011]), 0.143, 0.33, 0.032, 0, 0.004, n)
}

function consoleBank(p: Plant) {
  const { g, n, fine } = p
  const c: V = [1.431, 0, 0.025]
  g.loft(
    soot,
    [
      [0.587, 0.227, 0.201, 0.013],
      [0.716, 0.202, 0.172, 0.019],
      [1.591, 0.197, 0.171, 0.017],
      [1.682, 0.208, 0.233, 0.017],
      [1.89, 0.152, 0.197, 0.011],
    ],
    c,
    vertical,
  )
  const first = add(c, [0.157, 1.121, 0])
  g.band(iron, first, -0.082, 0.148, 0.188, 0, 0.018, n)
  g.band(ink, first, 0.129, 0.181, 0.16, 0, 0.008, n)
  g.band(glass, first, 0.16, 0.197, 0.121, 0, 0.007, n)
  const monitor: V = [1.403, 1.867, -0.082]
  g.box(black, monitor, [0.698, 0.383, 0.557], 0.041)
  g.box(navy, add(monitor, [0, 0.017, 0.267]), [0.68, 0.34, 0.098], 0.017)
  const face = add(monitor, [0, 0.021, 0.324])
  g.box(ink, face, [0.577, 0.279, 0.049], 0.011)
  const screen = add(face, [-0.093, 0.016, 0.024])
  g.box(glass, screen, [0.319, 0.162, 0.031], 0.009)
  const dialAt = add(face, [0.188, -0.014, 0.024])
  g.band(steel, dialAt, -0.039, 0.025, 0.081, 0, 0.007, n, front)
  g.band(black, dialAt, 0.018, 0.067, 0.067, 0, 0.008, n, front)
  g.box(emergency, add(dialAt, [0, 0.008, 0.066]), [0.082, 0.026, 0.013], 0.003)
  if (fine) {
    stencil(p, add(screen, [-0.023, 0.026, 0.0155]), '053', 0.068, live)
    for (let j = 0; j < 15; j++)
      strip(
        p,
        j > 11 ? emergency : live,
        screen[0] - 0.121 + 0.017 * j,
        screen[1] - 0.037,
        screen[2] + 0.0155,
        0.012,
        0.018,
      )
    for (const s of sides)
      for (const t of sides) socketHead(g, add(face, [0.27 * s, 0.116 * t, 0.0245]), Z, 0.008)
    circle(p, first, lateral, 0.181, 0.143, 8, 0.011)
    const back = add(monitor, [0, 0, -0.279])
    vent(p, back, 0.423, 0.225, 6, darkSteel, aft)
    const bus = add(monitor, [0.331, -0.014, -0.041])
    g.box(iron, bus, [0.074, 0.257, 0.281], 0.014)
    g.band(brass, bus, 0.021, 0.078, 0.088, 0, 0.008, 8)
    socketHead(g, add(bus, [0.078, 0, 0]), X, 0.033)
  } else g.box(live, add(screen, [0, 0, 0.016]), [0.196, 0.039, 0.009])
  conduit(
    p,
    [
      [1.572, 0.734, 0.092],
      [1.637, 0.784, 0.377],
      [1.683, 1.225, 0.344],
      [1.637, 1.426, 0.512],
    ],
    0.037,
    0.123,
  )
  conduit(
    p,
    [
      [1.479, 0.763, -0.166],
      [1.609, 0.801, -0.312],
      [1.733, 1.241, -0.364],
      [1.546, 1.479, -0.524],
    ],
    0.031,
    0.119,
  )
}

function heatedCowl(p: Plant) {
  const { g, n, fine } = p
  // Raised rear snowbreak, not a lid over the rope path. Both stators
  // are still accessible at the left, and the sheaves lift vertically.
  g.loft(
    shell,
    [
      [-1.161, 0.531, 0.207, 0.027, 0.006],
      [-1.083, 0.589, 0.208, 0.024, -0.017],
      [-0.644, 0.604, 0.136, 0.031],
      [0.241, 0.558, 0.109, 0.021, -0.03, -0.065],
      [1.148, 0.491, 0.076, 0.019, -0.01, -0.117],
    ],
    [-1.219, 1.707, 0],
    front,
  )
  const cover: V = [-1.26, 1.837, -0.16]
  g.loft(
    darkSteel,
    [
      [1.672, 0.487, 0.887, 0.026],
      [1.81, 0.524, 0.847, 0.028],
      [2.156, 0.409, 0.724, 0.034, 0.071, -0.154],
      [2.257, 0.404, 0.667, 0.031, 0.079, -0.186],
    ],
    [-1.271, 0, -0.068],
    vertical,
  )
  const head: V = [-1.214, 2.299, -0.199]
  g.loft(
    ceramic,
    [
      [-1.018, 0.583, 0.131, 0.019, -0.017, 0.219],
      [-0.863, 0.609, 0.156, 0.021, -0.018, 0.172],
      [0.341, 0.584, 0.147, 0.021, -0.004, -0.136],
      [0.996, 0.537, 0.103, 0.027, 0, -0.324],
    ],
    head,
    front,
  )
  // Staggered ceramic thermal fins protect the exchangers behind.
  const plates = fine ? 10 : 6
  for (let j = 0; j < plates; j++) {
    const x = -1.704 + (0.983 * j) / (plates - 1)
    const rear: V = [x, 2.681, -1.183]
    const fore: V = [x, 2.086, 0.745]
    g.beam(j === 2 ? zinc : iron, rear, fore, 0.089, 0.034, 0.005)
    g.beam(
      shade(shell, 0.83 + 0.012 * j),
      add(rear, [0, -0.046, 0]),
      add(fore, [0, -0.068, 0]),
      0.094,
      0.083,
      0.006,
    )
  }
  const c = add(cover, [-0.427, 0.033, -0.239])
  g.box(black, c, [0.137, 0.457, 1.423], 0.027)
  vent(p, add(c, [-0.06, 0, 0]), 0.267, 1.214, 17, iron, facing(-1))
  const frontCap: V = [-1.218, 1.882, 0.852]
  g.box(ink, frontCap, [0.889, 0.236, 0.194], 0.021)
  g.box(iron, add(frontCap, [0, 0, 0.092]), [0.847, 0.218, 0.072], 0.014)
  g.box(black, add(frontCap, [0.102, 0, 0.126]), [0.509, 0.156, 0.023], 0.007)
  for (let j = 0; j < 7; j++) {
    const at = add(frontCap, [-0.113 + j * 0.071, 0, 0.137])
    g.box(j === 5 ? emergency : j === 1 ? live : darkSteel, at, [0.047, 0.072, 0.011], 0.004)
  }
  const top: V = [-0.836, 1.966, -0.524]
  conduit(
    p,
    [top, [-0.482, 2.041, -0.649], [-0.361, 2.213, -0.957], [-0.669, 2.378, -1.042]],
    0.037,
    0.114,
  )
  if (!fine) return
  tag(p, add(frontCap, [-0.272, 0, 0.132]), 0.203, 'H-8')
  for (const t of sides) {
    const u = add(frontCap, [0.392 * t, 0.027, 0.128])
    socketHead(g, u, Z, 0.013)
    weep(g, u, [0.008, -0.099, 0], Z, 0.009, t + 342)
    // Tempering manifolds and captive end fittings.
    const at: V = [-1.324, 1.253, 1.049 * t]
    g.band(black, at, -0.084, 0.101, 0.121, 0, 0.014, n, front)
    g.band(steel, at, -0.147, 0.139, 0.083, 0, 0.011, n, front)
    conduit(
      p,
      [at, [-1.324, 1.306, 1.253 * t], [-0.909, 1.406, 1.242 * t], [-0.896, 1.654, 0.904 * t]],
      0.043,
      0.103,
    )
    fitting(p, [-1.126, 1.353, 1.246 * t], X, 0.043)
  }
  scuff(g, [-1.557, 1.805, 0.98], [-1.408, 1.804, 0.98], Z, 0.009, 415)
}

const shell = metal.enamel(0x484e51)
function combs(p: Plant) {
  const { g, fine, n } = p
  for (const s of sides) {
    const span: V = [0, 0.472, s * 1.276]
    g.box(black, span, [1.238, 0.169, 0.118], 0.014)
    g.box(ceramic, add(span, [0, 0.021, 0.036 * s]), [1.116, 0.097, 0.084], 0.011)
    for (const t of sides) {
      const point: V = [0.437 * t, 0.727, s * 1.246]
      g.beam(darkSteel, add(point, [0, -0.458, 0]), point, 0.091, 0.107, 0.008)
      g.band(iron, point, -0.075, 0.059, 0.078, 0, 0.012, n, front)
      g.beam(soot, point, add(point, [0, 0.317, -0.272 * s]), 0.081, 0.079, 0.007)
      // A sprung comb stops before the core and directs ice run-off
      // away from the open shaft. No structure enters the 480 mm slot.
      const brush: V = [0.143 * t, 0.562, 1.207 * s]
      g.box(ink, brush, [0.159, 0.097, 0.136], 0.009)
      if (!fine) continue
      socketHead(g, add(point, [0, 0, s > 0 ? 0.059 : -0.075]), [0, 0, s], 0.027)
      for (let i = 0; i < 9; i++) {
        const u = (i - 4) * 0.013
        g.pipe(
          i === 4 ? brass : rubber,
          add(brush, [u, 0, 0]),
          add(brush, [u, 0.026, -0.084 * s]),
          0.004,
          6,
        )
      }
      g.box(black, add(span, [0.368 * t, 0, s * 0.076]), [0.19, 0.048, 0.033], 0.006)
      g.box(emergency, add(span, [0.368 * t, 0, s * 0.092]), [0.139, 0.019, 0.009])
    }
  }
}

// Frost apron with two removable inspection plates and the manual release
// port. The release stem can be turned without reaching behind a line.
function isolators(p: Plant) {
  const { g, n, fine } = p
  const plate: V = [-1.219, 0.433, 1.153]
  g.box(coal, plate, [0.636, 0.276, 0.053], 0.009)
  if (fine) hatch(p, add(plate, [0, 0, 0.022]), 0.587, 0.227, casing)
  else g.box(casing, add(plate, [0, 0, 0.028]), [0.562, 0.238, 0.021], 0.005)
  const seat: V = [1.412, 0.281, 1.098]
  g.box(black, seat, [0.473, 0.332, 0.071], 0.017)
  vent(p, add(seat, [0, 0.002, 0.042]), 0.429, 0.27, 8, steel)
  const lip: V = [-1.236, 1.623, 1.162]
  g.box(black, lip, [0.851, 0.129, 0.079], 0.013)
  g.box(steel, add(lip, [0, 0.032, 0.037]), [0.787, 0.022, 0.024], 0.004)
  g.box(ink, add(lip, [-0.025, -0.014, 0.04]), [0.704, 0.064, 0.027], 0.003)
  for (let j = 0; j < 9; j++) {
    g.box(j < 2 ? emergency : ash, add(lip, [-0.317 + j * 0.029, -0.014, 0.056]), [0.014, 0.024, 0.007])
  }
  const spindle: V = [1.611, 0.953, 0.169]
  g.band(soot, spindle, -0.136, 0.061, 0.092, 0, 0.008, n, front)
  g.band(brass, spindle, 0.031, 0.119, 0.063, 0, 0.009, n, front)
  g.band(iron, spindle, 0.083, 0.154, 0.046, 0, 0.006, 6, front)
  g.box(ox, add(spindle, [0, 0, 0.153]), [0.119, 0.059, 0.036], 0.009)
  const bus: V = [-0.954, 1.758, 0.056]
  g.box(black, bus, [0.301, 0.18, 0.229], 0.016)
  conduit(p, [bus, [-0.649, 1.817, 0.069], [-0.518, 1.489, 0.214], [-0.49, 1.284, 0.471]], 0.029, 0.123)
  // Encoder reads the paired tachometer rings from outside the grooves.
  const reader: V = [0.371, 1.581, 0.128]
  g.beam(soot, [0.582, 0.486, 0.374], [0.485, 1.619, 0.119], 0.074, 0.109, 0.006)
  g.box(ink, reader, [0.285, 0.141, 0.164], 0.014)
  g.box(steel, add(reader, [0.007, 0.058, 0]), [0.255, 0.058, 0.131], 0.008)
  conduit(
    p,
    [
      [0.517, 1.579, 0.111],
      [0.619, 1.216, 0.075],
      [0.691, 0.591, 0.069],
      [1.089, 0.54, 0.042],
      [1.338, 0.778, 0.038],
    ],
    0.025,
    0.129,
  )
  if (!fine) return
  const label = add(plate, [0.039, 0, 0.047])
  milled(g, ink, label, 0.348, 0.119, 0.021, 0.011, 0.004, 2)
  stencil(p, add(label, [0, 0.002, 0.0105]), 'U-512', 0.062, paper)
  stencil(p, add(lip, [0.107, -0.014, 0.0535]), 'H-204', 0.039, washed)
  for (const s of sides) {
    socketHead(g, add(lip, [s * 0.402, -0.012, 0.0395]), Z, 0.011)
    weld(
      g,
      add(lip, [0.313 * s, 0.008, 0.0395]),
      add(lip, [0.216 * s, 0.008, 0.0395]),
      Z,
      0.003,
      95 + s,
    )
    socketHead(g, add(reader, [s * 0.078, 0.087, 0.012]), Y, 0.011)
    g.band(pale, [1.455, 0.32, s * 1.109], -0.026, 0.029, 0.031, 0, 0.007, n, front)
  }
  const key = add(spindle, [0.047, 0.001, 0.164])
  g.pipe(wire, key, add(key, [0.048, -0.063, 0.047]), 0.009, 6)
  socketHead(g, add(spindle, [0, 0, 0.171]), Z, 0.017)
}
