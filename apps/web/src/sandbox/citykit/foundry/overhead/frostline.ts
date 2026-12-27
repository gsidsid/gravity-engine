// Vacuum transfer through an insulated inverted siphon. A low-point
// knockout trap and pulse bank keep frozen cake out of the discharge.
// Each suspended knee has a return for the expansion of the hot liner.
import { add, along, mul, sub, Y, Z, type V, type Shell, type Axes } from '../../../vessel/geometry'
import { formedTube, metal, route } from '../../../port/metalwork'
import { stamp } from '../../civic/joinery.ts'
import { front, lateral, mercury, sides, socketHead, steel, strand, tau, vertical } from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import { ashSeat, ashEnd, inward, throat } from './breech.ts'
import {
  aft,
  boltRing,
  charcoal,
  dog,
  down,
  heat,
  kingpin,
  lettering,
  loom,
  mill,
  nut,
  polar,
  tar,
  zinc,
} from './hardware.ts'

const dark = metal.satin(0x393e43)
const porcelain = metal.ceramic(0xa2a7a5)
const iron = metal.grit(0x565b58)
const jacket = metal.enamel(0x49545b)
const copper = metal.satin(0x7b6050)
const fire = metal.enamel(0x713f35)
const glint = metal.optic(0xdeb48a)
const low: V = [-0.973, 4.618, 0.242]
const path: V[] = [
  [-3.488, 5.55, -0.066],
  [-2.802, 5.55, -0.066],
  [-1.792, 4.618, 0.242],
  [1.26, 4.618, 0.242],
  [2.861, 5.55, -0.066],
  [3.498, 5.55, -0.066],
]
const bend = 0.591

function knees(g: Shell, fine: boolean) {
  for (const s of sides) {
    const p = ashSeat(s)
    const tip = add(p, [-0.157 * s, -1.027, -0.019])
    // The seat straddles the conduit. Separate cast cheek plates close
    // around the bearing. A broad opening exposes the expansion bellows.
    g.box(iron, add(p, [0, -0.097, 0]), [0.944, 0.194, 1.213], 0.012)
    g.box(charcoal, add(p, [0, -0.215, 0]), [0.783, 0.08, 1.091], 0.011)
    const bolt = ashEnd(s)
    const axis = inward(s)
    const n = fine ? 42 : 12
    g.turn(
      dark,
      bolt,
      [
        [0.329, 0.195],
        [0.335, 0.287],
        [0.395, 0.349],
        [0.617, 0.363],
        [0.679, 0.339],
        [0.699, 0.314],
        [0.685, 0.264],
        [0.546, 0.218],
        [0.329, 0.195],
      ],
      n,
      axis,
    )
    for (const t of sides) {
      const z = p[2] + t * 0.454
      g.loft(
        jacket,
        [
          [-1.267, 0.166, 0.054, 0.021, -0.031 * s, 0.081],
          [-1.047, 0.21, 0.077, 0.027, -0.15 * s, 0.043],
          [-0.667, 0.134, 0.075, 0.011, -0.074 * s, 0.029],
          [-0.38, 0.276, 0.086, 0.018, 0, 0],
          [-0.291, 0.347, 0.09, 0.019, 0, 0],
          [-0.206, 0.364, 0.099, 0.03, 0, 0],
        ],
        [p[0], p[1], z],
        vertical,
      )
      const ear: V = [p[0] - 0.049 * s, 5.729, z - 0.067]
      const ax = t === 1 ? front : aft
      g.band(zinc, ear, -0.146, 0.141, 0.096, 0, 0.009, n, ax)
      kingpin(g, add(ear, [0, 0, t * 0.118]), ax, 0.158, fine, porcelain)
      const q = add(tip, [-0.041 * s, 0.213, t * 0.443])
      const a = add(q, [s * 0.311, -0.011, 0])
      g.pipe(steel, q, a, 0.022, fine ? 14 : 7)
      if (!fine) continue
      for (const k of sides) {
        nut(g, add(p, [0.419 * k, -0.194, t * 0.498]), down, 0.026, true)
        const u = add(ear, [0.131 * k, 0.164, t * 0.101])
        g.pipe(dog, add(u, [0, 0, -t * 0.102]), u, 0.036, 13)
        socketHead(g, u, ax[0], 0.018)
      }
    }
    g.band(charcoal, [s * 2.741, 5.722, 0], -0.593, 0.444, 0.092, 0, 0.011, n, front)
    g.band(dog, [s * 2.741, 5.722, 0], -0.411, 0.312, 0.174, 0, 0.021, n, front)
    const elbow = add(p, [0.237 * s, -0.733, -0.03])
    g.box(dark, elbow, [0.17, 1.021, 0.571], 0.029)
    g.box(copper, add(elbow, [0.07 * s, -0.006, 0.274]), [0.121, 0.553, 0.141], 0.015)
    if (!fine) continue
    for (let k = 0; k < 7; k++) {
      const c = add(elbow, [0.07 * s, -0.209 + k * 0.07, 0.341])
      g.box(zinc, c, [0.139, 0.031, 0.044], 0.004)
    }
    g.band(zinc, bolt, 0.493, 0.515, 0.365, 0.341, 0.004, n, axis)
    boltRing(g, bolt, axis, 0.686, 0.299, 8, 0.019, 0.22)
    for (const t of sides) {
      const x = bolt[0] - s * 0.55
      formedTube(
        g,
        loom,
        [
          [x, 5.64, t * 0.231],
          [x - s * 0.103, 6.194, t * 0.319],
          [s * 2.932, 6.47, t * 0.42],
        ],
        0.029,
        0.132,
        11,
      )
    }
  }
}

