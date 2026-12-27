// Wet-site climbing cage. A slim knock-down trellis is assembled on a
// crosshead and anchored by two long splayed skids. This leaves the
// culvert open between them and allows the mast to bridge an outfall.
import { add, X, Y, Z, type Axes, type V } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { stamp } from '../civic/joinery.ts'
import { shade, sides, socketHead, tau } from '../foundry/form.ts'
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
  side,
  stripe,
  transverse,
  trunnion,
  up,
  zinc,
  type Rig,
} from './fabrication.ts'
import { checks, lip, snubber, station } from './landing.ts'

function skids(m: Rig) {
  const { g, fine, paint, trim } = m
  g.box(black, [0, 0.218, -1.161], [2.392, 0.282, 0.784], 0.047)
  g.loft(
    iron,
    [
      [-1.769, 0.816, 0.084, 0.017, 0, 0.306],
      [-1.624, 0.922, 0.137, 0.028, 0, 0.271],
      [-0.713, 0.853, 0.117, 0.027, 0, 0.268],
      [-0.517, 0.593, 0.077, 0.024, 0, 0.295],
    ],
    [0, 0, 0],
    nose,
  )
  for (const s of sides) {
    const a: V = [s * 0.982, 0.243, -1.473],
      b: V = [s * 1.199, 0.245, 1.494]
    g.beam(paint, a, b, 0.123, 0.259, 0.012)
    for (const t of sides) {
      g.beam(iron, add(a, [0, t * 0.093, 0]), add(b, [0, t * 0.093, 0]), 0.064, 0.308, 0.007)
    }
    const brace: V = add(a, [0, 0.044, 0]),
      mast: V = [s * 0.412, 1.383, -1.57]
    g.beam(trim, brace, mast, 0.135, 0.134, 0.008)
    g.beam(iron, lerp(a, b, 0.77), [s * 0.454, 1.418, -0.905], 0.104, 0.107, 0.009)
    for (const p of [a, b]) {
      const root: V = [p[0], 0, p[2]],
        f = side(s)
      g.box(black, add(root, [0, 0.035, 0]), [0.472, 0.07, 0.514], 0.013)
      g.box(iron, add(root, [0, 0.077, -0.01]), [0.447, 0.063, 0.442], 0.016)
      g.band(oxide, root, 0.072, 0.334, 0.162, 0, 0.014, m.round, up)
      g.band(zinc, root, 0.309, 0.422, 0.185, 0, 0.015, m.round, up)
      g.band(black, root, 0.406, 0.489, 0.134, 0, 0.014, 8, up)
      if (!fine) continue
      g.band(nickel, root, 0.444, 0.531, 0.096, 0, 0.007, 8, up)
      g.band(iron, root, 0.489, 0.548, 0.071, 0, 0.006, 6, up)
      g.band(ash, root, 0.421, 0.443, 0.148, 0.118, 0.004, m.round, up)
      for (const t of sides)
        for (const q of sides) {
          const v = add(root, [t * 0.17, 0.1085, q * 0.168])
          g.band(zinc, v, -0.009, 0.013, 0.034, 0, 0.003, 10, up)
          g.band(bronze, v, 0.011, 0.036, 0.021, 0, 0.002, 6, up)
          socketHead(g, add(v, [0, 0.036, 0]), Y, 0.011)
        }
      g.band(iron, p, 0.114, 0.194, 0.059, 0, 0.009, 12, f)
      socketHead(g, at(p, f, 0.194, 0, 0), f[0], 0.021)
    }
    snubber(m, [s * 0.669, 0.296, -0.746], 0.089, 0.431)
    const node: V = [s * 0.482, 1.421, -0.901]
    g.box(iron, node, [0.197, 0.241, 0.247], 0.022)
    if (!fine) continue
    for (const p of [node, mast]) {
      g.band(zinc, p, -0.156, 0.158, 0.088, 0, 0.009, 14, nose)
      for (const q of sides) socketHead(g, add(p, [0, 0, q > 0 ? 0.158 : -0.156]), [0, 0, q], 0.031)
    }
    for (let j = 1; j <= 8; j++) {
      const u = lerp(a, b, j * 0.097)
      const p = add(u, [s * 0.123, 0, 0])
      g.box(j === 2 ? trim : paint, p, [0.051, 0.212, 0.048], 0.005)
      socketHead(g, add(p, [s * 0.0255, -0.02, 0]), [s, 0, 0], 0.012)
    }
  }
  g.beam(iron, [-0.994, 0.207, -0.594], [0.994, 0.207, -0.594], 0.183, 0.155, 0.014)
  g.box(paint, [0, 0.288, -0.471], [1.164, 0.285, 0.337], 0.024)
  hatch(m, [0, 0.278, -0.303], nose, 0.853, 0.178, iron, 'R12')
  if (!fine) return
  for (const s of sides) {
    for (let j = 1; j <= 4; j++) {
      const p: V = [s * (0.109 * j + 0.114), 0.242, -1.766]
      g.box(oxide, p, [0.091, 0.142, 0.044], 0.01)
      socketHead(g, add(p, [0, 0.029, -0.022]), aft[0], 0.018)
    }
    const p: V = [s * 1.203, 0.363, 1.516]
    g.pipe(trim, p, add(p, [s * 0.184, 0, 0]), 0.044, 10)
    g.pipe(black, add(p, [s * 0.155, 0, -0.131]), add(p, [s * 0.155, 0, 0.133]), 0.029, 10)
  }
}

