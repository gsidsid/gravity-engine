// Geothermal sleeve borer. A heated double casing retains brine behind
// the cutter. Thrust goes into a keyed pair of snow shoes, bypassing the
// insulated side cabinets and the segmental porcelain heat shield.
import { add, X, Y, Z, type V } from '../../vessel/geometry'
import { formedTube, press } from '../../port/metalwork'
import { stamp } from '../civic/joinery.ts'
import { forge, shade, sides, socketHead, tau, vertical } from '../foundry/form.ts'
import { scuff, weld, weep } from '../foundry/wear.ts'
import {
  aft,
  amber,
  ash,
  at,
  black,
  boot,
  bronze,
  ceramic,
  chalk,
  chrome,
  cold,
  darkPane,
  hatch,
  hose,
  iron,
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
  up,
  zinc,
  type Rig,
} from './fabrication.ts'
import { bore, crown, radial, rim } from './cutter.ts'

function keel(m: Rig) {
  const { g, fine, paint, trim } = m
  for (const s of sides) {
    const x = 0.732 * s,
      f = side(s),
      rail: V = [x, 0.211, 0]
    g.loft(
      iron,
      [
        [-2.1, 0.146, 0.091, 0.021],
        [-1.932, 0.213, 0.113, 0.036],
        [-1.576, 0.301, 0.183, 0.056],
        [0.853, 0.332, 0.154, 0.061],
        [1.502, 0.296, 0.137, 0.042],
        [1.809, 0.214, 0.079, 0.028, 0, 0.011],
      ],
      rail,
      nose,
    )
    g.loft(
      black,
      [
        [-1.966, 0.194, 0.036, 0.009, 0, 0.04],
        [-1.603, 0.305, 0.062, 0.012],
        [0.979, 0.334, 0.062, 0.014],
        [1.59, 0.217, 0.044, 0.016, 0, 0.041],
      ],
      [x, 0.114, 0],
      nose,
    )
    // Frozen-in grouser bars bear only with their lower edges.
    for (let j = 0; j < 12; j++) {
      const z = -1.578 + j * 0.261
      const tooth: V = [x, 0, z]
      g.loft(
        j % 3 ? iron : zinc,
        [
          [0, 0.197, 0.044, 0.006],
          [0.059, 0.249, 0.061, 0.012],
          [0.117, 0.237, 0.067, 0.016],
        ],
        tooth,
        vertical,
      )
    }
    const p: V = [x, 0.354, -0.281]
    g.loft(
      paint,
      [
        [-1.603, 0.214, 0.12, 0.036],
        [-1.482, 0.358, 0.172, 0.039],
        [0.614, 0.364, 0.169, 0.031],
        [1.496, 0.308, 0.126, 0.037],
        [1.837, 0.213, 0.087, 0.016],
      ],
      p,
      nose,
    )
    for (const z of [-1.336, -0.21, 1.024]) {
      const q: V = [s * 1.03, 0.293, z]
      g.box(black, q, [0.224, 0.319, 0.478], 0.019)
      g.band(zinc, q, -0.087, 0.163, 0.137, 0, 0.012, m.n, f)
      g.band(iron, q, 0.147, 0.193, 0.11, 0, 0.009, m.n, f)
      if (!fine) continue
      g.band(trim, q, 0.173, 0.204, 0.081, 0, 0.006, 6, f)
      socketHead(g, at(q, f, 0.204, 0, 0), f[0], 0.034)
      for (let j = 0; j < 5; j++) {
        const a = (tau * j) / 5
        g.band(
          black,
          at(q, f, 0.131, 0.11 * Math.cos(a), 0.11 * Math.sin(a)),
          0.01,
          0.063,
          0.014,
          0,
          0.003,
          6,
          f,
        )
      }
    }
    if (!fine) continue
    for (const z of [-1.915, 1.684]) {
      const p: V = [x, 0.307, z]
      g.band(black, p, -0.093, 0.083, 0.137, 0, 0.014, 14, up)
      g.band(oxide, p, 0.051, 0.127, 0.106, 0, 0.011, 12, up)
      g.band(nickel, p, 0.093, 0.148, 0.062, 0, 0.007, 6, up)
      socketHead(g, add(p, [0, 0.148, 0]), Y, 0.034)
    }
    scuff(g, [x - 0.119, 0.266, 1.809], [x + 0.037, 0.249, 1.809], Z, 0.013, 43 + s)
  }
  g.loft(
    black,
    [
      [-1.844, 0.541, 0.104, 0.028, 0, 0.361],
      [-1.569, 0.669, 0.176, 0.049, 0, 0.337],
      [0.33, 0.637, 0.193, 0.054, 0, 0.321],
      [1.39, 0.551, 0.121, 0.037, 0, 0.389],
    ],
    [0, 0, 0],
    nose,
  )
  for (const z of [-1.481, -0.432, 0.241, 1.205]) {
    g.box(iron, [0, 0.331, z], [1.376, 0.206, 0.221], 0.037)
    g.box(zinc, [0, 0.433, z], [1.509, 0.113, 0.13], 0.014)
  }
  const strut: V = [0, 0.493, -0.209]
  g.box(iron, strut, [1.063, 0.174, 2.892], 0.027)
  for (const z of [-1.398, -0.311, 1.021]) {
    const p: V = [0, 0.531, z]
    g.box(black, p, [1.039, 0.123, 0.216], 0.013)
    if (fine) for (const s of sides) socketHead(g, add(p, [s * 0.451, 0.0615, 0]), Y, 0.016)
  }
}

