// Wet corer on an open, levelling rail bed. Three small rollers trap
// the receiver without obstructing the water return. The upper clamp lifts
// clear against a spring to let the drive withdraw with the filled core.
import { add, X, Y, Z, type Axes, type V } from '../../vessel/geometry'
import { formedTube, press } from '../../port/metalwork'
import { stamp } from '../civic/joinery.ts'
import { forge, sides, socketHead, strand, tau, vertical } from '../foundry/form.ts'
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
  chrome,
  cold,
  cylinder,
  darkPane,
  hatch,
  hose,
  iron,
  lerp,
  line,
  nickel,
  nose,
  oxide,
  primer,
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
import { bore, crown, radial, rim } from './cutter.ts'

function rails(m: Rig) {
  const { g, fine, paint, trim } = m
  for (const s of sides) {
    const x = 0.732 * s,
      f = side(s)
    const rail: V = [x, 0.211, -0.226]
    g.box(paint, rail, [0.201, 0.152, 3.748], 0.016)
    g.box(iron, add(rail, [0, -0.073, 0.027]), [0.262, 0.049, 3.684], 0.007)
    g.box(black, add(rail, [0, 0.071, 0.041]), [0.248, 0.044, 3.624], 0.009)
    g.band(chrome, [x, 0.367, 0], -1.837, 1.405, 0.054, 0, 0.009, m.n, nose)
    for (const z of [-1.783, 1.384]) {
      const joint: V = [x, 0.326, z]
      g.box(black, joint, [0.226, 0.236, 0.264], 0.017)
      g.band(iron, joint, -0.191, 0.187, 0.115, 0, 0.009, m.n, nose)
      const toe: V = [1.097 * s, 0, z + 0.057]
      g.beam(trim, joint, add(toe, [0, 0.132, 0]), 0.13, 0.157, 0.011)
      g.band(boot, toe, 0, 0.054, 0.166, 0, 0.009, m.round, up)
      g.band(zinc, toe, 0.028, 0.093, 0.153, 0, 0.009, m.n, up)
      g.band(iron, toe, 0.069, 0.256, 0.091, 0, 0.008, m.n, up)
      g.band(paint, toe, 0.201, 0.289, 0.107, 0, 0.036, 6, up)
      if (!fine) continue
      for (let i = 0; i < 5; i++) {
        const h = 0.112 + i * 0.019
        g.band(oxide, toe, h, h + 0.011, 0.099, 0.085, 0.002, 12, up)
      }
      g.band(nickel, toe, 0.231, 0.314, 0.066, 0, 0.009, 6, up)
      socketHead(g, add(toe, [0, 0.314, 0]), Y, 0.033)
      socketHead(g, at(joint, f, 0.113, 0, 0.063), f[0], 0.019)
    }
    for (const z of [-1.173, 0.06]) {
      const c: V = [x, 0.367, z]
      g.band(boot, c, -0.164, 0.147, 0.087, 0, 0.009, m.n, nose)
      g.box(iron, add(c, [0, 0.092, 0]), [0.229, 0.153, 0.242], 0.017)
      g.band(trim, c, -0.114, 0.107, 0.128, 0, 0.012, m.round, nose)
      if (fine)
        for (const t of sides) {
          const p = add(c, [s * 0.106, 0.129, 0.082 * t])
          g.band(zinc, p, -0.037, 0.036, 0.031, 0, 0.004, 6, f)
          socketHead(g, at(p, f, 0.036, 0, 0), f[0], 0.014)
        }
    }
    if (!fine) continue
    for (let j = 0; j < 13; j++) {
      const p = at(rail, f, 0.098, j * 0.247 - 1.48, 0.006)
      const q = at(p, f, 0.017, 0, 0)
      g.box(j % 4 ? zinc : oxide, p, [0.034, 0.117, 0.096], 0.006)
      socketHead(g, q, f[0], 0.016)
    }
  }
  for (const z of [-1.856, -0.914, 0.104, 1.392]) {
    g.box(iron, [0, 0.235, z], [1.409, 0.129, 0.192], 0.009)
    g.box(black, [0, 0.173, z], [1.474, 0.043, 0.22], 0.006)
  }
  const bed: V = [0, 0.453, -0.539]
  g.box(paint, bed, [1.461, 0.149, 1.484], 0.021)
  g.box(black, add(bed, [0, 0.093, -0.019]), [1.318, 0.081, 1.338], 0.009)
  const spur: V = [0, 0.319, -1.872]
  g.box(iron, spur, [0.754, 0.319, 0.191], 0.026)
  cylinder(m, spur, [0, 0.356, -0.826], 0.113)
  hatch(m, add(spur, [0, 0, -0.091]), aft, 0.572, 0.176, trim, 'A23')
  if (!fine) return
  for (const s of sides) {
    const x = 0.251 * s
    const a: V = [x, 0.364, -1.913],
      b: V = [x, 0.495, -1.048]
    hose(m, a, add(a, [0.311 * s, 0.176, 0.173]), add(b, [0.265 * s, -0.399, -0.021]), b, 0.026)
  }
}