function trellis(m: Rig) {
  const { g, fine, paint, trim } = m
  const feet = 0.394,
    rise = 0.732
  for (const s of sides) {
    for (const z of [-1.537, -0.901]) {
      const p: V = [s * 0.412, 0, z]
      g.band(paint, p, 0.298, 6.309, 0.081, 0, 0.009, m.n, up)
      for (let j = 0; j <= 4; j++) {
        const y = feet + j * rise * 2
        g.band(j % 2 ? zinc : iron, p, y - 0.067, y + 0.077, 0.099, 0, 0.008, m.n, up)
        if (!fine) continue
        g.band(oxide, p, y - 0.017, y + 0.011, 0.139, 0.084, 0.005, 12, up)
        for (let k = 0; k < 3; k++) {
          const a = ((k + 0.17) * tau) / 3
          const u = at(p, up, y + 0.011, 0.118 * Math.cos(a), 0.118 * Math.sin(a))
          g.band(nickel, u, -0.043, 0.014, 0.011, 0, 0, 6, up)
        }
      }
    }
    const slide: V = [s * 0.413, 3.289, -0.799]
    g.box(chrome, slide, [0.116, 5.859, 0.072], 0.004)
    g.box(iron, add(slide, [s * 0.07, 0, -0.013]), [0.037, 5.833, 0.136], 0.006)
  }
  for (let j = 0; j < 8; j++) {
    const y = feet + rise * j
    const q = j % 2 ? 1 : -1
    for (const s of sides) {
      const a: V = [s * 0.412, y, -1.219 + 0.318 * q],
        b: V = [s * 0.412, y + rise, -1.219 - 0.318 * q]
      g.pipe(j % 2 ? zinc : iron, a, b, j % 2 ? 0.043 : 0.046, m.n)
      if (!fine) continue
      for (const t of [0.132, 0.866]) {
        const c = lerp(a, b, t)
        g.pipe(oxide, c, lerp(a, b, t + 0.035), 0.051, 10)
      }
    }
    g.beam(
      iron,
      [-q * 0.411, y, -1.537],
      [q * 0.411, y + rise, -1.537],
      0.083,
      j % 2 ? 0.081 : 0.077,
      0.006,
    )
    g.box(paint, [0, y, -0.901], [0.82, 0.079, 0.098], 0.006)
    if (fine) {
      g.box(zinc, [0, y, -1.535], [0.86, 0.058, 0.061], 0.004)
      for (const s of sides) {
        const plate: V = [s * 0.307, y, -0.858]
        g.box(iron, plate, [0.113, 0.156, 0.042], 0.014)
        for (const t of sides) socketHead(g, add(plate, [0, t * 0.047, 0.021]), Z, 0.016)
      }
    }
  }
  const gear: V = [0, 3.291, -0.834]
  g.box(iron, gear, [0.236, 5.89, 0.15], 0.018)
  const count = fine ? 92 : 46
  for (let i = 0; i < count; i++) {
    const y = 0.396 + (i * 5.833) / count
    const h = fine ? 0.018 : 0.032
    // Involute approximation with relieved tooth tips.
    g.loft(
      i % 7 ? nickel : oxide,
      [
        [-0.785, 0.083, h, 0],
        [-0.723, 0.082, h * 0.64, 0],
      ],
      [0, y, 0],
      nose,
    )
  }
  g.box(iron, [0, 6.309, -1.21], [1.069, 0.128, 0.924], 0.013)
  g.box(black, [0, 6.377, -1.21], [0.694, 0.052, 0.537], 0.009)
  for (const s of sides) {
    for (const t of sides) {
      const p: V = [s * 0.399, 6.358, -1.211 + t * 0.309]
      g.band(trim, p, -0.021, 0.043, 0.074, 0, 0.009, m.n, up)
      if (fine) g.band(nickel, p, 0.031, 0.058, 0.044, 0, 0.004, 6, up)
    }
  }
}