// Heater bands under independent overlapping shells. The annular liner
// continues all the way up to the front scraping seal.
function liner(m: Rig) {
  const { g, fine, paint, trim } = m
  const n = fine ? 52 : 16
  g.band(black, bore, -0.371, 1.644, 0.471, 0.366, 0.013, n, nose)
  g.band(zinc, bore, -0.143, 1.382, 0.521, 0.439, 0.019, n, nose)
  g.band(boot, bore, 1.344, 1.617, 0.507, 0.449, 0.013, n, nose)
  g.band(iron, bore, 1.517, 1.707, 0.545, 0.38, 0.009, n, nose)
  g.band(bronze, bore, 1.644, 1.758, 0.459, 0.379, 0.009, n, nose)
  const count = 8
  for (let j = 0; j < count; j++) {
    const a = ((j + 0.5) * tau) / count,
      u = a - 0.348,
      v = a + 0.348
    const f = radial(a)
    const h = j % 3 === 0 ? 0.083 : 0
    g.turn(
      j === 1 || j === 5 ? trim : paint,
      bore,
      [
        [0.079, 0.502],
        [0.109, 0.578],
        [0.261, 0.656],
        [0.937 + h, 0.653],
        [1.218 + h, 0.58],
        [1.241 + h, 0.493],
      ],
      fine ? 8 : 3,
      nose,
      u,
      v,
    )
    const brow = at(bore, f, 1.342 + h, 0.551, 0)
    g.turn(
      j % 2 ? iron : zinc,
      bore,
      [
        [1.231 + h, 0.482],
        [1.286 + h, 0.56],
        [1.433 + h, 0.584],
        [1.554 + h, 0.549],
        [1.565 + h, 0.471],
      ],
      fine ? 8 : 3,
      nose,
      u + 0.022,
      v - 0.022,
    )
    if (!fine) continue
    const out = rim(a)
    const p = at(bore, f, 0.607, 0.646, 0)
    g.loft(
      black,
      [
        [-0.031, 0.153, 0.311, 0.026],
        [0.026, 0.136, 0.292, 0.017],
      ],
      p,
      out,
    )
    g.loft(
      j === 7 ? oxide : iron,
      [
        [0.017, 0.112, 0.268, 0.016],
        [0.047, 0.103, 0.26, 0.013],
      ],
      p,
      out,
    )
    for (let i = -2; i <= 2; i++) {
      const peg = at(p, out, 0.047, 0.01, 0.08 * i)
      g.box(i === -2 ? zinc : paint, peg, [0.028, 0.153, 0.048], 0.006, out)
    }
    for (const t of sides) {
      const stud = at(brow, out, 0.014, 0.092 * t, 0.048)
      g.band(zinc, stud, -0.017, 0.036, 0.036, 0, 0.007, 10, out)
      socketHead(g, at(stud, out, 0.036, 0, 0), out[0], 0.017)
    }
    const clamp = at(bore, radial((j * tau) / count), 0.713, 0.516, 0)
    const face = rim((j * tau) / count)
    g.box(j === 2 ? iron : oxide, clamp, [0.164, 0.043, 0.976], 0.011, face)
    for (let i = 0; i < 5; i++) {
      const lug = at(clamp, face, 0.079, 0, -0.383 + i * 0.189)
      g.box(black, lug, [0.047, 0.12, 0.073], 0.009, face)
      socketHead(g, at(lug, face, 0.0235, 0, 0), face[0], 0.019)
    }
  }
  // Annular clamping flange under the shield. Two narrow colour bands
  // distinguish the hot contractive liner from the cold supply.
  g.band(iron, bore, -0.243, 0.181, 0.609, 0.47, 0.017, n, nose)
  g.band(black, bore, -0.164, -0.116, 0.629, 0.594, 0.009, n, nose)
  g.band(oxide, bore, -0.026, 0.033, 0.62, 0.586, 0.011, n, nose)
  if (!fine) return
  for (const z of [0.067, 0.163, 1.605]) {
    g.band(
      z > 1 ? nickel : iron,
      bore,
      z - 0.026,
      z + 0.022,
      z > 1 ? 0.561 : 0.638,
      z > 1 ? 0.519 : 0.592,
      0.006,
      n,
      nose,
    )
  }
  for (let i = 0; i < 18; i++) {
    const a = ((i + 0.5) * tau) / 18
    const p = at(bore, radial(a), 1.707, 0.501, 0)
    g.band(boot, p, -0.017, 0.013, 0.029, 0, 0.004, 12, nose)
    socketHead(g, add(p, [0, 0, 0.013]), Z, 0.016)
  }
}