// Annular boots and clips follow the true centreline through both changes
// of grade. At the bends, each bellows is normal to the instantaneous tangent.
function jacketed(g: Shell, fine: boolean) {
  formedTube(g, dark, path, 0.247, bend, fine ? 34 : 12)
  const stations = route(path, bend, 13)
  const n = fine ? 32 : 10
  for (let i = 2; i < stations.length - 2; i++) {
    const { p, tangent } = stations[i]
    const axis = along(p, add(p, tangent))
    if (!fine && i % 3 !== 0) continue
    g.band(i % 4 === 0 ? steel : jacket, p, -0.023, 0.023, 0.283, 0.228, 0.009, n, axis)
  }
  // Sections of removable insulation between the folds. Their ends leave
  // a short black expansion gap and exposed metal coupling under the lip.
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1].p,
      b = stations[i].p,
      d = Math.hypot(...sub(b, a))
    if (d < 0.333) continue
    const axis = along(a, b),
      amount = d > 1.6 ? 3 : 1
    for (let k = 0; k < amount; k++) {
      const x = 0.071 + (d * k) / amount,
        y = -0.07 + (d * (k + 1)) / amount
      if (y - x < 0.083) continue
      g.band(k === 1 ? iron : porcelain, a, x, y, 0.302, 0.234, 0.016, n, axis)
      for (const t of [x - 0.013, y - 0.017]) g.band(zinc, a, t, t + 0.03, 0.318, 0.263, 0.005, n, axis)
      if (!fine) continue
      const elbow = i % 2 === 1 ? 1 : -1
      const w = polar(a, axis, x + 0.02, 0.34 * elbow, 0.303)
      const q = polar(a, axis, y - 0.02, 0.34 * elbow, 0.303)
      g.beam(copper, w, q, 0.029, 0.021, 0.003)
      for (const t of [0.21, 0.63]) {
        const z = x + (y - x) * t
        g.band(tar, a, z, z + 0.024, 0.305, 0.293, 0.002, n, axis)
      }
      const seam = polar(a, axis, x + 0.034, 2, 0.301)
      const end = polar(a, axis, y - 0.034, 2, 0.301)
      g.beam(zinc, seam, end, 0.017, 0.026, 0.003)
    }
  }
  for (const s of sides) throat(g, s, fine)
}