// Wraparound yoke. Four spring shoes straddle the rails, leaving the
// central pitch line free for the drive and a separate overspeed brake.
function climb(m: Rig) {
  const { g, fine, paint, trim } = m
  for (const s of sides) {
    const x = 0.484 * s
    g.box(iron, [x, 3.337, -0.469], [0.129, 3.072, 0.174], 0.009)
    g.box(black, [s * 0.784, 3.714, -0.412], [0.086, 2.267, 0.161], 0.008)
    for (const y of [2.046, 4.617]) {
      const hub: V = [0.422 * s, y, -0.662]
      g.box(zinc, [s * 0.563, y, -0.701], [0.061, 0.318, 0.441], 0.014)
      g.box(iron, [x, y, -0.515], [0.284, 0.278, 0.281], 0.017)
      g.band(black, hub, -0.096, 0.097, 0.118, 0, 0.01, m.round, transverse)
      g.band(chrome, hub, -0.068, 0.069, 0.124, 0, 0.008, m.n, transverse)
      g.band(trim, hub, -0.142, 0.151, 0.073, 0, 0.008, m.n, transverse)
      if (fine) {
        for (const q of sides) {
          const f = side(q)
          g.band(nickel, hub, 0.126, 0.193, 0.042, 0, 0.004, 6, f)
          socketHead(g, at(hub, f, 0.193, 0, 0), f[0], 0.023)
          const peg: V = [s * 0.611, y + q * 0.099, -0.838]
          g.band(oxide, peg, -0.027, 0.069, 0.042, 0, 0.006, 12, side(s))
          socketHead(g, at(peg, side(s), 0.069, 0, 0), side(s)[0], 0.014)
        }
      }
    }
    const strut: V = [s * 0.473, 1.933, -0.444]
    const shelf: V = [s * 0.941, 2.484, 0.662]
    g.beam(paint, strut, shelf, 0.109, 0.139, 0.012)
    g.beam(iron, lerp(strut, shelf, 0.416), [s * 0.544, 2.571, 0.127], 0.121, 0.081, 0.01)
    if (fine) {
      trunnion(m, strut, transverse, 0.084, 0.107, iron)
      trunnion(m, shelf, transverse, 0.097, 0.106)
      const wire = [0.473 * s, 1.882, -0.475] as V
      g.pipe(oxide, wire, add(shelf, [0, -0.084, 0]), 0.022, 10)
    }
  }
  for (const y of [2.531, 3.162, 4.129, 4.721]) {
    g.box(paint, [0, y, -0.412], [1.653, 0.119, 0.187], 0.013)
  }
  for (const y of [3.217, 4.141]) {
    const top = y > 3.9
    const c: V = [0, y, -0.584]
    const rotor = top ? oxide : nickel
    g.band(iron, c, -0.358, 0.344, 0.088, 0, 0.009, m.n, transverse)
    g.band(rotor, c, -0.111, 0.109, 0.144, 0, 0.008, m.round, transverse)
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16
      const v: V = [0, Math.sin(a), Math.cos(a)],
        u: V = [0, Math.cos(a), -Math.sin(a)]
      const f: Axes = [v, X, u]
      g.loft(
        j % 4 ? rotor : oxide,
        [
          [0.12, 0.095, 0.021, 0],
          [0.175, 0.091, 0.013, 0],
        ],
        c,
        f,
      )
    }
    for (const s of sides) {
      const f = side(s)
      const block = at(c, f, 0.232, 0, 0.018)
      g.box(top ? paint : trim, block, [0.154, 0.423, 0.344], 0.032)
      g.band(black, c, 0.257, 0.382, 0.109, 0, 0.009, m.round, f)
      if (!fine) continue
      g.band(bronze, c, 0.371, 0.409, 0.098, 0, 0.009, 12, f)
      for (let j = 0; j < 5; j++) {
        const a = (j * tau) / 5
        const v = at(c, f, 0.409, 0.073 * Math.sin(a), 0.073 * Math.cos(a))
        socketHead(g, v, f[0], 0.012)
      }
    }
    const motor = add(c, [top ? -0.263 : 0.268, 0.197, 0.047])
    g.band(black, motor, -0.057, 0.36, 0.117, 0, 0.009, m.round, up)
    g.band(paint, motor, 0.329, 0.404, 0.146, 0, 0.021, m.round, up)
    const fins = fine ? 14 : 5
    for (let j = 0; j < fins; j++) {
      const p = (j * 0.296) / fins
      g.band(j === 1 ? oxide : iron, motor, p, p + 0.158 / fins, 0.132, 0.111, 0.0015, m.n, up)
    }
    if (fine) {
      g.band(zinc, motor, 0.39, 0.433, 0.073, 0, 0.008, 14, up)
      hose(
        m,
        add(motor, [0.041, 0.358, 0]),
        add(motor, [0.326, 0.476, 0.063]),
        [0.804, y + 0.132, -0.422],
        [0.715, y + 0.006, -0.394],
        0.019,
      )
    }
  }
  // Recessed controller covers the live drive. A heavier detachable
  // lower sill protects it from loading impacts.
  g.box(black, [0, 3.659, -0.248], [1.866, 2.058, 0.177], 0.021)
  const apron: V = [0, 3.228, -0.164]
  g.box(paint, apron, [1.887, 0.892, 0.106], 0.026)
  for (const s of sides) {
    hatch(
      m,
      [s * 0.499, 3.327, -0.111],
      nose,
      0.739,
      0.521,
      s > 0 ? iron : paint,
      s > 0 ? '' : 'B12',
      s + 22,
    )
    g.box(zinc, [s * 0.892, 3.735, -0.219], [0.141, 2.144, 0.116], 0.012)
  }
  const opening: V = [-0.278, 4.15, -0.149]
  g.box(iron, opening, [1.19, 0.824, 0.104], 0.015)
  g.box(boot, add(opening, [0, 0, 0.051]), [1.113, 0.704, 0.057], 0.012)
  const count = fine ? 14 : 6
  for (let j = 0; j < count; j++) {
    const y = 4.463 - (j * 0.606) / (count - 1)
    const p: V = [-0.271, y, -0.062]
    g.box(j === 0 ? trim : zinc, p, [1.07, 0.367 / count, 0.041], 0.005)
  }
  hatch(m, [0.574, 4.164, -0.162], nose, 0.383, 0.761, trim)
  if (!fine) return
  // Functions located at the edge of the recessed rear wall.
  for (let j = 0; j < 3; j++) {
    const p: V = [0.568, 4.362 - 0.203 * j, -0.151]
    g.band(black, p, 0.002, 0.054, 0.078, 0, 0.008, 19, nose)
    g.band(j === 0 ? amber : darkPane, p, 0.048, 0.066, 0.051, 0, 0.004, 18, nose)
    if (j) {
      g.beam(
        chalk,
        add(p, [0, 0, 0.067]),
        add(p, [j === 1 ? 0.028 : -0.032, 0.026, 0.066]),
        0.005,
        0.005,
      )
      g.band(bronze, p, 0.063, 0.069, 0.013, 0, 0.001, 10, nose)
    }
  }
  for (const s of sides) {
    const p: V = [s * 0.514, 3.151, -0.1]
    g.box(iron, p, [0.441, 0.094, 0.053], 0.008)
    formedTube(
      g,
      black,
      [
        add(p, [-0.142, 0, 0]),
        add(p, [-0.146, 0, 0.068]),
        add(p, [0.138, 0, 0.064]),
        add(p, [0.151, 0, 0.006]),
      ],
      0.015,
      0.027,
      9,
    )
    for (const t of sides) {
      socketHead(g, add(p, [t * 0.181, 0, 0.0265]), Z, 0.012)
      weep(g, add(p, [t * 0.181, 0, 0.0265]), [0.001, -0.029, 0], Z, 0.024, t * s + 20)
    }
    for (const t of sides) {
      g.box(black, [s * 0.876, 3.33 + t * 0.182, -0.112], [0.086, 0.144, 0.077], 0.009)
      g.band(oxide, [s * 0.887, 3.33 + t * 0.182, -0.073], -0.078, 0.078, 0.024, 0, 0.004, 10, up)
    }
  }
  g.box(iron, [0, 2.849, -0.13], [1.822, 0.147, 0.136], 0.017)
  for (let j = -5; j <= 5; j++) {
    const p: V = [j * 0.142, 2.847, -0.062]
    socketHead(g, p, Z, 0.013)
    weep(g, p, [0.001, -0.043, 0], Z, 0.021, j + 31)
  }
}