export function geothermal(m: Rig) {
  keel(m)
  liner(m)
  head(m)
  cabinets(m)
  rotaryUnion(m)
  regulator(m)
  trace(m)
  jaws(m)
  crown(m)
}

// A wide sealed pancake rotor puts its output straight into the liner.
// The jacket doubles as a structural bridge between the side cabinets.
function head(m: Rig) {
  const { g, fine, paint, trim } = m
  g.loft(
    iron,
    [
      [-1.899, 0.387, 0.307, 0.124, 0, -0.082],
      [-1.743, 0.676, 0.444, 0.134, 0, -0.047],
      [-1.351, 0.746, 0.524, 0.143],
      [-0.572, 0.711, 0.594, 0.217],
      [-0.301, 0.588, 0.522, 0.217],
    ],
    bore,
    nose,
  )
  g.band(black, bore, -0.716, -0.114, 0.567, 0, 0.014, m.big, nose)
  g.band(trim, bore, -0.47, -0.224, 0.638, 0, 0.023, m.big, nose)
  g.band(iron, bore, -0.302, -0.253, 0.649, 0, 0.009, m.big, nose)
  const bulk: V = [0, 1.267, -1.349]
  g.loft(
    paint,
    [
      [-0.551, 0.447, 0.238, 0.057, 0, -0.037],
      [-0.417, 0.707, 0.297, 0.098],
      [0.017, 0.736, 0.434, 0.188],
      [0.484, 0.653, 0.452, 0.177],
      [0.716, 0.51, 0.36, 0.116],
    ],
    bulk,
    nose,
  )
  const tail: V = [0, 1.001, -1.871]
  g.band(black, tail, -0.091, 0.114, 0.386, 0, 0.023, m.big, nose)
  g.band(zinc, tail, -0.124, -0.063, 0.341, 0.257, 0.009, m.round, nose)
  const p: V = [0, 1.014, -1.968]
  g.band(ash, p, -0.044, 0.08, 0.254, 0, 0.023, m.round, nose)
  for (let j = -3; j <= 3; j++) {
    const x = 0.061 * j,
      h = Math.sqrt(0.254 ** 2 - x * x)
    g.beam(
      j === -2 ? oxide : iron,
      [x, 1.014 + h, -2.023],
      [x + 0.023, 1.014 - h, -1.992],
      0.041,
      0.031,
      0.004,
    )
  }
  for (const s of sides) {
    const pad: V = [s * 0.412, 0.648, -1.7]
    g.box(black, pad, [0.36, 0.419, 0.351], 0.029)
    g.box(iron, add(pad, [0, -0.03, -0.061]), [0.266, 0.259, 0.389], 0.033)
    g.band(oxide, pad, 0.214, 0.294, 0.116, 0, 0.012, m.round, aft)
    g.band(zinc, pad, 0.263, 0.324, 0.066, 0, 0.008, 6, aft)
    const brace: V = [s * 0.291, 1.658, -1.108]
    g.box(black, brace, [0.437, 0.157, 0.933], 0.051)
    g.box(paint, add(brace, [0, 0.057, 0]), [0.369, 0.113, 0.784], 0.029)
    const t = add(brace, [0, 0.117, -0.013])
    hatch(m, t, vertical, 0.297, 0.633, s > 0 ? iron : trim, s < 0 ? 'C1' : '')
    if (!fine) continue
    socketHead(g, add(pad, [0, 0, -0.324]), aft[0], 0.031)
    for (const q of sides) {
      const key = add(brace, [q * 0.165, 0.097, 0.198])
      g.band(iron, key, -0.043, 0.031, 0.031, 0, 0.006, 12, up)
      socketHead(g, add(key, [0, 0.031, 0]), Y, 0.016)
    }
    const ground: V = [s * 0.426, 0.522, -1.025]
    g.box(black, ground, [0.327, 0.213, 1.356], 0.011)
    g.band(oxide, ground, -0.599, 0.586, 0.162, 0, 0.021, 14, nose)
    const a: V = [s * 0.614, 1.446, -1.659],
      b: V = [s * 0.431, 1.493, -1.889]
    formedTube(
      g,
      nickel,
      [a, [s * 0.643, 1.574, -1.753], [s * 0.423, 1.588, -1.907], b],
      0.029,
      0.069,
      10,
    )
    g.pipe(iron, b, [s * 0.317, 1.378, -1.764], 0.034, 10)
  }
  if (!fine) return
  for (let j = 0; j < 14; j++) {
    const a = ((j + 0.166) * tau) / 14
    const p = at(tail, aft, 0.124, 0.299 * Math.cos(a), 0.299 * Math.sin(a))
    socketHead(g, p, aft[0], 0.017)
  }
  // Threaded retaining ring and closed ejector cylinder behind the core.
  g.band(iron, bore, -0.066, 0.154, 0.371, 0, 0.011, m.big, nose)
  g.band(black, bore, 0.08, 0.211, 0.19, 0, 0.009, m.round, nose)
  g.band(nickel, bore, 0.173, 0.248, 0.149, 0, 0.009, m.round, nose)
  g.band(oxide, bore, 0.236, 0.266, 0.093, 0, 0.009, 8, nose)
  for (let k = 0; k < 8; k++) {
    const a = (tau * k) / 8
    const v = at(bore, radial(a), 0.154, 0.271, 0)
    socketHead(g, v, Z, 0.024)
  }
}