function trap(g: Shell, fine: boolean) {
  const n = fine ? 48 : 12
  // A ceramic liner drops forwards from behind an armoured retainer.
  // The split breech is tilted clear of the low sludge bleed.
  g.loft(
    jacket,
    [
      [-0.958, 0.244, 0.285, 0.083, 0, 0.147],
      [-0.778, 0.479, 0.461, 0.146, 0, 0.074],
      [-0.467, 0.547, 0.506, 0.113, 0, 0.021],
      [0.19, 0.539, 0.501, 0.126],
      [0.397, 0.448, 0.457, 0.123],
      [0.446, 0.387, 0.416, 0.095],
    ],
    low,
    front,
  )
  g.turn(
    dark,
    low,
    [
      [0.229, 0],
      [0.23, 0.36],
      [0.391, 0.419],
      [0.412, 0.455],
      [0.536, 0.459],
      [0.576, 0.434],
      [0.58, 0.309],
      [0.552, 0.293],
      [0.51, 0.277],
      [0.51, 0],
    ],
    n,
    front,
  )
  g.band(fire, low, 0.474, 0.497, 0.471, 0.421, 0.004, n, front)
  g.band(steel, low, 0.491, 0.529, 0.291, 0, 0.006, n, front)
  g.band(charcoal, low, 0.528, 0.547, 0.258, 0, 0.006, n, front)
  g.band(mercury, low, 0.541, 0.552, 0.183, 0, 0.003, n, front)
  g.band(heat, low, 0.547, 0.572, 0.203, 0.177, 0.004, n, front)
  for (const s of sides) {
    g.beam(
      jacket,
      add(low, [0.075 * s, -0.182, 0.576]),
      add(low, [0.075 * s, 0.183, 0.576]),
      0.036,
      0.038,
      0.004,
    )
  }
  const base = add(low, [0, -0.518, -0.327])
  g.loft(
    iron,
    [
      [-0.211, 0.17, 0.134, 0.019],
      [-0.159, 0.219, 0.161, 0.022],
      [-0.131, 0.227, 0.198, 0.041],
      [-0.034, 0.294, 0.246, 0.031],
      [0.062, 0.371, 0.339, 0.048],
    ],
    base,
    vertical,
  )
  g.band(dog, base, 0.156, 0.259, 0.173, 0, 0.014, n, down)
  g.band(fire, base, 0.215, 0.253, 0.201, 0.166, 0.006, n, down)
  g.band(tar, base, 0.253, 0.281, 0.132, 0, 0.006, n, down)
  if (!fine) return
  boltRing(g, low, front, 0.578, 0.383, 10, 0.029, 0.34, mill)
  boltRing(g, base, down, 0.253, 0.176, 8, 0.012, 0.23)
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16
    g.beam(
      i === 1 ? glint : zinc,
      polar(low, front, 0.553, a, 0.214),
      polar(low, front, 0.551, a, 0.247),
      0.011,
      0.018,
    )
  }
  for (const s of sides) {
    const lock = add(low, [s * 0.392, 0.055, 0.489])
    g.box(frameSteel, lock, [0.222, 0.293, 0.181], 0.019)
    const pin = add(lock, [s * 0.071, 0.032, 0.001])
    g.band(dog, pin, -0.207, 0.174, 0.063, 0, 0.007, 26, vertical)
    g.band(copper, pin, -0.092, -0.019, 0.074, 0.054, 0.006, 20, vertical)
    nut(g, add(pin, [0, 0.174, 0]), vertical, 0.044, true)
    weep(g, add(lock, [-s * 0.039, 0.075, 0.0905]), [-0.007, -0.162, 0], Z, 0.034, s + 77)
  }
}

const frameSteel = metal.satin(0x737772)

export function frostAsh(g: Shell, fine: boolean) {
  knees(g, fine)
  jacketed(g, fine)
  trap(g, fine)
  stays(g, fine)
  pulseBank(g, fine)
  purge(g, fine)
}

// Return ties in two planes keep the thermal joints out of tension.
// Spring barrels at the clevis ends expose the adjustment thread. They
// absorb differential expansion of the liner and steel carrier.
function stays(g: Shell, fine: boolean) {
  const n = fine ? 19 : 7
  for (const s of sides) {
    const p = ashSeat(s)
    const terminal: V = s === 1 ? [0.71, 4.761, 0.227] : [-0.973, 4.926, 0.031]
    const arm = add(p, [-s * 0.305, -0.281, 0])
    g.box(dark, arm, [0.223, 0.245, 1.281], 0.027)
    g.box(steel, terminal, [0.293, 0.317, 1.242], 0.023)
    const spread: V = [terminal[0], terminal[1] + 0.131, terminal[2]]
    g.band(iron, spread, -0.667, 0.654, 0.106, 0, 0.008, n, front)
    for (const t of sides) {
      const q = add(spread, [0, 0, t * 0.518])
      const seat = add(arm, [0, 0, t * 0.512])
      const axis = along(seat, q),
        span = Math.hypot(...sub(q, seat))
      g.band(zinc, seat, -0.023, span + 0.052, 0.038, 0, 0.004, n, axis)
      g.band(tar, seat, 0.182, 0.58, 0.079, 0, 0.009, n, axis)
      g.band(mill, seat, 0.571, 0.675, 0.081, 0.033, 0.012, n, axis)
      g.band(fire, seat, 0.118, 0.24, 0.103, 0.025, 0.014, n, axis)
      const swivel = add(seat, [0, 0, 0.117 * t])
      kingpin(g, swivel, t > 0 ? front : aft, 0.101, fine, dog)
      const bottom = add(q, [0, 0, 0.118 * t])
      kingpin(g, bottom, t > 0 ? front : aft, 0.114, fine, heat)
      if (fine) {
        const frame: Axes = along(seat, q)
        const wound = Array.from({ length: 148 }, (_, i) =>
          polar(seat, frame, 0.266 + (0.286 * i) / 147, (tau * 7 * i) / 147, 0.085),
        )
        strand(g, copper, wound, 0.012, 7)
        for (let k = 0; k < 7; k++)
          g.band(zinc, seat, 0.67 + k * 0.022, 0.681 + k * 0.022, 0.048, 0.033, 0.002, 12, frame)
        g.band(jacket, seat, span - 0.412, span - 0.182, 0.054, 0.033, 0.008, 18, frame)
        nut(g, add(q, mul(frame[0], -0.381)), frame, 0.053, true)
      }
    }
  }
}