export function rack(m: Rig) {
  skids(m)
  trellis(m)
  climb(m)
  pallet(m)
  cage(m)
  stormCap(m)
}

function pallet(m: Rig) {
  const { g, fine, paint, trim } = m
  g.box(iron, [0, 2.606, 0.206], [2.293, 0.178, 1.442], 0.021)
  g.box(black, [0, 2.688, 0.258], [2.117, 0.084, 1.323], 0.012)
  for (const z of [-0.251, 0.317, 0.727]) g.box(zinc, [0, 2.519, z], [2.238, 0.099, 0.125], 0.009)
  for (const s of sides) {
    const x = s * 1.109
    g.box(paint, [x, 2.578, 0.249], [0.161, 0.224, 1.535], 0.015)
    const edge: V = [x, 2.482, 0.233]
    g.box(black, edge, [0.179, 0.072, 1.59], 0.013)
    if (!fine) continue
    hatch(m, at(edge, side(s), 0.082, -0.016, 0.115), side(s), 1.144, 0.135, trim)
    for (let j = -3; j <= 3; j++) {
      const p = at(edge, side(s), 0.101, 0.137 * j, 0.105)
      socketHead(g, p, side(s)[0], 0.014)
    }
  }
  // Three flanged hinge knuckles and the replaceable leaf. Sprung stays
  // lock with their pins above the centres of the bridge channels.
  const hinge: V = [0, 2.61, 0.929]
  g.band(nickel, hinge, -1.163, 1.167, 0.072, 0, 0.006, m.n, transverse)
  for (const x of [-0.712, 0, 0.712]) {
    g.band(oxide, hinge, x - 0.187, x + 0.181, 0.099, 0, 0.012, m.n, transverse)
    if (fine) {
      for (const q of sides)
        g.band(
          iron,
          hinge,
          x + 0.187 * q - 0.021,
          x + 0.187 * q + 0.023,
          0.106,
          0.068,
          0.004,
          16,
          transverse,
        )
      for (let j = -1; j <= 1; j++) {
        const p = add(hinge, [x + 0.109 * j, -0.081, 0.021])
        g.box(iron, p, [0.092, 0.052, 0.372], 0.009)
        for (const t of sides) socketHead(g, add(p, [0, -0.026, 0.136 * t]), [0, -1, 0], 0.014)
      }
    }
  }
  g.box(iron, [0, 2.641, 1.344], [2.041, 0.16, 0.85], 0.013)
  g.box(black, [0, 2.696, 1.351], [1.948, 0.068, 0.846], 0.007)
  lip(m, 2.078, 0.083, 0.143)
  checks(m, 1.839, 0.067, 0.885)
  checks(m, 1.818, 0.987, 1.755)
  for (const s of sides) {
    const x = s * 1.104,
      f = side(s)
    const a: V = [x, 3.589, 0.902],
      b: V = [x, 2.653, 1.702]
    g.box(paint, [s * 1.018, 2.705, 1.343], [0.119, 0.263, 0.856], 0.012)
    g.box(trim, [s * 1.014, 2.82, 1.383], [0.118, 0.043, 0.749], 0.009)
    for (const p of [a, b]) trunnion(m, p, transverse, 0.085, 0.092)
    // Two steel eyes joined by a turnbuckle with an exposed thread.
    g.pipe(nickel, a, b, 0.027, m.n)
    g.pipe(oxide, lerp(a, b, 0.332), lerp(a, b, 0.653), 0.048, m.n)
    if (!fine) continue
    for (const t of [0.339, 0.621]) {
      g.pipe(chrome, lerp(a, b, t), lerp(a, b, t + 0.044), 0.055, 6)
    }
    for (let j = 0; j < 13; j++) {
      const t = 0.676 + j * 0.008
      g.pipe(iron, lerp(a, b, t), lerp(a, b, t + 0.004), 0.031, 8)
    }
    for (let j = 0; j < 6; j++) {
      const c: V = [s * 1.0775, 2.741, 1.059 + j * 0.115]
      g.box(j % 2 ? black : stripe, c, [0.013, 0.11, 0.087], 0.005)
      if (j % 2) socketHead(g, at(c, f, 0.0065, 0, 0), f[0], 0.009)
    }
  }
}