// Pump drawers sit below the insulated fluid cassettes. The two sides
// have separate wear surfaces and service interfaces.
function cabinets(m: Rig) {
  const { g, fine, trim, paint } = m
  for (const s of sides) {
    const x = 0.882 * s,
      f = side(s)
    const c: V = [x, 0.864, -0.557]
    g.loft(
      black,
      [
        [-1.247, 0.089, 0.183, 0.026, 0, -0.094],
        [-1.076, 0.26, 0.386, 0.089],
        [0.018, 0.281, 0.411, 0.061],
        [1.172, 0.239, 0.402, 0.064],
        [1.631, 0.184, 0.281, 0.043],
        [1.734, 0.111, 0.128, 0.021, 0, -0.081],
      ],
      c,
      nose,
    )
    g.loft(
      paint,
      [
        [-1.147, 0.181, 0.293, 0.047],
        [-0.982, 0.274, 0.491, 0.071],
        [-0.54, 0.287, 0.493, 0.097],
        [0.866, 0.279, 0.456, 0.079],
        [1.377, 0.252, 0.382, 0.091],
        [1.471, 0.141, 0.227, 0.022],
      ],
      c,
      nose,
    )
    const jacket = add(c, [0, 0.493, -0.387])
    forge(
      g,
      s > 0 ? trim : iron,
      jacket,
      nose,
      [
        [-0.791, 0.111, 0.086],
        [-0.686, 0.239, 0.169],
        [-0.381, 0.26, 0.231],
        [0.423, 0.264, 0.221],
        [0.656, 0.211, 0.184],
        [0.811, 0.123, 0.076],
      ],
      fine ? 24 : 10,
    )
    const end: V = [x, 0.89, 0.868]
    g.loft(
      iron,
      [
        [-0.134, 0.211, 0.346, 0.039],
        [0.076, 0.199, 0.307, 0.043],
        [0.237, 0.166, 0.21, 0.034, 0, -0.047],
      ],
      end,
      nose,
    )
    g.band(black, end, 0.13, 0.29, 0.186, 0, 0.016, m.round, nose)
    g.band(s > 0 ? oxide : trim, end, 0.261, 0.337, 0.147, 0, 0.011, m.round, nose)
    g.band(iron, end, 0.313, 0.389, 0.105, 0, 0.009, m.n, nose)
    g.band(nickel, end, 0.367, 0.42, 0.059, 0, 0.009, 6, nose)
    if (fine) {
      socketHead(g, add(end, [0, 0, 0.42]), Z, 0.029)
      for (let j = 0; j < 6; j++) {
        const a = (tau * j) / 6
        const p = at(end, nose, 0.29, 0.167 * Math.cos(a), 0.167 * Math.sin(a))
        g.band(black, p, -0.031, 0.022, 0.016, 0, 0.004, 6, nose)
      }
    }
    // The outer exchanger is stepped and armoured. Leave a channel
    // behind its bands for the main pipe and the heating trace.
    for (const z of [-1.419, -0.497, 0.361]) {
      const p: V = [x, 0.932, z]
      g.box(iron, p, [0.611, 0.901, 0.111], 0.011)
      g.box(black, at(p, f, 0.284, 0, 0.077), [0.067, 0.718, 0.187], 0.011)
      if (!fine) continue
      for (const q of sides) {
        const key = at(p, f, 0.317, 0.004, q * 0.261)
        g.band(zinc, key, -0.047, 0.034, 0.051, 0, 0.006, 10, f)
        socketHead(g, at(key, f, 0.034, 0, 0), f[0], 0.017)
        weep(g, at(p, f, 0.3175, 0.067, q * 0.244), [0, -0.15, 0.007], f[0], 0.018, z * 137)
      }
      const bridge = add(p, [0.037 * s, z > 0 ? 0.448 : 0.638, 0])
      g.box(iron, bridge, [0.403, 0.101, 0.126], 0.017)
      for (const t of sides) socketHead(g, add(bridge, [t * 0.146, 0.0505, 0]), Y, 0.024)
    }
    const cooler: V = [s * 1.14, 0.87, -0.929]
    g.box(boot, cooler, [0.123, 0.647, 0.783], 0.021)
    for (let j = 0; j < (fine ? 17 : 7); j++) {
      const y = 0.266 - (j * 0.51) / (fine ? 16 : 6)
      const v = at(cooler, f, 0.061, 0.003, y)
      g.loft(
        j % 3 ? zinc : iron,
        [
          [-0.017, 0.336, 0.011, 0.003, 0, 0.007],
          [0.039, 0.329, 0.009, 0.002, 0, -0.017],
        ],
        v,
        f,
      )
    }
    const plate: V = [s * 1.157, 0.793, -0.092]
    g.box(black, plate, [0.097, 0.621, 0.667], 0.021)
    hatch(m, at(plate, f, 0.042, 0.011, -0.024), f, 0.566, 0.443, s > 0 ? paint : trim)
    if (!fine) continue
    for (const q of sides) {
      const p = at(plate, f, 0.057, 0.197 * q, -0.159)
      socketHead(g, p, f[0], 0.022)
      const a = at(plate, f, 0.059, -0.024, 0.083 * q)
      g.box(iron, a, [0.029, 0.069, 0.236], 0.011)
      for (const t of sides) socketHead(g, at(a, f, 0.0145, t * 0.081, 0), f[0], 0.011)
    }
    const filter = add(c, [0, 0.497, 0.451])
    g.band(black, filter, -0.453, 0.379, 0.152, 0, 0.027, m.round, nose)
    g.band(paint, filter, -0.217, 0.171, 0.164, 0, 0.011, m.round, nose)
    for (const z of [-0.267, 0.236]) {
      const p = add(filter, [0, 0, z])
      g.band(iron, p, -0.049, 0.047, 0.177, 0, 0.011, m.round, nose)
      const key = add(p, [s * 0.161, 0, 0])
      g.band(zinc, key, -0.021, 0.063, 0.057, 0, 0.011, 10, f)
      socketHead(g, at(key, f, 0.063, 0, 0), f[0], 0.023)
    }
    // Wrapped dry-break couplers go in at the front of each tank.
    const hoseA = add(filter, [0, 0, 0.329])
    formedTube(
      g,
      black,
      [
        hoseA,
        add(hoseA, [s * 0.067, -0.01, 0.226]),
        [s * 0.916, 1.262, 0.784],
        [s * 0.907, 1.062, 1.036],
      ],
      0.059,
      0.141,
      11,
    )
    const rear = add(c, [0, 0.269, -1.118])
    g.band(black, rear, -0.051, 0.139, 0.149, 0, 0.017, m.n, aft)
    g.band(oxide, rear, 0.107, 0.189, 0.106, 0, 0.012, 12, aft)
    socketHead(g, add(rear, [0, 0, -0.189]), aft[0], 0.036)
  }
}