function steady(m: Rig) {
  const { g, fine, paint, trim } = m
  // A deep slurry tray has a perforated sacrificial bottom. Water runs
  // below the rollers to a trap on the starboard side.
  for (const s of sides) {
    const p: V = [s * 0.526, 0.363, 1.206]
    g.box(iron, p, [0.51, 0.089, 0.842], 0.009)
    g.beam(black, add(p, [-0.041 * s, -0.076, 0]), add(p, [0.042 * s, 0.084, 0]), 0.074, 0.706, 0.009)
    const c: V = [s * 0.61, 0.469, 1.341]
    g.box(paint, c, [0.293, 0.233, 0.398], 0.016)
    const a: V = [s * 0.441, 0.955, 1.323]
    g.beam(trim, c, a, 0.144, 0.198, 0.012)
    g.beam(iron, [s * 0.171, 0.446, 1.353], a, 0.09, 0.117, 0.009)
    g.band(boot, a, -0.132, 0.123, 0.111, 0, 0.009, m.round, nose)
    g.band(iron, a, -0.074, 0.077, 0.117, 0, 0.005, m.n, nose)
    g.band(zinc, a, -0.172, 0.169, 0.073, 0, 0.009, m.n, nose)
    g.band(iron, c, 0.183, 0.247, 0.094, 0, 0.007, m.n, nose)
    if (!fine) continue
    socketHead(g, add(a, [0, 0, 0.169]), Z, 0.029)
    for (const q of sides) {
      const t = add(c, [0.103 * q, 0, 0.201])
      g.band(black, t, -0.093, 0.036, 0.023, 0, 0.006, 8, nose)
      socketHead(g, add(t, [0, 0, 0.036]), Z, 0.014)
    }
    const link = lerp(c, a, 0.311)
    trunnion(m, link, nose, 0.069, 0.129, iron)
    hose(
      m,
      add(a, [0, -0.054, -0.124]),
      [s * 0.719, 0.731, 0.893],
      [s * 0.514, 0.346, 0.599],
      [s * 0.459, 0.404, 0.976],
      0.021,
    )
  }
  for (const x of [-0.142, 0.142]) g.box(boot, [x, 0.361, 1.266], [0.279, 0.094, 0.883], 0.014)
  g.box(iron, [0, 0.398, 1.654], [1.082, 0.146, 0.132], 0.009)
  if (fine)
    for (let i = -7; i <= 7; i++) {
      g.box(i % 3 ? zinc : oxide, [0.057 * i, 0.416, 1.236], [0.029, 0.049, 0.677], 0.007)
    }
  const axle: V = [0, 1.594, 1.389]
  g.band(black, axle, -0.161, 0.119, 0.117, 0, 0.009, m.round, nose)
  g.band(nickel, axle, -0.177, 0.166, 0.078, 0, 0.006, m.n, nose)
  for (const s of sides) {
    const top: V = [s * 0.46, 1.175, 1.343]
    const lower: V = [s * 0.443, 0.963, 1.341]
    g.beam(iron, top, lower, 0.131, 0.146, 0.012)
    const elbow: V = [s * 0.391, 1.421, 1.374]
    g.beam(iron, top, elbow, 0.113, 0.126, 0.009)
    g.beam(paint, elbow, add(axle, [s * 0.041, 0.026, 0]), 0.108, 0.119, 0.009)
    trunnion(m, top, nose, 0.088, 0.119, iron)
    if (!fine) continue
    const lug = add(axle, [s * 0.192, -0.012, 0])
    g.band(iron, lug, -0.123, 0.141, 0.059, 0, 0.009, 16, nose)
    socketHead(g, add(lug, [0, 0, 0.141]), Z, 0.026)
    g.beam(iron, add(elbow, [0, -0.009, -0.084]), add(lug, [0, 0, -0.071]), 0.031, 0.043)
  }
  if (!fine) return
  const loop: V = [0, 1.602, 1.363]
  formedTube(
    g,
    iron,
    [
      add(loop, [-0.193, -0.18, -0.011]),
      add(loop, [-0.18, 0.181, 0.021]),
      add(loop, [0.161, 0.172, 0.037]),
      add(loop, [0.216, -0.14, 0.04]),
    ],
    0.029,
    0.117,
    11,
  )
  const rod: V = [-0.217, 1.531, 1.411]
  const coil: V[] = Array.from({ length: 113 }, (_, i) =>
    at(
      rod,
      nose,
      -0.128 + (0.194 * i) / 112,
      0.039 * Math.cos((i * tau) / 16),
      0.039 * Math.sin((i * tau) / 16),
    ),
  )
  g.band(iron, rod, -0.149, 0.092, 0.031, 0, 0.004, 14, nose)
  strand(g, bronze, coil, 0.008, 8)
  for (const q of sides)
    g.band(oxide, rod, q < 0 ? -0.144 : 0.06, q < 0 ? -0.12 : 0.094, 0.051, 0, 0.007, 12, nose)
}