// Backflush receiver. Three small accumulators supply short pulses rather
// than holding the hot section at a continuous high pressure.
function pulseBank(g: Shell, fine: boolean) {
  const base: V = [0.398, 4.967, -0.367],
    n = fine ? 22 : 8
  g.box(jacket, add(base, [0, -0.026, 0]), [1.006, 0.164, 0.537], 0.026)
  g.box(dark, add(base, [0, 0.441, -0.172]), [0.967, 0.062, 0.057], 0.008)
  const header: V = add(base, [0, 0.725, -0.014])
  g.band(steel, header, -0.516, 0.561, 0.063, 0, 0.011, n, lateral)
  for (const s of sides) {
    g.band(charcoal, header, 0.486, 0.555, 0.096, 0, 0.013, n, s > 0 ? lateral : inward(1))
    nut(g, add(header, [0.552 * s, 0, 0]), s > 0 ? lateral : inward(1), 0.051, fine)
  }
  for (const k of [-1, 0, 1]) {
    const p = add(base, [k * 0.323, 0, -0.029])
    g.turn(
      k === -1 ? copper : porcelain,
      p,
      [
        [0.034, 0],
        [0.036, 0.082],
        [0.071, 0.113],
        [0.139, 0.141],
        [0.551, 0.141],
        [0.594, 0.133],
        [0.643, 0.099],
        [0.664, 0.043],
        [0.695, 0.043],
        [0.696, 0],
      ],
      n,
      vertical,
    )
    for (const u of [0.162, 0.467]) {
      g.band(jacket, p, u, u + 0.041, 0.151, 0.131, 0.004, n, vertical)
      g.pipe(dog, add(p, [0, u + 0.016, -0.172]), add(p, [0, u + 0.016, -0.118]), 0.032, n)
    }
    g.band(heat, p, 0.613, 0.691, 0.071, 0.032, 0.009, n, vertical)
    if (!fine) continue
    const k1 = k + 0.18
    for (let i = 0; i < 3; i++) {
      const a = k1 * 0.35 + (i - 1) * 0.68
      g.pipe(mill, polar(p, vertical, 0.124, a, 0.14), polar(p, vertical, 0.593, a, 0.141), 0.009, 9)
    }
    const plate = add(p, [0, 0.358, -0.134])
    g.box(metal.enamel(0x32383b), plate, [0.159, 0.154, 0.026], 0.011)
    stamp(
      g,
      k === -1 ? '1' : k === 0 ? '2' : '3',
      add(plate, [0, 0, -0.013]),
      0.085,
      lettering,
      [-1, 0, 0],
      Y,
      0.0012,
    )
  }
  // Shut-off cock under a corrugated steel shield, off-centre to leave
  // working access to the pressure switches.
  const chute: V = [0.294, 5.629, -0.654]
  g.loft(
    frameSteel,
    [
      [-0.528, 0.039, 0.274, 0.021],
      [0.419, 0.041, 0.277, 0.022],
      [0.553, 0.043, 0.224, 0.017, 0.048],
    ],
    add(chute, [0, 0.21, 0.253]),
    lateral,
  )
  for (const s of sides) {
    const x = chute[0] + 0.368 * s
    g.beam(zinc, [x, 4.936, -0.502], [x, 5.856, -0.616], 0.048, 0.047, 0.007)
  }
  formedTube(
    g,
    heat,
    [
      [0.871, 5.689, -0.381],
      [1.111, 5.687, -0.411],
      [1.183, 4.793, -0.287],
      [1.151, 4.688, 0.12],
    ],
    0.04,
    0.115,
    fine ? 16 : 7,
  )
  if (!fine) return
  for (let k = 0; k < 11; k++) {
    const x = chute[0] - 0.487 + k * 0.09
    g.beam(dark, [x, 5.886, -0.646], [x + 0.004, 5.875, -0.151], 0.019, 0.029, 0.004)
  }
  const cock: V = [1.138, 5.292, -0.381]
  g.band(iron, cock, -0.071, 0.131, 0.08, 0, 0.009, 18, aft)
  g.band(fire, cock, 0.107, 0.137, 0.139, 0.114, 0.006, 22, aft)
  for (let i = 0; i < 4; i++) {
    g.pipe(
      mill,
      polar(cock, aft, 0.122, (tau * i) / 4, 0.038),
      polar(cock, aft, 0.124, (tau * i) / 4, 0.132),
      0.012,
      9,
    )
  }
  nut(g, add(cock, [0, 0, -0.131]), aft, 0.039, true)
}