// A stationary bridge carries the brine joint. Valve cartridges and
// drain locks can be reached below the heated edge without opening the
// insulated shell. The lower half of the flange remains open to drain.
function rotaryUnion(m: Rig) {
  const { g, fine, paint } = m
  for (const s of sides) {
    const f = side(s)
    const p: V = [s * 0.539, 0.591, 1.247]
    const q: V = [s * 0.491, 1.054, 1.418]
    g.box(iron, p, [0.294, 0.379, 0.426], 0.027)
    g.beam(black, p, q, 0.213, 0.224, 0.021)
    g.box(paint, q, [0.214, 0.341, 0.312], 0.031)
    g.band(iron, q, 0.078, 0.186, 0.124, 0, 0.014, m.round, f)
    g.band(black, q, 0.163, 0.233, 0.091, 0, 0.011, m.n, f)
    g.band(chrome, q, 0.191, 0.276, 0.059, 0, 0.006, 6, f)
    const intake: V = [s * 0.884, 0.926, 1.151]
    formedTube(
      g,
      s > 0 ? iron : boot,
      [
        intake,
        [s * 0.849, 1.062, 1.53],
        [s * 0.768, 1.331, 1.58],
        [s * 0.524, 1.397, 1.508],
        [s * 0.421, 1.326, 1.373],
      ],
      0.052,
      0.139,
      m.n,
    )
    const bootRing: V = [s * 0.711, 1.155, 1.528]
    g.pipe(iron, bootRing, [s * 0.536, 1.171, 1.48], 0.053, m.n)
    g.pipe(black, bootRing, [s * 0.832, 1.122, 1.546], 0.024, m.n)
    if (!fine) continue
    socketHead(g, at(q, f, 0.276, 0, 0), f[0], 0.023)
    const out = add(p, [0, 0, 0.214])
    hatch(m, out, nose, 0.184, 0.277, iron)
    const lock = add(out, [0, 0, 0.057])
    g.band(nickel, lock, -0.084, 0.021, 0.061, 0, 0.009, 14, nose)
    g.band(black, lock, 0.016, 0.049, 0.048, 0, 0.006, 12, nose)
    g.band(zinc, lock, 0.038, 0.074, 0.031, 0, 0.003, 6, nose)
    socketHead(g, add(lock, [0, 0, 0.074]), Z, 0.014)
    for (const t of sides) {
      const anchor: V = [0.927 * s, 0.44, 1.114 + t * 0.109]
      const tip = add(p, [0.079 * s, 0.101, t * 0.123])
      g.beam(iron, tip, anchor, 0.083, 0.074, 0.011)
      g.band(oxide, anchor, -0.109, 0.064, 0.05, 0, 0.009, 12, up)
      socketHead(g, add(anchor, [0, 0.064, 0]), Y, 0.023)
    }
    const boss: V = [s * 0.514, 1.36, 1.485]
    g.band(black, boss, -0.093, 0.118, 0.091, 0, 0.014, 18, f)
    g.band(iron, boss, 0.097, 0.137, 0.074, 0, 0.008, 6, f)
    for (const v of [0, 0.051])
      g.pipe(zinc, [s * (0.532 + v), 1.366, 1.157], [s * (0.661 + v), 1.497, 1.51], 0.032, 10)
    const hoseLow: V = [s * 0.793, 0.756, 0.663]
    hose(
      m,
      hoseLow,
      [0.733 * s, 0.658, 1.052],
      [0.853 * s, 0.662, 1.425],
      add(p, [0.097 * s, 0.067, 0.095]),
      0.039,
      cold,
    )
  }
}