export function water(m: Rig) {
  rails(m)
  steady(m)
  head(m)
  recovery(m)
  pendant(m)
  gallery(m)
  plumbing(m)
  crown(m)
}

// Water-cooled induction head. The split shell covers the stator but
// leaves the cooling fins and the two extraction paths accessible.
function head(m: Rig) {
  const { g, fine, paint, trim } = m
  g.band(black, bore, -1.523, -0.321, 0.369, 0, 0.041, m.big, nose)
  g.turn(
    paint,
    bore,
    [
      [-1.728, 0],
      [-1.728, 0.271],
      [-1.691, 0.334],
      [-1.437, 0.396],
      [-1.354, 0.414],
      [-1.316, 0.417],
      [-1.267, 0.394],
      [-1.243, 0.365],
      [-1.243, 0],
    ],
    m.big,
    nose,
  )
  g.band(iron, bore, -1.279, -0.313, 0.382, 0, 0.012, m.big, nose)
  g.band(paint, bore, -0.417, -0.111, 0.486, 0, 0.028, m.big, nose)
  g.band(black, bore, -0.143, 0.153, 0.422, 0, 0.017, m.round, nose)
  g.band(nickel, bore, 0.063, 0.21, 0.475, 0, 0.014, m.big, nose)
  g.band(boot, bore, 0.183, 0.342, 0.399, 0.331, 0.011, fine ? 48 : 16, nose)
  g.band(oxide, bore, 0.205, 0.298, 0.414, 0.371, 0.007, m.big, nose)
  // Recessed coupling plate remains in the dark behind the receiver.
  g.band(iron, bore, 0.187, 0.229, 0.333, 0, 0.008, m.big, nose)
  g.band(black, bore, 0.219, 0.284, 0.137, 0, 0.028, m.round, nose)
  g.band(zinc, bore, 0.277, 0.322, 0.077, 0, 0.007, 6, nose)
  // Printed limits on a replaceable torque collar.
  const fins = fine ? 32 : 14
  for (let j = 0; j < fins; j++) {
    const a = (tau * j) / fins,
      f = radial(a)
    const c = at(bore, f, -0.839, 0.399, 0)
    g.loft(
      j % 7 ? iron : oxide,
      [
        [-0.407, 0.021, 0.011, 0.003],
        [-0.366, 0.047, 0.014, 0.004],
        [0.329, 0.046, 0.014, 0.004],
        [0.439, 0.023, 0.011, 0.003],
      ],
      c,
      f,
    )
  }
  for (const s of sides) {
    const p: V = [0.359 * s, 0.644, -0.839]
    g.box(iron, p, [0.377, 0.174, 0.961], 0.021)
    g.beam(paint, add(p, [0, 0.014, -0.209]), [s * 0.311, 0.961, -0.999], 0.161, 0.181, 0.019)
    g.beam(iron, add(p, [0, 0.017, 0.207]), [s * 0.312, 0.914, -0.462], 0.178, 0.159, 0.021)
    const saddle: V = [s * 0.398, 0.759, -0.18]
    g.box(trim, saddle, [0.161, 0.409, 0.321], 0.019)
    g.band(black, saddle, 0.117, 0.184, 0.089, 0, 0.009, m.n, nose)
    g.band(zinc, saddle, 0.153, 0.231, 0.061, 0, 0.004, 6, nose)
    if (!fine) continue
    socketHead(g, add(saddle, [0, 0, 0.231]), Z, 0.023)
    for (const q of sides) {
      const boss = add(p, [s * 0.134, 0.087, q * 0.318])
      g.band(black, boss, -0.017, 0.023, 0.031, 0, 0.003, 12, up)
      socketHead(g, add(boss, [0, 0.023, 0]), Y, 0.021)
    }
  }
  for (const z of [-1.142, -0.562]) {
    g.band(iron, bore, z - 0.043, z + 0.038, 0.473, 0.424, 0.006, m.big, nose)
    const retainer: V = [0, 1.538, z]
    g.box(trim, retainer, [0.233, 0.179, 0.131], 0.023)
    if (!fine) continue
    g.band(nickel, bore, z - 0.017, z + 0.016, 0.48, 0.454, 0.006, m.big, nose)
    g.pipe(zinc, add(retainer, [-0.162, 0.041, 0]), add(retainer, [0.161, 0.041, 0]), 0.041, 12)
    for (const q of sides) {
      socketHead(g, add(retainer, [q * 0.061, 0.0895, 0]), Y, 0.022)
      const leg = at(bore, radial(q * 0.414), z, 0.469, 0)
      g.band(oxide, leg, -0.046, 0.05, 0.059, 0, 0.006, 14, nose)
      socketHead(g, add(leg, [0, 0, 0.05]), Z, 0.023)
    }
  }
  // Air inlet behind a hand-removable grille, drain slot at bottom.
  g.band(boot, bore, -1.784, -1.717, 0.258, 0, 0.013, m.round, nose)
  g.band(zinc, bore, -1.807, -1.752, 0.346, 0.235, 0.013, m.big, nose)
  g.band(oxide, bore, -1.836, -1.774, 0.29, 0.236, 0.008, m.big, nose)
  for (let j = -3; j <= 3; j++) {
    const h = 0.058 * j,
      r = Math.sqrt(0.253 ** 2 - h * h)
    g.box(iron, [0, 1.115 + h, -1.81], [2 * r, 0.027, 0.078], 0.006)
  }
  const stack: V = [0, 1.606, -0.819]
  g.box(paint, stack, [0.266, 0.193, 0.687], 0.026)
  hatch(m, add(stack, [0, 0.096, 0]), vertical, 0.211, 0.491, iron, 'R1')
  if (!fine) return
  for (let j = 0; j < 16; j++) {
    const a = ((j + 0.5) * tau) / 16
    const p = at(bore, radial(a), 0.21, 0.445, 0)
    g.band(black, p, -0.018, 0.013, 0.022, 0, 0.003, 12, nose)
    socketHead(g, add(p, [0, 0, 0.013]), Z, 0.014)
    const u = at(bore, radial(a), -1.807, 0.313, 0)
    socketHead(g, u, aft[0], 0.014)
    if (j % 2 === 0) {
      const v = at(bore, radial(a), -0.23, 0.481, 0)
      const f = rim(a)
      g.band(iron, v, -0.018, 0.023, 0.041, 0, 0.004, 12, f)
      socketHead(g, at(v, f, 0.023, 0, 0), f[0], 0.019)
    }
    const lock = at(bore, radial(a), 0.229, 0.26, 0)
    socketHead(g, lock, Z, 0.018)
  }
  for (let j = -2; j <= 2; j++) {
    const a = j * 0.141
    const p = at(bore, radial(a), -0.198, 0.498, 0)
    g.box(j % 2 ? black : trim, p, [0.116, 0.033, 0.041], 0.006, radial(a))
  }
  const mark: V = [-0.038, 1.58, -0.269]
  g.box(iron, mark, [0.303, 0.083, 0.191], 0.012)
  stamp(g, 'R22', add(mark, [0, 0.0415, 0]), 0.081, chalk, X, aft[0], 0.001)
  weld(g, add(mark, [-0.123, 0.005, 0.0955]), add(mark, [0.024, 0.005, 0.0955]), Z, 0.004, 16)
}