function purge(g: Shell, fine: boolean) {
  const p: V = [-0.983, 5.239, 0.053]
  g.loft(
    dark,
    [
      [-0.227, 0.339, 0.356, 0.023],
      [-0.079, 0.359, 0.362, 0.028],
      [0.069, 0.295, 0.23, 0.076],
    ],
    p,
    vertical,
  )
  g.box(copper, add(p, [-0.016, 0.047, 0.033]), [0.326, 0.102, 0.325], 0.019)
  const panel: V = [-1.066, 4.446, -0.691]
  g.box(jacket, panel, [0.632, 0.386, 0.165], 0.026)
  g.box(dark, add(panel, [0, 0, -0.076]), [0.561, 0.327, 0.057], 0.017)
  g.box(zinc, add(panel, [-0.087, 0.018, -0.106]), [0.248, 0.24, 0.038], 0.009)
  for (const s of sides) {
    const x = panel[0] + 0.26 * s
    g.pipe(dog, [x, 4.269, -0.786], [x, 4.638, -0.786], 0.027, fine ? 14 : 7)
  }
  // Heated tube follows the underside of the siphon, with a visible
  // bleed loop and bolted split collars. The short loop avoids the trap.
  const start: V = [-2.62, 5.647, -0.381],
    end: V = [2.789, 5.744, -0.464]
  formedTube(
    g,
    heat,
    [start, [-1.957, 4.738, -0.39], [-1.175, 4.351, -0.6]],
    0.037,
    0.22,
    fine ? 16 : 7,
  )
  formedTube(
    g,
    zinc,
    [
      [-0.899, 4.388, -0.611],
      [-0.37, 4.077, -0.434],
      [1.37, 4.077, -0.332],
      [2.656, 5.131, -0.408],
      end,
      [2.734, 5.718, -0.073],
    ],
    0.058,
    0.159,
    fine ? 20 : 8,
  )
  for (const x of [-0.411, 0.319, 1.047]) {
    const h: V = [x, 4.078, -0.392 + 0.058 * x]
    g.band(copper, h, -0.053, 0.063, 0.085, 0, 0.008, fine ? 16 : 6, lateral)
    g.beam(steel, h, [x, 4.477, 0.123], 0.043, 0.049, 0.007)
    if (fine) nut(g, add(h, [0, -0.08, 0]), down, 0.027, true)
  }
  if (!fine) return
  stamp(g, 'A31', add(panel, [-0.089, 0.021, -0.125]), 0.092, lettering, [-1, 0, 0], Y, 0.0012)
  for (let k = 0; k < 8; k++) {
    const y = panel[1] - 0.093 + k * 0.028
    g.box(k === 6 ? fire : steel, [panel[0] + 0.132, y, -0.803], [0.159, 0.013, 0.029], 0.003)
  }
  const pipe = [
    [-2.884, 6.412, -0.623],
    [-2.602, 5.814, -0.669],
    [-1.442, 4.867, -0.702],
    [-0.906, 4.53, -0.719],
  ] as V[]
  formedTube(g, loom, pipe, 0.027, 0.22, 11)
  const onTop = add(p, [0.102, 0.091, 0.079])
  g.band(charcoal, onTop, -0.068, 0.136, 0.046, 0, 0.004, 19, vertical)
  nut(g, add(onTop, [0, 0.136, 0]), vertical, 0.036, true)
  const right = add(panel, [-0.186, 0.119, -0.125])
  weep(g, right, [0.002, -0.078, 0], aft[0], 0.038, 493)
  scuff(g, add(panel, [-0.203, -0.076, -0.125]), add(panel, [-0.149, -0.05, -0.125]), aft[0], 0.004, 82)
  weld(g, add(panel, [0.08, -0.149, -0.1045]), add(panel, [0.18, -0.149, -0.1045]), aft[0], 0.006)
  for (const s of sides) {
    const x = panel[0] + s * 0.26
    g.band(heat, [x, 4.474, -0.786], -0.076, 0.018, 0.031, 0.024, 0.001, 16, vertical)
  }
}