function regulator(m: Rig) {
  const { g, fine, paint } = m
  const c: V = [-0.962, 1.317, 0.466]
  g.band(black, c, -0.243, 0.254, 0.184, 0, 0.013, m.round, transverse)
  g.band(zinc, c, -0.264, 0.205, 0.107, 0, 0.011, m.n, transverse)
  const p: V = [-0.961, 1.481, 0.662]
  g.loft(
    iron,
    [
      [-0.282, 0.203, 0.121, 0.017, 0, -0.073],
      [-0.076, 0.268, 0.213, 0.033],
      [0.113, 0.266, 0.221, 0.049, 0, 0.027],
      [0.165, 0.242, 0.204, 0.047, 0, 0.022],
    ],
    p,
    nose,
  )
  g.box(black, add(p, [0, 0.019, 0.149]), [0.426, 0.339, 0.107], 0.023)
  const door = add(p, [0, 0.024, 0.202])
  if (fine)
    press(
      g,
      paint,
      door,
      [
        [-0.021, 0.48, 0.353, 0.039],
        [0.043, 0.453, 0.329, 0.031],
        [0.057, 0.434, 0.309, 0.031, zinc],
        [0.058, 0.364, 0.251, 0.023, primer],
        [0.046, 0.348, 0.237, 0.021, black],
      ],
      5,
      true,
    )
  else g.box(paint, door, [0.386, 0.287, 0.101], 0.017)
  const glass = add(door, [-0.035, 0.021, 0.051])
  g.box(darkPane, glass, [0.219, 0.168, 0.042], 0.007)
  const stop = add(door, [0.121, -0.057, 0.038])
  g.band(black, stop, -0.015, 0.062, 0.049, 0, 0.006, m.n, nose)
  g.band(red, stop, 0.041, 0.097, 0.039, 0, 0.006, m.n, nose)
  const handle = add(p, [0, 0.071, 0.243])
  formedTube(
    g,
    iron,
    [
      add(p, [-0.19, 0, 0.101]),
      add(handle, [-0.246, 0.094, 0.103]),
      add(handle, [0.234, 0.114, 0.107]),
      add(p, [0.181, 0.049, 0.123]),
    ],
    0.022,
    0.071,
    m.n,
  )
  const cab: V = [-1.047, 1.58, 0.378]
  formedTube(
    g,
    line,
    [cab, [-1.177, 1.337, 0.051], [-1.153, 1.426, -0.424], [-0.986, 1.291, -0.661]],
    0.033,
    0.11,
    m.n,
  )
  if (!fine) return
  const right = add(glass, [0.034, 0, 0.021])
  stamp(g, 'T1', right, 0.051, ready, X, Y, 0.001)
  for (let j = 0; j < 6; j++) {
    const p = add(glass, [-0.084 + j * 0.031, -0.056, 0.022])
    g.box(j === 5 ? amber : ready, p, [0.016, 0.013, 0.003])
  }
  for (const s of sides) {
    const post = add(door, [s * 0.191, 0.086, 0.054])
    socketHead(g, post, Z, 0.009)
    const q = add(p, [s * 0.162, 0.184, 0.041])
    g.band(zinc, q, -0.071, 0.099, 0.043, 0, 0.006, 14, up)
    socketHead(g, add(q, [0, 0.099, 0]), Y, 0.021)
  }
  const boss = add(c, [-0.264, 0, 0])
  g.band(black, boss, -0.014, 0.033, 0.069, 0, 0.006, 12, side(-1))
  socketHead(g, add(boss, [-0.033, 0, 0]), [-1, 0, 0], 0.022)
}