// Two-stage cyclone separator. Pressurised water enters the receiver at
// the drive end. Coarser grit falls to the two lower traps.
function recovery(m: Rig) {
  const { g, fine, paint, trim } = m
  const c: V = [0.972, 0.293, -0.514]
  g.loft(
    iron,
    [
      [-0.922, 0.229, 0.089, 0.036],
      [-0.797, 0.273, 0.114, 0.045],
      [0.676, 0.278, 0.104, 0.029],
      [0.801, 0.241, 0.067, 0.016],
    ],
    c,
    nose,
  )
  for (const [id, z] of [-1.021, -0.442].entries()) {
    const base: V = [0.981, 0, z]
    const h = id ? 0.113 : 0
    g.band(black, base, 0.381, 0.511, 0.202, 0, 0.017, m.round, up)
    g.turn(
      oxide,
      base,
      [
        [0.459, 0],
        [0.459, 0.166],
        [0.523, 0.146],
        [0.563, 0.112],
        [0.655, 0.112],
        [0.897 + h, 0.218],
        [0.954 + h, 0.219],
        [0.954 + h, 0],
      ],
      m.round,
      up,
    )
    g.band(zinc, base, 0.903 + h, 1.261 + h, 0.222, 0, 0.013, m.round, up)
    g.band(paint, base, 1.239 + h, 1.351 + h, 0.245, 0, 0.021, m.round, up)
    g.band(black, base, 1.32 + h, 1.394 + h, 0.141, 0, 0.021, m.n, up)
    g.band(iron, base, 1.362 + h, 1.457 + h, 0.098, 0, 0.013, m.n, up)
    g.box(iron, add(base, [-0.2, 0.613, 0.016]), [0.081, 0.593, 0.112], 0.014)
    if (!fine) continue
    const frame: V = [0.983, 0.747 + h, z]
    g.band(iron, frame, -0.009, 0.068, 0.191, 0.114, 0.009, 18, up)
    for (const t of [0.943, 1.202]) {
      g.band(black, base, t + h, t + h + 0.041, 0.236, 0.205, 0.007, m.round, up)
      const peg = add(base, [0.217, t + h + 0.013, 0])
      g.band(oxide, peg, -0.033, 0.046, 0.046, 0, 0.006, 12, side(1))
      socketHead(g, add(peg, [0.046, 0, 0]), X, 0.021)
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8
      const p = at(base, up, 1.351 + h, 0.193 * Math.cos(a), 0.193 * Math.sin(a))
      socketHead(g, p, Y, 0.017)
    }
    const panel: V = [1.198, 1.092 + h, z]
    g.box(iron, panel, [0.066, 0.148, 0.248], 0.012)
    hatch(m, add(panel, [0.032, 0, 0]), side(1), 0.172, 0.099, trim, id ? 'B' : 'A')
  }
  const inlet: V = [0.399, 1.343, -0.282]
  g.band(black, inlet, -0.071, 0.089, 0.083, 0, 0.008, m.n, side(1))
  formedTube(
    g,
    iron,
    [
      [0.981, 1.428, -1.021],
      [0.902, 1.59, -1.002],
      [0.712, 1.661, -0.713],
      [0.599, 1.504, -0.344],
      inlet,
    ],
    0.062,
    0.129,
    m.n,
  )
  const joint: V = [0.449, 1.243, 1.378]
  formedTube(
    g,
    boot,
    [
      [0.981, 1.493, -0.442],
      [1.036, 1.722, -0.346],
      [1.061, 1.629, 0.627],
      [0.792, 1.369, 1.285],
      joint,
    ],
    0.063,
    0.212,
    m.n,
  )
  const pump: V = [0.987, 0.562, 0.059]
  g.band(black, pump, -0.233, 0.169, 0.192, 0, 0.019, m.round, nose)
  g.band(trim, pump, 0.136, 0.241, 0.209, 0, 0.021, m.round, nose)
  g.band(iron, pump, 0.201, 0.297, 0.124, 0, 0.021, m.n, nose)
  const returnPort: V = [0.419, 0.426, 1.004]
  hose(m, add(pump, [0, -0.03, 0.261]), [1.176, 0.702, 0.822], [0.734, 0.641, 0.833], returnPort, 0.042)
  if (!fine) return
  const connection: V = [0.994, 1.074, -0.667]
  formedTube(
    g,
    bronze,
    [connection, [1.142, 1.204, -0.754], [1.086, 1.053, -0.894], [0.997, 1.043, -1.049]],
    0.039,
    0.079,
    10,
  )
  g.band(black, joint, -0.11, 0.083, 0.093, 0, 0.007, 17, side(1))
  g.band(nickel, joint, 0.022, 0.129, 0.076, 0, 0.009, 6, side(1))
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6
    socketHead(g, at(pump, nose, 0.241, 0.157 * Math.cos(a), 0.157 * Math.sin(a)), Z, 0.019)
  }
}