// Individual crossing strands end on the structural perimeter. The two
// sets are swaged into opposite sides of the retaining frames.
function mesh(m: Rig, s: number) {
  const { g, fine } = m
  for (const a of sides) {
    const n = fine ? 22 : 8
    for (let i = -n + 1; i < n; i++) {
      const q = i / n,
        u = Math.max(-q, 0),
        v = Math.min(1 - q, 1)
      const end = (t: number): V => [
        s * (1.087 + a * (fine ? 0.004 : 0.006)),
        3.358 + 1.344 * t,
        -0.317 + 1.219 * (a > 0 ? t + q : 1 - t - q),
      ]
      if (fine) g.pipe(i % 7 ? iron : oxide, end(u), end(v), 0.0047, 6)
      else g.beam(iron, end(u), end(v), 0.014, 0.017)
    }
  }
}

function cage(m: Rig) {
  const { g, fine, paint, trim } = m
  for (const s of sides) {
    const x = 1.088 * s,
      f = side(s)
    for (const z of [-0.314, 0.907]) {
      const p: V = [x, 3.743, z]
      g.box(paint, p, [0.142, 2.255, 0.138], 0.012)
      g.box(iron, at(p, f, 0.064, 0, -0.021), [0.042, 2.149, 0.094], 0.007)
      for (const y of [2.836, 4.678]) {
        const c: V = [x, y, z]
        g.box(zinc, c, [0.197, 0.171, 0.196], 0.013)
        if (fine) {
          for (const q of sides) socketHead(g, at(c, f, 0.0985, 0, q * 0.047), f[0], 0.018)
          g.box(black, at(c, f, 0.077, 0.069, 0.008), [0.029, 0.128, 0.074], 0.007)
        }
      }
    }
    const kick: V = [x, 3.019, 0.276]
    g.box(iron, kick, [0.092, 0.692, 1.237], 0.014)
    hatch(m, at(kick, f, 0.041, 0.014, 0.041), f, 0.961, 0.387, paint)
    for (const y of [3.371, 4.691]) g.box(zinc, [x, y, 0.277], [0.127, 0.089, 1.231], 0.009)
    mesh(m, s)
    const low: V = [s * 1.172, 3.242, -0.277],
      high: V = [s * 1.172, 4.712, 0.889]
    g.beam(iron, low, high, 0.087, 0.078, 0.008)
    g.box(trim, [s * 1.117, 3.768, 0.283], [0.091, 0.069, 1.263], 0.006)
    g.box(black, [s * 1.039, 3.4, 0.276], [0.081, 0.119, 1.197], 0.008)
    if (!fine) {
      const p: V = [s * 1.119, 4.031, 0.919]
      g.box(black, p, [0.127, 0.283, 0.23], 0.012)
      if (s === 1) station(m, add(p, [0, -0.01, 0.108]))
      else {
        g.box(iron, add(p, [0, 0, 0.039]), [0.174, 0.442, 0.139], 0.013)
        g.band(amber, add(p, [0, 0.13, 0.103]), -0.008, 0.039, 0.031, 0, 0.003, m.n, nose)
      }
      g.box(black, [s * 1.094, 2.937, 0.975], [0.183, 0.138, 0.086], 0.008)
      g.band(amber, [s * 1.094, 2.937, 0.975], 0.038, 0.079, 0.039, 0, 0.003, m.n, nose)
      continue
    }
    const ledger = at(kick, f, -0.047, 0, 0)
    g.box(black, ledger, [0.044, 0.407, 1.064], 0.011)
    for (let j = -3; j <= 3; j++) {
      const p = at(ledger, f, -0.02, 0.122 * j, 0.03)
      g.box(j === -3 ? primer : paint, p, [0.026, 0.341, 0.103], 0.006)
      for (const q of sides) {
        const u = at(p, f, -0.013, 0, 0.128 * q)
        socketHead(g, u, [-s, 0, 0], 0.009)
      }
    }
    const handle = (h: number, z: number, d: number): V => [s * (1.018 - d), h, z]
    formedTube(
      g,
      nickel,
      [
        handle(3.423, -0.23, 0),
        handle(3.552, -0.128, 0.043),
        handle(3.556, 0.767, 0.043),
        handle(3.422, 0.841, 0),
      ],
      0.021,
      0.063,
      10,
    )
    for (let j = -2; j <= 2; j++) {
      const p = at(kick, f, 0.061, 0.183 * j, 0.037)
      g.box(j === 1 ? oxide : iron, p, [0.019, 0.347, 0.044], 0.004)
      socketHead(g, at(p, f, 0.0095, 0, 0.124), f[0], 0.011)
      weep(g, at(p, f, 0.0095, 0, 0.124), [0, -0.118, 0.001], f[0], 0.018, j + 48)
    }
    for (const t of [0.06, 0.38, 0.922]) {
      const c = lerp(low, high, t)
      g.band(zinc, c, -0.043, 0.063, 0.066, 0, 0.004, 12, f)
      socketHead(g, at(c, f, 0.063, 0, 0), f[0], 0.024)
    }
    const saddle: V = [s * 1.094, 2.937, 0.975]
    g.box(iron, saddle, [0.183, 0.138, 0.086], 0.008)
    g.band(black, saddle, 0.024, 0.071, 0.057, 0, 0.004, 16, nose)
    g.band(amber, saddle, 0.066, 0.078, 0.039, 0, 0.003, 16, nose)
    const p: V = [s * 1.119, 4.031, 0.919]
    g.box(black, p, [0.127, 0.283, 0.23], 0.012)
    if (s === 1) station(m, add(p, [0, -0.01, 0.108]))
    else {
      g.box(iron, add(p, [0, 0, 0.039]), [0.174, 0.442, 0.139], 0.013)
      for (let j = 0; j < 4; j++) {
        const v = add(p, [0, -0.143 + 0.091 * j, 0.103])
        g.band(zinc, v, -0.008, 0.023, 0.038, 0, 0.006, 12, nose)
        g.band(j === 3 ? amber : darkPane, v, 0.018, 0.039, 0.029, 0, 0.006, 12, nose)
      }
      formedTube(
        g,
        zinc,
        [
          add(p, [-0.031, -0.123, 0.071]),
          add(p, [-0.097, -0.209, 0.151]),
          add(p, [-0.089, 0.194, 0.16]),
          add(p, [-0.023, 0.137, 0.047]),
        ],
        0.014,
        0.046,
        10,
      )
    }
  }
  g.box(iron, [0, 4.739, -0.264], [2.154, 0.139, 0.243], 0.014)
  // Actual moving cable loop, fixed halfway up the mast. A smooth bend
  // above the base admits travel in both directions.
  for (let j = 0; j < (fine ? 3 : 1); j++) {
    const x = -0.721 - j * 0.057,
      anchor: V = [-0.469, 3.514 + j * 0.079, -1.542]
    const car: V = [-0.644, 3.139 + j * 0.054, -0.428]
    formedTube(
      g,
      j === 1 ? cold : line,
      [
        anchor,
        [x, 3.402 + j * 0.077, -1.483],
        [x, 0.612, -1.411],
        [x, 0.623, -0.703],
        [x, 2.984 + j * 0.049, -0.628],
        car,
      ],
      fine ? 0.022 : 0.036,
      0.244,
      fine ? 10 : 6,
    )
  }
  if (!fine) return
  const anchor: V = [-0.497, 3.56, -1.544]
  g.box(iron, anchor, [0.262, 0.312, 0.215], 0.014)
  hatch(m, add(anchor, [0, 0, -0.106]), aft, 0.204, 0.223, trim, 'T')
  weld(g, [-0.411, 4.746, -0.1425], [-0.316, 4.746, -0.1425], Z, 0.005, 31)
}