// Armoured reservoir strap, return valves, baffle packs and pressure
// trace leads. Heat marks follow the outside of the heater cartridges.
function trace(m: Rig) {
  const { g, fine, paint, trim } = m
  for (const s of sides) {
    const f = side(s)
    const boss: V = [s * 0.971, 1.466, -1.659]
    g.band(iron, boss, -0.116, 0.159, 0.143, 0, 0.013, m.n, aft)
    g.band(oxide, boss, 0.124, 0.188, 0.107, 0, 0.011, m.n, aft)
    g.band(black, boss, 0.167, 0.229, 0.077, 0, 0.018, m.n, aft)
    const guard: V = [s * 0.91, 1.539, -0.988]
    g.loft(
      black,
      [
        [-0.437, 0.144, 0.034, 0.009],
        [-0.276, 0.227, 0.073, 0.017],
        [0.423, 0.184, 0.054, 0.014],
      ],
      guard,
      nose,
    )
    const grate = add(guard, [0, 0.053, 0])
    g.box(iron, grate, [0.337, 0.107, 0.746], 0.019)
    const n = fine ? 16 : 6
    for (let j = 0; j < n; j++) {
      const p = add(grate, [0.014, 0.051, -0.308 + (j * 0.608) / (n - 1)])
      g.box(j === 4 ? oxide : shade(zinc, 0.84 + 0.07 * (j % 3)), p, [0.279, 0.071, 0.31 / n], 0.004)
    }
    const plate: V = [s * 1.136, 0.917, 0.628]
    g.box(black, plate, [0.081, 0.427, 0.433], 0.021)
    hatch(m, at(plate, f, 0.034, 0, 0), f, 0.322, 0.312, paint)
    const conduit: V = [s * 0.346, 1.564, -1.683]
    formedTube(
      g,
      s > 0 ? iron : bronze,
      [conduit, [s * 0.478, 1.678, -1.84], [s * 0.826, 1.634, -1.906], boss],
      0.038,
      0.103,
      m.n,
    )
    if (!fine) continue
    const front = add(boss, [0, 0, -0.229])
    socketHead(g, front, aft[0], 0.032)
    const p = at(plate, f, 0.053, 0, 0.008)
    for (let j = -1; j <= 1; j++) {
      const q = at(p, f, 0, j * 0.066, 0)
      g.box(j === 0 ? stripe : black, q, [0.04, 0.189, 0.046], 0.007)
    }
    for (const u of [0.07, 0.132]) {
      const v: V = [s * 0.956, 1.329, -1.562 + u]
      hose(
        m,
        v,
        [s * 1.116, 1.584, -1.433 + u],
        [s * 0.754, 1.748, -1.186 + u],
        [s * 0.616, 1.582, -1.038 + u],
        0.019,
        cold,
      )
    }
    const a: V = [s * 0.894, 1.245, -0.312]
    const b: V = [s * 0.513, 1.432, -0.219]
    hose(m, a, [s * 0.892, 1.721, -0.222], [s * 0.677, 1.721, -0.049], b, 0.039)
    g.band(black, b, -0.091, 0.064, 0.066, 0, 0.009, m.n, f)
    g.band(nickel, b, 0.044, 0.091, 0.052, 0, 0.007, 6, f)
    // Tether and underside pressure outlet. Both fittings remain below
    // the rear coupling plane.
    const foot: V = [s * 0.819, 0.57, -1.714]
    g.box(iron, foot, [0.281, 0.283, 0.306], 0.023)
    g.band(black, foot, 0.141, 0.241, 0.103, 0, 0.011, m.n, aft)
    g.band(oxide, foot, 0.211, 0.279, 0.077, 0, 0.009, 6, aft)
    socketHead(g, add(foot, [0, 0, -0.279]), aft[0], 0.034)
    formedTube(
      g,
      black,
      [add(foot, [0, 0.123, 0]), [s * 1.024, 0.689, -1.836], [s * 1.071, 1.034, -1.829], boss],
      0.061,
      0.134,
      12,
    )
  }
  if (!fine) return
  const plate: V = [0, 1.514, -1.882]
  g.box(black, plate, [0.557, 0.234, 0.087], 0.019)
  g.box(trim, add(plate, [0, 0.011, -0.046]), [0.498, 0.129, 0.029], 0.009)
  stamp(g, 'C12', add(plate, [0.052, 0.014, -0.0605]), 0.076, iron, aft[1], Y, 0.001)
  for (const s of sides) {
    const p = add(plate, [s * 0.213, -0.003, -0.0605])
    socketHead(g, p, aft[0], 0.012)
    weep(g, p, [0.004, -0.039, 0], aft[0], 0.018, 43 + s)
  }
  weld(
    g,
    add(plate, [-0.196, -0.071, -0.0435]),
    add(plate, [0.054, -0.078, -0.0435]),
    aft[0],
    0.006,
    19,
  )
  // Replaceable mineral insulators at the service split.
  const cartridge: V = [0.82, 1.209, 0.25]
  for (let j = 0; j < 6; j++) {
    const q = add(cartridge, [0, 0, -0.157 + j * 0.079])
    g.band(ceramic, q, -0.024, 0.031, 0.174, 0.141, 0.007, 16, nose)
    g.band(iron, q, -0.006, 0.008, 0.189, 0.164, 0.003, 18, nose)
  }
  const tab: V = [0.71, 1.391, -0.153]
  g.box(black, tab, [0.213, 0.281, 0.153], 0.014)
  g.box(primer, add(tab, [0, 0, 0.084]), [0.157, 0.211, 0.036], 0.007)
  stamp(g, 'B', add(tab, [0, 0, 0.102]), 0.113, chalk, X, Y, 0.001)
}