// The pendant bracket is adjustable in two axes. The service
// disconnect remains hard-wired on the back of the bracket.
function pendant(m: Rig) {
  const { g, fine, paint, trim } = m
  const leg: V = [-0.946, 0.373, -0.614]
  g.box(paint, leg, [0.379, 0.144, 0.476], 0.027)
  g.band(black, leg, 0.041, 0.136, 0.161, 0, 0.021, m.round, up)
  g.band(iron, leg, 0.119, 0.532, 0.086, 0, 0.011, m.n, up)
  g.band(chrome, leg, 0.487, 0.806, 0.059, 0, 0.007, m.n, up)
  g.band(trim, leg, 0.441, 0.593, 0.116, 0, 0.024, m.n, up)
  const axle = add(leg, [0, 0.694, 0])
  trunnion(m, axle, transverse, 0.093, 0.204, iron)
  const c: V = [-0.926, 1.284, -0.571]
  g.loft(
    black,
    [
      [-0.236, 0.193, 0.191, 0.043],
      [-0.179, 0.277, 0.213, 0.049],
      [0.028, 0.281, 0.259, 0.053],
      [0.141, 0.259, 0.244, 0.041],
    ],
    c,
    nose,
  )
  if (fine)
    press(
      g,
      paint,
      c,
      [
        [0.087, 0.534, 0.476, 0.061],
        [0.167, 0.557, 0.501, 0.059],
        [0.194, 0.546, 0.475, 0.052],
        [0.208, 0.503, 0.434, 0.043, iron],
        [0.211, 0.477, 0.411, 0.037, zinc],
        [0.203, 0.471, 0.405, 0.039, boot],
      ],
      6,
      true,
    )
  else g.box(paint, add(c, [0, 0, 0.128]), [0.516, 0.442, 0.158], 0.037)
  const meter = add(c, [-0.073, 0.054, 0.208])
  g.box(iron, meter, [0.274, 0.221, 0.067], 0.016)
  g.box(darkPane, add(meter, [0, 0, 0.032]), [0.239, 0.183, 0.041], 0.007)
  for (const s of sides) {
    const p = add(c, [0.151, 0.079 * s + 0.036, 0.201])
    g.band(black, p, -0.041, 0.034, 0.073, 0, 0.006, m.n, nose)
    g.band(zinc, p, 0.021, 0.049, 0.069, 0, 0.006, m.n, nose)
    g.band(s > 0 ? chalk : darkPane, p, 0.038, 0.056, 0.055, 0, 0.004, m.n, nose)
    if (!fine) continue
    g.beam(s > 0 ? red : stripe, add(p, [0, 0, 0.056]), add(p, [0.021 * s, 0.041, 0.06]), 0.012, 0.008)
    for (let j = 0; j < 8; j++) {
      const a = 0.114 + j * 0.332
      const q = at(p, nose, 0.057, 0.042 * Math.cos(a), 0.042 * Math.sin(a))
      g.pipe(s > 0 ? black : chrome, add(q, [0, 0, -0.005]), add(q, [0, 0, 0.003]), 0.0034, 6)
    }
  }
  const stop = add(c, [-0.162, -0.129, 0.206])
  g.band(stripe, stop, -0.023, 0.016, 0.051, 0, 0.008, m.n, nose)
  g.band(boot, stop, 0.009, 0.051, 0.023, 0, 0.003, m.n, nose)
  g.band(red, stop, 0.048, 0.076, 0.038, 0, 0.008, m.n, nose)
  for (let i = 0; i < 4; i++) {
    const p = add(c, [i * 0.072 - 0.062, -0.128, 0.206])
    g.band(iron, p, -0.014, 0.024, 0.031, 0, 0.004, m.n, nose)
    g.band(i === 0 ? amber : boot, p, 0.022, 0.043, 0.021, 0, 0.004, m.n, nose)
  }
  // Independent disconnect, sealed cable and clamp. A flared folded
  // visor sheds drips without blocking access to either analogue dial.
  const box: V = [-0.936, 0.861, -1.059]
  g.box(paint, box, [0.347, 0.461, 0.317], 0.041)
  hatch(m, add(box, [-0.169, 0, 0]), side(-1), 0.236, 0.341, primer)
  g.beam(iron, add(box, [0, 0.036, 0.091]), add(leg, [0, 0.278, -0.017]), 0.106, 0.14, 0.009)
  const flex: V = [-0.981, 1.178, -0.783]
  hose(
    m,
    flex,
    add(flex, [-0.201, 0.053, -0.127]),
    [-1.1, 1.189, -1.408],
    [-0.927, 1.057, -1.104],
    0.036,
    cold,
  )
  g.loft(
    iron,
    [
      [-0.144, 0.273, 0.021, 0.008, 0, 0.183],
      [0.071, 0.296, 0.032, 0.009, 0, 0.248],
      [0.309, 0.28, 0.022, 0.009, 0, 0.231],
    ],
    c,
    nose,
  )
  for (const s of sides) {
    const v = add(c, [s * 0.234, 0, 0.133])
    formedTube(
      g,
      iron,
      [
        add(v, [0, -0.193, 0]),
        add(v, [s * 0.051, -0.176, 0.226]),
        add(v, [s * 0.054, 0.119, 0.229]),
        add(v, [s * 0.011, 0.197, 0.006]),
      ],
      0.019,
      0.061,
      fine ? 11 : 6,
    )
  }
  if (!fine) return
  stamp(g, 'R1', add(meter, [-0.043, 0.025, 0.0525]), 0.068, ready, X, Y, 0.001)
  for (let j = 0; j < 10; j++) {
    const p = add(meter, [-0.088 + j * 0.019, -0.051, 0.053])
    g.box(j > 6 ? iron : ready, p, [0.012, 0.019, 0.003])
  }
  for (const s of sides) {
    const boss = add(c, [0.207 * s, 0.219, 0.195])
    g.band(oxide, boss, -0.051, 0.107, 0.043, 0, 0.009, 12, nose)
    socketHead(g, add(boss, [0, 0, 0.107]), Z, 0.019)
    const peg = add(leg, [s * 0.146, 0.051, 0.163])
    g.band(black, peg, -0.016, 0.069, 0.041, 0, 0.006, 12, up)
    socketHead(g, add(peg, [0, 0.069, 0]), Y, 0.017)
  }
  const bottom = add(box, [0, -0.216, 0.014])
  hose(
    m,
    bottom,
    add(bottom, [0.108, -0.397, -0.013]),
    [-0.379, 0.489, -0.893],
    [-0.318, 0.873, -0.947],
    0.022,
  )
  const isolator = add(box, [-0.18, 0.03, 0])
  g.band(black, isolator, -0.029, 0.061, 0.098, 0, 0.009, m.round, side(-1))
  g.box(red, add(isolator, [-0.067, 0, 0]), [0.044, 0.039, 0.16], 0.009)
  socketHead(g, add(isolator, [-0.089, 0, 0]), [-1, 0, 0], 0.014)
}