function stormCap(m: Rig) {
  const { g, fine, paint, trim } = m
  g.box(iron, [0, 4.834, 0.264], [2.237, 0.129, 1.373], 0.013)
  const hub: V = [0, 4.913, 0.965]
  g.band(black, hub, -1.153, 1.149, 0.151, 0, 0.009, m.round, transverse)
  g.box(iron, [0, 4.912, 0.859], [2.288, 0.203, 0.23], 0.016)
  for (const s of sides) {
    const f = side(s)
    g.band(oxide, hub, 1.063, 1.197, 0.174, 0, 0.009, m.round, f)
    g.band(nickel, hub, 1.173, 1.224, 0.093, 0, 0.009, m.n, f)
    const p: V = [s * 0.6155, 4.961, 0.224]
    g.loft(
      paint,
      [
        [-0.72, 0.573, 0.037, 0.008, 0, -0.045],
        [-0.621, 0.608, 0.053, 0.012, 0, -0.039],
        [0.804, 0.615, 0.039, 0.009, 0, 0.173],
        [0.963, 0.614, 0.049, 0.009, 0, 0.16],
      ],
      p,
      nose,
    )
    g.beam(zinc, [s * 1.214, 4.951, -0.424], [s * 1.216, 5.151, 1.178], 0.106, 0.069, 0.008)
    // Downspouts are routed outside the guide shoes.
    formedTube(
      g,
      iron,
      [
        [s * 1.173, 4.961, -0.334],
        [s * 1.247, 4.831, -0.41],
        [s * 1.239, 2.615, -0.406],
        [s * 1.317, 2.452, -0.584],
      ],
      0.043,
      0.116,
      fine ? 12 : 6,
    )
    if (!fine) continue
    socketHead(g, at(hub, f, 1.224, 0, 0), f[0], 0.041)
    for (let j = 0; j < 6; j++) {
      const x = s * (0.111 + j * 0.188)
      g.beam(j % 3 ? zinc : iron, [x, 4.96, -0.397], [x, 5.192, 1.041], 0.046, 0.037, 0.006)
      for (const z of [-0.327, 1.1]) {
        const c: V = [x, z < 0 ? 4.978 : 5.16, z]
        g.band(oxide, c, -0.016, 0.021, 0.029, 0, 0.006, 10, up)
        socketHead(g, add(c, [0, 0.021, 0]), Y, 0.013)
      }
    }
    for (const y of [2.836, 3.68, 4.678]) {
      const clamp: V = [s * 1.242, y, -0.404]
      g.band(zinc, clamp, -0.057, 0.056, 0.052, 0.032, 0.006, 14, up)
      g.pipe(trim, clamp, [s * 1.119, y, -0.324], 0.034, 10)
    }
    const fixture: V = [s * 0.663, 4.779, 0.445]
    g.box(black, fixture, [0.912, 0.059, 0.184], 0.009)
    g.box(chalk, add(fixture, [0, -0.02, 0]), [0.821, 0.026, 0.103], 0.005)
  }
  g.beam(iron, [0, 4.948, -0.366], [0, 5.161, 1.129], 0.083, 0.112, 0.007)
  if (!fine) {
    const front: V = [0, 5.062, 1.163]
    g.box(black, front, [1.951, 0.293, 0.116], 0.017)
    g.box(paint, add(front, [0, 0, 0.042]), [1.129, 0.256, 0.084], 0.013)
    return
  }
  for (let j = -9; j <= 9; j++) {
    const x = 0.104 * j
    g.band(
      shade(iron, 0.94 + 0.14 * Math.sin(j * 1.3)),
      hub,
      x - 0.037,
      x + 0.038,
      0.159,
      0.144,
      0.002,
      24,
      transverse,
    )
  }
  const p: V = [0, 5.062, 1.163]
  // The moulded rain deflector is captured in two cheek plates. A loose
  // rubber curtain rolls into the spring drum below it.
  for (const s of sides) {
    g.box(black, add(p, [s * 0.838, -0.014, -0.029]), [0.611, 0.267, 0.135], 0.023)
    g.loft(
      iron,
      [
        [-0.309, 0.151, 0.125, 0.011],
        [-0.267, 0.165, 0.137, 0.016],
        [0.194, 0.158, 0.135, 0.014],
        [0.307, 0.117, 0.133, 0.009],
      ],
      add(p, [s * 0.845, -0.006, -0.044]),
      transverse,
    )
    const plate = add(p, [s * 0.841, -0.009, 0.097])
    g.box(zinc, plate, [0.446, 0.151, 0.06], 0.009)
    for (let i = 0; i < 6; i++) {
      const u = add(plate, [0.06 * i - 0.139, 0, 0.021])
      g.beam(
        i === 0 ? oxide : black,
        add(u, [-0.042, -0.059, 0]),
        add(u, [0.017, 0.064, 0.008]),
        0.038,
        0.039,
      )
    }
    for (const t of sides) {
      const keeper = add(p, [s * 0.513, 0.082 * t, 0.084])
      socketHead(g, keeper, Z, 0.018)
      weep(g, keeper, [0.002, -0.059, 0], Z, 0.027, 10 * s + t)
    }
  }
  g.box(black, p, [1.245, 0.291, 0.114], 0.017)
  g.box(paint, add(p, [0, 0, 0.042]), [1.129, 0.256, 0.084], 0.013)
  g.box(iron, add(p, [0, -0.061, 0.081]), [0.936, 0.086, 0.051], 0.009)
  for (let j = -5; j <= 5; j++) {
    const slot = add(p, [0.075 * j, -0.063, 0.113])
    g.box(boot, slot, [0.057, 0.043, 0.034], 0.004)
    if (j % 2) g.box(j > 2 ? oxide : trim, add(slot, [0.001, 0, 0.017]), [0.044, 0.023, 0.009])
  }
  g.box(primer, add(p, [-0.238, 0.042, 0.087]), [0.439, 0.098, 0.026], 0.006)
  stamp(g, 'LIFT12', add(p, [-0.241, 0.042, 0.1]), 0.061, chalk, X, Y, 0.001)
  scuff(g, add(p, [-0.459, -0.109, 0.084]), add(p, [-0.264, -0.116, 0.084]), Z, 0.011, 28)
  for (let j = 0; j < 8; j++) {
    const tab = add(p, [0.043 + 0.055 * j, 0.042, 0.084])
    g.box(j % 3 ? iron : zinc, tab, [0.039, j % 2 ? 0.059 : 0.087, 0.027], 0.005)
    if (j % 2) socketHead(g, add(tab, [0, 0, 0.0135]), Z, 0.008)
  }
}