// Thaw circuit along the two cheek plates. The mineral brushes take
// the grit off the outside of the return sleeve, clear of the teeth.
function jaws(m: Rig) {
  const { g, fine, paint } = m
  for (const s of sides) {
    const q: V = [s * 0.696, 0.403, 1.308]
    g.loft(
      black,
      [
        [-0.161, 0.184, 0.096, 0.014],
        [0.123, 0.229, 0.127, 0.021],
        [0.361, 0.126, 0.076, 0.019],
      ],
      q,
      nose,
    )
    const latch = add(q, [s * 0.031, 0.067, 0.169])
    g.box(paint, latch, [0.252, 0.167, 0.231], 0.017)
    g.box(iron, add(latch, [0.063 * s, 0.064, 0.043]), [0.103, 0.114, 0.187], 0.012)
    const rest: V = [s * 0.352, 0.627, 1.544]
    const arm: V = [s * 0.563, 0.56, 1.487]
    g.beam(zinc, arm, rest, 0.113, 0.136, 0.014)
    const upper: V = [s * 0.243, 0.703, 1.718]
    g.beam(black, rest, upper, 0.112, 0.104, 0.011)
    g.band(oxide, rest, -0.073, 0.074, 0.094, 0, 0.008, m.n, nose)
    if (!fine) continue
    socketHead(g, add(rest, [0, 0, 0.074]), Z, 0.036)
    const key = add(latch, [s * 0.064, 0.121, 0.037])
    g.band(iron, key, -0.029, 0.017, 0.038, 0, 0.006, m.n, up)
    socketHead(g, add(key, [0, 0.017, 0]), Y, 0.022)
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + s * (0.222 + i * 0.079)
      const f = radial(a)
      const p = at(bore, f, 1.632, 0.537, 0)
      const v = at(bore, f, 1.776, 0.414, 0)
      g.beam(i === 0 ? bronze : ash, p, v, 0.024, 0.029, 0.004)
      g.pipe(oxide, p, at(bore, f, 1.69, 0.509, 0), 0.023, 8)
    }
    const link: V = [s * 0.728, 0.484, 1.046]
    formedTube(
      g,
      nickel,
      [link, [s * 0.628, 0.629, 1.161], [s * 0.558, 0.752, 1.244], [s * 0.462, 0.836, 1.291]],
      0.02,
      0.076,
      10,
    )
    const rail: V = [s * 0.466, 1.517, -0.763]
    formedTube(
      g,
      iron,
      [rail, [s * 0.449, 1.792, -0.805], [s * 0.449, 1.777, -1.231], [s * 0.446, 1.56, -1.349]],
      0.027,
      0.091,
      10,
    )
    for (const z of [-0.829, -1.274]) {
      const toe: V = [s * 0.443, 1.668, z]
      g.band(black, toe, -0.077, 0.061, 0.053, 0, 0.007, 12, up)
      g.band(zinc, toe, 0.039, 0.081, 0.043, 0, 0.006, 6, up)
    }
    const edge: V = [s * 0.747, 1.123, -1.691]
    const elbow = add(edge, [s * 0.216, 0.146, -0.024])
    hose(m, edge, [s * 0.821, 0.981, -1.897], [s * 1.019, 1.339, -1.983], elbow, 0.03)
    for (let i = 1; i < 6; i++) {
      const a = (s > 0 ? -0.118 : Math.PI + 0.118) + s * i * 0.133
      const p = at(bore, radial(a), 0.079, 0.589, 0)
      const f = rim(a)
      g.band(zinc, p, -0.031, 0.071, 0.043, 0, 0.006, 12, f)
      socketHead(g, at(p, f, 0.071, 0, 0), f[0], 0.021)
    }
    const back: V = [s * 1.042, 0.772, -1.543]
    const f = side(s)
    g.box(black, back, [0.161, 0.417, 0.219], 0.027)
    hatch(m, at(back, f, 0.078, 0, 0), f, 0.186, 0.342, iron, s === 1 ? 'R' : 'L')
    const corner = at(back, f, 0.09576, -0.061, 0.131)
    weep(g, corner, [0, -0.177, 0.002], f[0], 0.014, 10 + s)
  }
}