function gallery(m: Rig) {
  const { g, fine, paint } = m
  const drain: V = [0, 0.444, 1.704]
  g.box(iron, drain, [1.218, 0.117, 0.086], 0.009)
  // Drop apron on the collection edge. Irregular steel witness marks
  // and oxide streaks start at real clamp holes.
  for (const s of sides) {
    const v = add(drain, [s * 0.415, -0.041, 0.019])
    g.box(boot, v, [0.247, 0.21, 0.077], 0.011)
    const stud = add(v, [0, -0.081, 0.017])
    g.box(oxide, stud, [0.204, 0.036, 0.072], 0.009)
    if (!fine) continue
    for (const q of sides) {
      const p = add(stud, [q * 0.068, 0, 0.036])
      socketHead(g, p, Z, 0.012)
      weep(g, p, [0.002, -0.017, 0], Z, 0.019, s * 5 + q)
    }
  }
  const switchbox: V = [-0.518, 0.667, 0.137]
  g.box(iron, switchbox, [0.268, 0.273, 0.264], 0.026)
  hatch(m, add(switchbox, [0, 0, 0.131]), nose, 0.207, 0.213, paint, 'B')
  hose(
    m,
    add(switchbox, [0, 0.122, 0]),
    [-0.607, 1.111, 0.127],
    [-0.777, 0.91, 0.152],
    [-0.81, 1.209, -0.554],
    0.031,
  )
  for (const s of sides) {
    const p: V = [s * 0.559, 0.719, -0.668]
    g.box(black, p, [0.168, 0.337, 0.736], 0.017)
    const tube = add(p, [s * 0.029, 0.074, 0.192])
    formedTube(
      g,
      s === 1 ? bronze : line,
      [tube, [s * 0.624, 1.042, -0.453], [s * 0.614, 1.23, -1.151], [s * 0.353, 1.207, -1.526]],
      0.041,
      0.114,
      fine ? 12 : 6,
    )
    if (!fine) continue
    const f = side(s)
    hatch(m, at(p, f, 0.084, -0.01, 0.003), f, 0.659, 0.231, iron)
    for (const t of sides) {
      const p: V = [s * 0.355, 1.251 + t * 0.111, -1.232]
      g.pipe(zinc, p, [s * 0.599, 1.226 + t * 0.051, -1.122], 0.048, 10)
    }
  }
  if (!fine) return
  for (const x of [-0.209, 0, 0.209]) {
    const p: V = [x, 0.443, 1.747]
    g.box(ash, p, [0.149, 0.064, 0.029], 0.006)
    for (const t of sides) {
      const v = add(p, [0.044 * t, 0.011, 0.0145])
      socketHead(g, v, Z, 0.011)
      weep(g, v, [0.001, -0.029, 0], Z, 0.017, 33 + t)
    }
  }
  const box: V = [0.061, 0.48, 0.181]
  for (let j = 0; j < 7; j++) {
    const p = add(box, [-0.228 + j * 0.078, 0, 0.022])
    g.box(j === 0 ? oxide : zinc, p, [0.053, 0.121, 0.041], 0.006)
    const v = add(p, [-0.012, 0.036, 0.0205])
    scuff(g, v, add(v, [0.019, -0.041, 0]), Z, 0.013, 61 + j)
  }
  forge(
    g,
    iron,
    [0.407, 0.709, -1.581],
    nose,
    [
      [-0.246, 0.114, 0.104],
      [-0.176, 0.137, 0.137],
      [0.016, 0.135, 0.134],
      [0.159, 0.087, 0.089],
    ],
    17,
  )
  g.band(nickel, [0.407, 0.709, -1.581], -0.268, -0.223, 0.079, 0, 0.009, 14, nose)
  formedTube(
    g,
    black,
    [
      [0.389, 0.718, -1.661],
      [0.569, 0.919, -1.462],
      [0.566, 0.724, -1.193],
      [0.553, 0.613, -0.947],
    ],
    0.064,
    0.112,
    12,
  )
  for (let j = 0; j < 13; j++) {
    const p: [number, number, number] = [
      1.043 + (0.015 * j) / 13,
      1.693 - j * 0.0067,
      -0.196 + j * 0.058,
    ]
    const axis: Axes = [[0, -0.1, 0.994987437], X, [0, 0.994987437, 0.1]]
    g.band(j % 4 ? ash : iron, p, -0.019, 0.021, 0.074, 0.047, 0.003, 14, axis)
  }
}

// Last-stage service hardware and heat paths on the accessible flank.
function plumbing(m: Rig) {
  const { g, fine, paint } = m
  const frame: V = [1.209, 0.282, -0.612]
  g.box(black, frame, [0.074, 0.14, 1.23], 0.017)
  const scroll: V = [0.977, 0.604, 0.047]
  g.band(zinc, scroll, -0.261, 0.093, 0.151, 0, 0.011, m.n, nose)
  for (let j = 0; j < 6; j++) {
    const z = -0.188 + j * 0.052
    g.band(j % 2 ? iron : oxide, scroll, z, z + 0.032, 0.19, 0.141, 0.004, m.n, nose)
  }
  const box: V = [0.957, 0.668, -1.311]
  g.box(black, box, [0.382, 0.448, 0.198], 0.024)
  hatch(m, add(box, [0, -0.024, -0.098]), aft, 0.299, 0.304, paint)
  // Feed enters the annular swivel through a pressure regulator.
  const swivel: V = [0.428, 1.165, 0.141]
  g.band(black, swivel, -0.07, 0.151, 0.104, 0, 0.017, m.round, side(1))
  g.band(oxide, swivel, 0.081, 0.167, 0.084, 0, 0.009, 6, side(1))
  formedTube(
    g,
    iron,
    [add(swivel, [0.093, 0, 0]), [0.727, 1.194, 0.235], [0.846, 0.861, 0.314], [0.977, 0.643, 0.213]],
    0.041,
    0.139,
    fine ? 14 : 6,
  )
  if (!fine) return
  for (let j = -4; j <= 4; j++) {
    const p = add(frame, [0.037, 0.009, 0.124 * j])
    const q = add(p, [0.011, 0.036, -0.019])
    g.box(j === 0 ? ash : iron, p, [0.022, 0.121, 0.081], 0.007)
    socketHead(g, q, X, 0.011)
    weep(g, q, [0, -0.063, 0.003], X, 0.017, 41 + j)
  }
  for (const s of sides) {
    const p = add(box, [s * 0.091, -0.126, -0.077])
    hose(
      m,
      p,
      add(p, [s * 0.241, -0.117, -0.156]),
      [0.281 + s * 0.134, 0.438, -1.663],
      [0.387, 0.679 + s * 0.039, -1.631],
      0.017,
      cold,
    )
    const saddle: V = [s * 0.281, 0.812, -1.491]
    const lug = add(saddle, [s * 0.198, -0.174, 0.241])
    g.beam(paint, saddle, lug, 0.141, 0.166, 0.023)
    trunnion(m, lug, transverse, 0.089, 0.079, iron)
    for (let k = 0; k < 4; k++) {
      const p = at(bore, radial((s > 0 ? 0.169 : 0.626) * tau + 0.171 * k), -1.468, 0.392, 0)
      const f = radial((s > 0 ? 0.169 : 0.626) * tau + 0.171 * k)
      g.loft(
        k === 2 ? oxide : iron,
        [
          [-0.224, 0.026, 0.018, 0.004, -0.064],
          [-0.109, 0.041, 0.024, 0.006, -0.024],
          [0.096, 0.036, 0.024, 0.007],
        ],
        p,
        f,
      )
    }
    // The removable inlet screen has two clamped catches.
    const p2: V = [s * 0.274, 1.103, -1.786]
    g.box(iron, p2, [0.087, 0.159, 0.116], 0.014)
    for (const t of sides) socketHead(g, add(p2, [0, t * 0.041, -0.058]), aft[0], 0.018)
  }
  // Supply bypass and small-bore inspection return.
  const pressure: V = [0.986, 1.027, -0.037]
  formedTube(
    g,
    bronze,
    [
      [1.138, 1.092, -0.413],
      [1.206, 0.957, -0.249],
      pressure,
      [0.861, 1.078, 0.197],
      [0.573, 1.152, 0.132],
    ],
    0.023,
    0.109,
    9,
  )
  for (let j = 0; j < 12; j++) {
    const a = ((j + 0.17) * tau) / 12
    const f = radial(a),
      out = rim(a)
    const p = at(bore, f, 1.814, 0.387, 0)
    const q = at(bore, f, 1.814, 0.391, 0)
    g.box(iron, p, [0.066, 0.018, 0.043], 0.006, f)
    socketHead(g, at(q, out, 0.005, 0, 0.001), out[0], 0.009)
  }
}
