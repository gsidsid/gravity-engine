// The basin installation uses a sloping evacuated-tube rack. A scraper
// above an open support cage drives settled salts off the conical insert.
// The rake and heat headers stay staggered for crane access.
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
import { metal, formedTube } from '../../../port/metalwork.ts'
import {
  bezier,
  coordinate,
  lateral,
  shade,
  sides,
  skin,
  socketHead,
  strand,
  tau,
  vertical,
} from '../form.ts'
import { basalt, cast } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import { darkSteel, dial, fitting, ink, paper, stencil, strip, tag, wire, zinc } from './hardware.ts'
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
  vent,
} from './field.ts'
import { black, bright, front, port, steel, up, type Plant } from './stock.ts'
import { roll, skinPanel } from './sheet.ts'

const fibre = metal.cord(0x5a5040)
const corroded = metal.grit(0x654e3e)
const stone = metal.grit(0x685b50)
const smoke = metal.glass(0x453b2b)
const grout = metal.ceramic(0x96806b)
const heating = metal.turned(0x946242)
const ore = metal.enamel(0x5d4035)
const pot: V = [-0.614, 0, 0.036]
const toe: V = [1.294, 0.403, -0.146],
  ridge: V = [0.166, 2.782, -0.146]
const L = Math.hypot(...sub(ridge, toe))
const incline = unit(sub(ridge, toe)),
  exposed = cross(incline, Z)
const plane: Axes = [incline, Z, exposed]
const pt = (u: number, z: number, d: number) => coordinate(toe, plane, L * u, z, d)

function footings(p: Plant) {
  const { g, fine, n } = p
  // Salt lift and process side bear on separate raw concrete curbs.
  cast(g, stone, [-0.672, 0.164, 0.957], front, 1.692, 0.328, 1.868, fine, {
    lot: 26,
    ties: [4, 1],
    batter: [0.128, 0.055],
  })
  cast(g, basalt, [1.157, 0.218, 0.718], front, 0.846, 0.436, 1.702, fine, {
    lot: 19,
    ties: [2, 1],
    batter: [0.094, 0.018],
  })
  g.box(coal, [-0.668, 0.339, -0.013], [1.443, 0.102, 1.691], 0.032)
  for (const s of sides) {
    const z = s * 0.618 - 0.093
    g.beam(iron, [-0.049, 0.219, z], [0.838, 0.241, z], 0.16, 0.109, 0.009)
    g.beam(darkSteel, [-0.134, 0.293, z], [0.898, 0.327, z], 0.073, 0.145, 0.007)
    // Curb plates and tie bars. Sloping truss legs frame an open sump.
    for (const t of sides) {
      const at = add(pot, [0.544 * t, 0.42, z - 0.018])
      const y = add(pot, [0.381 * t, 1.64, 0.286 * s])
      g.box(iron, at, [0.258, 0.098, 0.262], 0.012)
      g.loft(
        ore,
        [
          [0, 0.093, 0.089, 0.008],
          [0.151, 0.066, 0.052, 0.006],
          [1.14, 0.044, 0.061, 0.004],
          [1.35, 0.082, 0.073, 0.011],
        ],
        at,
        along(at, y),
      )
      g.beam(soot, add(at, [0, 0.039, 0]), add(y, [0, -0.102, 0]), 0.108, 0.046, 0.007)
      g.beam(steel, add(at, [0, 0.029, 0]), add(y, [-0.761 * t, 0, 0]), 0.037, 0.046)
      if (fine) {
        for (const a of sides) {
          socketHead(g, add(at, [a * 0.095, 0.049, 0.087]), Y, 0.017)
          socketHead(g, add(at, [a * 0.095, 0.049, -0.087]), Y, 0.017)
        }
      }
    }
    const pivot = pt(0.028, s * 0.556, 0)
    g.box(darkSteel, add(pivot, [0, -0.042, 0]), [0.403, 0.136, 0.304], 0.021)
    g.band(iron, pivot, -0.164, 0.166, 0.109, 0, 0.015, n, front)
    g.band(emergency, pivot, -0.182, 0.181, 0.071, 0, 0.007, 8, front)
    const brace = pt(0.476, s * 0.548, -0.081)
    const base: V = [0.034, 0.291, z]
    g.beam(iron, base, brace, 0.083, 0.099, 0.007)
    if (fine) {
      socketHead(g, add(pivot, [0, 0, 0.181]), Z, 0.034)
      const axis = along(base, brace)
      const mid = coordinate(base, axis, 0.52, 0, 0)
      g.band(ox, mid, -0.12, 0.102, 0.069, 0.047, 0.007, n, axis)
      g.band(black, mid, 0.074, 0.141, 0.083, 0.046, 0.009, n, axis)
    }
  }
  const inlet: V = [-0.614, 0.943, -0.556]
  port(p, -0.614, 0.943, -1.128, -0.408, 0.121)
  port(p, 1.218, 0.734, -1.128, -0.658, 0.094)
  formedTube(
    g,
    iron,
    [inlet, [-0.614, 0.943, -0.213], [-0.614, 1.314, -0.068]],
    0.09,
    0.142,
    fine ? 20 : 7,
  )
  g.pipe(black, [1.218, 0.734, -0.746], [1.23, 0.431, -0.746], 0.09, n)
  if (!fine) return
  g.band(darkSteel, inlet, -0.114, 0.13, 0.161, 0.083, 0.014, n, front)
  g.band(brass, inlet, -0.042, 0.061, 0.18, 0.117, 0.011, 8, front)
  for (let j = 0; j < 6; j++) {
    const u = -1.117 + j * 0.187
    g.box(black, [u, 0.394, 0.764], [0.136, 0.032, 0.074], 0.007)
  }
  // Contact scars on the exposed keeper rail.
  g.box(darkSteel, [-0.706, 0.347, 0.846], [1.18, 0.081, 0.069], 0.011)
  for (let j = 0; j < 9; j++) {
    const x = -1.233 + j * 0.127
    socketHead(g, [x, 0.347, 0.8805], Z, 0.014)
    if (j % 3 === 0) weep(g, [x, 0.346, 0.8805], [0.004, -0.025, 0], Z, 0.012, j)
  }
}

const soot = metal.satin(0x4d4641)

function solar(p: Plant) {
  const { g, fine, n } = p
  // Separate glass absorbers leave open slots to shed grit. The exposed
  // edge carries a second bank of slender return capillaries in the shade.
  const bank = 9
  for (let i = 0; i < bank; i++) {
    const v = (i - 4) * 0.123
    g.pipe(black, pt(0.044, v, 0), pt(0.952, v, 0), 0.033, n)
    const a = pt(0, v, 0)
    g.turn(
      i === 6 ? soot : smoke,
      a,
      [
        [0.147, 0.024],
        [0.176, 0.046],
        [0.222, 0.053],
        [L - 0.216, 0.053],
        [L - 0.17, 0.049],
        [L - 0.136, 0.028],
      ],
      fine ? 16 : 8,
      plane,
    )
    if (fine) {
      g.pipe(heating, pt(0.031, v, -0.061), pt(0.971, v, -0.061), 0.011, 10)
      g.band(iron, a, 0.162, 0.228, 0.059, 0.041, 0.004, 14, plane)
      g.band(brass, a, L - 0.221, L - 0.149, 0.058, 0.049, 0.003, 14, plane)
    }
  }
  for (const s of sides) {
    const c = pt(0.5, s * 0.585, 0)
    g.box(soot, c, [L + 0.125, 0.081, 0.125], 0.008, plane)
    g.box(iron, pt(0.5, s * 0.59, 0.063), [L - 0.02, 0.097, 0.041], 0.007, plane)
    for (const u of [0.194, 0.573, 0.832]) {
      const tie = pt(u, s * 0.589, 0.036)
      g.band(black, tie, -0.033, 0.059, 0.039, 0, 0.006, n, plane)
    }
    if (!fine) continue
    g.box(corroded, pt(0.5, s * 0.61, -0.053), [L - 0.008, 0.064, 0.06], 0.006, plane)
    for (let j = 0; j < 12; j++) {
      const pos = pt(0.073 + j * 0.078, s * 0.59, 0.0835)
      socketHead(g, pos, exposed, 0.013)
    }
  }
  for (const v of [0.154, 0.542, 0.838]) {
    const p0 = pt(v, 0, -0.083)
    g.box(soot, p0, [0.071, 1.217, 0.066], 0.004, plane)
    g.box(steel, pt(v, 0, 0.053), [0.037, 1.218, 0.017], 0.003, plane)
    if (!fine) continue
    for (let k = -4; k <= 4; k++) {
      const a = pt(v, k * 0.123, 0)
      g.turn(
        brass,
        a,
        [
          [-0.017, 0.047],
          [-0.017, 0.059],
          [0.018, 0.059],
          [0.018, 0.046],
        ],
        15,
        plane,
      )
    }
  }
  // Headers are hexagonal and include thermally isolated end plugs.
  for (const u of [0.037, 0.959]) {
    const c = pt(u, 0, 0)
    g.band(soot, c, -0.681, 0.697, 0.141, 0, 0.015, 8, front)
    g.band(u > 0.5 ? ore : iron, c, -0.566, 0.554, 0.159, 0.121, 0.015, 8, front)
    for (const t of sides) {
      const dir = t > 0 ? front : aft
      g.band(steel, c, 0.644, 0.721, 0.143, 0.069, 0.014, n, dir)
      g.band(ink, c, 0.673, 0.756, 0.092, 0, 0.007, 8, dir)
      if (!fine) continue
      circle(p, c, dir, 0.721, 0.111, 6, 0.012)
      socketHead(g, add(c, [0, 0, 0.756 * t]), [0, 0, t], 0.026)
    }
  }
  if (!fine) return
  // Prototype run of replacement glass bears a faded printed index.
  const c = pt(0.27, 0.59, 0)
  g.box(black, add(c, [0, 0, 0.053]), [0.389, 0.133, 0.034], 0.006, [incline, mul(exposed, -1), Z])
  for (let i = 0; i < 9; i++) {
    const start = add(pt(0.224 + 0.011 * i, 0.59, 0.017), [0, 0, 0.071])
    g.beam(i < 6 ? ash : emergency, start, add(start, mul(exposed, -0.061)), 0.006, 0.009)
  }
}
export function salt(p: Plant) {
  footings(p)
  solar(p)
  crucible(p)
  scraper(p)
  purge(p)
  instrumentation(p)
  shutter(p)
}

// Honeycomb-lined flash bowl. Six overlapping refractory wedges shelter
// the upper cone. The low cusp terminates in a removable grit trap.
function crucible(p: Plant) {
  const { g, fine, n } = p,
    k = fine ? 57 : 15
  g.turn(
    corroded,
    pot,
    [
      [0.762, 0],
      [0.762, 0.176],
      [0.846, 0.203],
      [1.068, 0.214],
      [1.692, 0.538],
      [1.781, 0.566],
      [1.841, 0.547],
      [2.348, 0.544],
      [2.431, 0.402],
      [2.486, 0.289],
      [2.486, 0],
    ],
    k,
    up,
  )
  g.band(iron, pot, 0.642, 0.835, 0.186, 0, 0.019, n, up)
  g.band(black, pot, 0.834, 0.909, 0.246, 0.173, 0.011, n, up)
  g.band(zinc, pot, 0.911, 1.056, 0.229, 0.16, 0.013, n, up)
  g.band(darkSteel, pot, 1.559, 1.685, 0.569, 0.408, 0.017, k, up)
  g.band(iron, pot, 1.657, 1.757, 0.602, 0.472, 0.007, k, up)
  g.band(grout, pot, 1.755, 1.899, 0.578, 0.512, 0.017, k, up)
  g.band(soot, pot, 2.304, 2.414, 0.589, 0.413, 0.017, k, up)
  for (let i = 0; i < 7; i++) {
    const a = (tau * i) / 7 + 0.012,
      b = (tau * (i + 1)) / 7 - 0.012
    const stone = i === 4 ? corroded : i === 1 ? ore : grout
    if (fine) {
      skinPanel(p, stone, pot, up, a, b, 1.83, 2.317, 0.603, 0.643, 0.109, 17)
      skinPanel(
        p,
        shade(stone, 0.779),
        pot,
        up,
        a + 0.009,
        b - 0.009,
        1.151,
        1.574,
        0.27,
        0.517,
        0.071,
        13,
      )
    } else {
      g.turn(
        stone,
        pot,
        [
          [1.843, 0.529],
          [1.843, 0.604],
          [2.317, 0.648],
          [2.317, 0.532],
        ],
        3,
        up,
        a,
        b,
      )
      g.turn(
        corroded,
        pot,
        [
          [1.153, 0.219],
          [1.153, 0.271],
          [1.567, 0.52],
          [1.567, 0.442],
        ],
        3,
        up,
        a + 0.008,
        b - 0.008,
      )
    }
    const r: V = [Math.sin(a), 0, Math.cos(a)],
      tangent = cross(Y, r)
    const brace: Axes = [Y, r, tangent]
    g.loft(
      soot,
      [
        [1.727, 0.052, 0.039, 0.009, 0.602],
        [2.167, 0.027, 0.024, 0.007, 0.623],
        [2.365, 0.056, 0.034, 0.009, 0.629],
      ],
      pot,
      brace,
    )
    if (!fine) continue
    for (const u of [1.78, 2.299]) {
      const c = add(pot, add(mul(r, u < 2 ? 0.649 : 0.671), [0, u, 0]))
      socketHead(g, c, r, 0.023)
    }
    const mid = (a + b) / 2
    const pos = (r: number, d: number): V => add(pot, [r * Math.sin(mid), d, r * Math.cos(mid)])
    const tip = pos(0.629, 2.322),
      base = pos(0.683, 2.392)
    g.beam(ox, tip, base, 0.063, 0.089, 0.008)
  }
  // The carbon strap passes under four stay tabs over the hard layer.
  g.band(black, pot, 2.067, 2.146, 0.647, 0.576, 0.006, k, up)
  g.band(iron, pot, 2.104, 2.121, 0.658, 0.614, 0.004, k, up)
  g.turn(
    ore,
    pot,
    [
      [2.36, 0.421],
      [2.367, 0.688],
      [2.401, 0.691],
      [2.435, 0.681],
      [2.485, 0.277],
      [2.47, 0.197],
    ],
    k,
    up,
  )
  g.band(iron, pot, 2.456, 2.546, 0.349, 0.178, 0.016, n, up)
  if (!fine) return
  circle(p, pot, up, 2.546, 0.296, 11, 0.017)
  circle(p, pot, up, 1.757, 0.568, 13, 0.016, 0.113)
  for (const s of sides) {
    const axis = facing(s)
    g.band(iron, add(pot, [0, 0.729, 0]), 0.101, 0.236, 0.061, 0, 0.008, n, axis)
    g.band(brass, add(pot, [0, 0.729, 0]), 0.207, 0.273, 0.043, 0, 0.004, 6, axis)
    const handle = add(pot, [0.26 * s, 0.685, 0])
    g.pipe(steel, handle, add(handle, [0, 0.089, 0]), 0.011, 9)
    const link = add(pot, [s * 0.561, 1.824, 0.161])
    g.pipe(black, add(link, [0, -0.166, 0]), add(link, [0, 0.011, 0]), 0.039, n)
    g.band(zinc, link, -0.049, 0.036, 0.067, 0, 0.003, 6, up)
  }
  const drum: V = [-0.804, 2.047, 0.598]
  g.box(soot, drum, [0.344, 0.205, 0.154], 0.024)
  tag(p, add(drum, [0, 0, 0.081]), 0.281, 'S-11')
  const inspection: V = [-0.467, 2.01, 0.562]
  g.band(darkSteel, inspection, -0.075, 0.116, 0.126, 0, 0.014, n, front)
  g.band(brass, inspection, 0.099, 0.152, 0.117, 0.074, 0.013, n, front)
  g.band(smoke, inspection, 0.088, 0.142, 0.086, 0, 0.008, n, front)
  circle(p, inspection, front, 0.152, 0.096, 6, 0.009)
  roll(
    p,
    ox,
    pot,
    up,
    [
      [1.298, 0.332],
      [1.309, 0.369],
      [1.339, 0.39],
      [1.36, 0.377],
    ],
    48,
  )
}

// Hollow drive quill on the common service axis. The side motor can be
// removed from the outside without breaking the thermal circuit.
function scraper(p: Plant) {
  const { g, n, fine } = p
  g.band(soot, pot, 2.508, 2.741, 0.223, 0, 0.023, n, up)
  g.band(bright, pot, 2.723, 3.062, 0.121, 0, 0.014, n, up)
  g.band(black, pot, 2.795, 2.974, 0.269, 0, 0.008, n, up)
  g.band(brass, pot, 2.949, 2.999, 0.238, 0, 0.009, n, up)
  g.band(iron, pot, 2.992, 3.081, 0.184, 0, 0.009, 8, up)
  g.band(soot, pot, 3.053, 3.132, 0.107, 0, 0.004, n, up)
  const motor: V = [-1.225, 0, 0.012]
  g.band(ink, motor, 2.361, 2.559, 0.219, 0.089, 0.012, n, up)
  g.turn(
    ore,
    motor,
    [
      [2.448, 0],
      [2.448, 0.173],
      [2.47, 0.209],
      [2.658, 0.207],
      [2.71, 0.178],
      [2.727, 0.113],
      [2.727, 0],
    ],
    n,
    up,
  )
  g.band(zinc, motor, 2.614, 2.945, 0.089, 0, 0.011, n, up)
  g.band(soot, motor, 2.799, 2.979, 0.133, 0, 0.009, n, up)
  g.beam(soot, [-1.249, 2.416, 0.01], [-0.914, 2.452, 0.019], 0.119, 0.152, 0.011)
  const m = add(motor, [0, 2.894, 0]),
    q = add(pot, [0, 2.894, 0])
  const dir = unit(sub(q, m)),
    normal = cross(dir, Y)
  const pitch = Math.asin((0.271 - 0.139) / Math.hypot(...sub(q, m)))
  // Exact common tangents on two dissimilar sheaves.
  const band: V[] = []
  const k = fine ? 34 : 9
  for (let i = 0; i <= k; i++) {
    const theta = ((Math.PI + 2 * pitch) * i) / k - Math.PI / 2 - pitch
    band.push(add(q, add(mul(normal, 0.271 * Math.sin(theta)), mul(dir, 0.271 * Math.cos(theta)))))
  }
  for (let i = 0; i <= k; i++) {
    const theta = ((Math.PI - 2 * pitch) * i) / k + Math.PI / 2 + pitch
    band.push(add(m, add(mul(normal, 0.139 * Math.sin(theta)), mul(dir, 0.139 * Math.cos(theta)))))
  }
  band.push(band[0])
  for (const y of [-0.035, 0.031]) {
    const path = band.map((v, i) => {
      const radial = unit(sub(v, i <= k || i === band.length - 1 ? q : m))
      return [
        [0.014, -0.017],
        [0.014, 0.017],
        [-0.009, 0.017],
        [-0.009, -0.017],
      ].map(([r, d]) => add(add(v, mul(radial, r)), [0, y + d, 0]))
    })
    for (let i = 0; i < 4; i++)
      skin(
        g,
        path.map((a) => [a[i], a[(i + 1) % 4]]),
        fibre,
      )
  }
  g.loft(
    iron,
    [
      [-0.872, 0.067, 0.172, 0.009, 0, -0.036],
      [-0.568, 0.071, 0.2, 0.023, 0, -0.03],
      [-0.207, 0.096, 0.29, 0.014],
    ],
    [-0.623, 3.035, 0.04],
    lateral,
  )
  if (!fine) return
  circle(p, pot, up, 3.081, 0.148, 6, 0.016)
  for (let i = 0; i < 17; i++) {
    const t = (tau * i) / 17
    const a = add(motor, [0.207 * Math.sin(t), 2.485, 0.207 * Math.cos(t)])
    g.pipe(soot, a, add(a, [0, 0.164, 0]), 0.012, 6)
  }
  for (const s of sides) {
    const a = add(motor, [0.094 * s, 2.453, 0.147])
    g.beam(black, a, add(a, [0.034, 0.578, 0.019]), 0.031, 0.04, 0.003)
  }
  const head: V = [-1.265, 3.049, 0.204]
  g.box(black, head, [0.337, 0.084, 0.041], 0.009)
  stencil(p, add(head, [0, 0, 0.0205]), 'P-6', 0.055, paper)
  for (const s of sides) socketHead(g, add(head, [0.147 * s, 0, 0.0205]), Z, 0.009)
}

// Vapour return and copper downcomer. The upper hot line enters at the
// tangent on the shaded side. Salt is withdrawn into a clamped wet can.
function purge(p: Plant) {
  const { g, fine, n } = p
  const head = pt(0.959, -0.438, 0)
  formedTube(
    g,
    heating,
    [
      head,
      [head[0] - 0.241, head[1], head[2]],
      [-0.344, 2.49, -0.792],
      [-0.892, 2.49, -0.792],
      [-0.897, 2.227, -0.792],
      [-0.898, 2.227, -0.427],
    ],
    0.056,
    0.112,
    fine ? 16 : 7,
  )
  g.band(iron, [-0.898, 2.227, -0.548], -0.059, 0.06, 0.092, 0, 0.011, n, front)
  const fall: V = [-0.625, 1.326, -0.264],
    cold = pt(0.028, -0.443, 0.036)
  formedTube(
    g,
    iron,
    [
      fall,
      [-0.625, 1.326, -0.86],
      [0.146, 1.326, -0.86],
      [0.525, 0.693, -0.86],
      [0.523, 0.433, -0.541],
      cold,
    ],
    0.062,
    0.131,
    fine ? 17 : 7,
  )
  const pan: V = [-0.614, 0, 0.036]
  g.band(soot, pan, 0.352, 0.435, 0.31, 0, 0.014, n, up)
  g.turn(
    ore,
    pan,
    [
      [0.397, 0],
      [0.397, 0.21],
      [0.443, 0.271],
      [0.576, 0.297],
      [0.662, 0.261],
      [0.693, 0.182],
      [0.693, 0],
    ],
    n,
    up,
  )
  g.band(steel, pan, 0.527, 0.594, 0.311, 0.268, 0.008, n, up)
  for (const s of sides) {
    const hinge = add(pan, [s * 0.229, 0.587, 0.191])
    g.band(ink, hinge, -0.052, 0.041, 0.059, 0, 0.007, n, front)
    if (fine) socketHead(g, add(hinge, [0, 0, 0.041]), Z, 0.023)
  }
  formedTube(
    g,
    steel,
    [
      [-0.843, 0.578, 0.245],
      [-0.843, 0.578, 0.473],
      [-0.386, 0.578, 0.473],
      [-0.386, 0.578, 0.245],
    ],
    0.018,
    0.081,
    fine ? 14 : 6,
  )
  g.band(black, [-0.624, 0.578, 0.473], -0.127, 0.126, 0.027, 0, 0.006, n)
  const shell: V = [0.274, 1.27, -0.719]
  g.box(soot, shell, [0.427, 0.589, 0.218], 0.023)
  vent(p, add(shell, [0, -0.032, -0.112]), 0.37, 0.359, 11, iron, aft)
  if (!fine) return
  for (const h of [-0.225, 0.376])
    fitting(p, [h, h < 0 ? 1.326 : 0.938, -0.86], h < 0 ? X : unit([0.379, -0.633, 0]), 0.062)
  fitting(p, [-0.625, 2.49, -0.792], X, 0.056)
  fitting(p, [0.935, 0.45, -0.58], unit(sub(cold, [0.523, 0.433, -0.541])), 0.06)
  g.band(darkSteel, [-0.164, 1.326, -0.86], -0.17, 0.079, 0.088, 0.038, 0.008, n)
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6
    const y = 1.326 + Math.sin(a) * 0.087,
      z = -0.86 + Math.cos(a) * 0.087
    g.pipe(iron, [-0.294, y, z], [-0.106, y, z], 0.011, 8)
  }
  const cap: V = [0.051, 1.384, -0.716]
  g.pipe(iron, cap, [0.051, 1.616, -0.716], 0.053, n)
  g.band(ox, cap, 0.132, 0.203, 0.064, 0, 0.005, n, up)
  conduit(
    p,
    [
      [-1.154, 2.517, -0.083],
      [-1.142, 2.518, -0.419],
      [-0.889, 1.919, -0.798],
      [-0.874, 1.499, -0.859],
      [-0.872, 1.297, -0.879],
      [-0.618, 1.202, -0.867],
      [-0.618, 0.952, -0.874],
    ],
    0.027,
    0.116,
  )
  conduit(
    p,
    [
      [0.295, 1.548, -0.715],
      [0.295, 1.891, -0.682],
      [0.15, 2.343, -0.727],
      [0.174, 2.614, -0.686],
    ],
    0.021,
    0.089,
  )
  const coupler: V = [-0.897, 2.151, -0.676]
  g.pipe(steel, [-0.897, 2.244, -0.676], [-0.897, 1.902, -0.676], 0.026, 12)
  g.band(iron, coupler, -0.237, -0.198, 0.038, 0, 0.004, 6, up)
  g.beam(iron, [-0.897, 1.929, -0.676], [-0.897, 1.94, -0.48], 0.049, 0.051)
  // Eroded shutoff, wire tether and side drain on the wet can.
  const lever: V = [-0.847, 0.571, 0.104]
  g.beam(iron, lever, add(lever, [-0.175, 0.019, 0]), 0.047, 0.046, 0.006)
  g.band(brass, add(lever, [-0.154, 0.019, 0]), -0.042, 0.031, 0.037, 0, 0.006, 6, up)
  const cable = bezier(
    add(lever, [-0.168, 0.022, 0]),
    [-1.208, 0.493, 0.157],
    [-1.222, 0.446, 0.247],
    [-1.054, 0.411, 0.517],
    20,
  )
  strand(g, wire, cable, 0.01, 7)
  g.band(iron, [-1.056, 0.399, 0.517], -0.023, 0.037, 0.034, 0, 0.004, n, up)
  for (let k = 0; k < 13; k++) {
    const a = (tau * k) / 13
    g.pipe(
      soot,
      [-0.766 + 0.024 * k, 0.577, 0.473],
      [-0.758 + 0.024 * k, 0.577, 0.473],
      0.028 + 0.002 * Math.sin(a),
      8,
    )
  }
}

// Separate stand for the bleed valves. Controls project through the
// front of the cooling recess while room remains above the service hatch.
function instrumentation(p: Plant) {
  const { g, fine, n } = p
  const stem: V = [0.982, 0, 0.545]
  g.box(iron, add(stem, [0, 0.481, 0]), [0.348, 0.147, 0.227], 0.017)
  g.loft(
    soot,
    [
      [0.507, 0.123, 0.107, 0.019],
      [0.812, 0.085, 0.068, 0.016, -0.188, -0.052],
      [1.244, 0.097, 0.095, 0.014, -0.213, -0.056],
    ],
    stem,
    vertical,
  )
  g.beam(iron, [0.761, 1.113, 0.58], [1.156, 0.528, 0.457], 0.056, 0.086, 0.007)
  const cap: V = [0.857, 1.172, 0.654]
  g.loft(
    black,
    [
      [-0.343, 0.227, 0.084, 0.027],
      [-0.291, 0.254, 0.097, 0.028],
      [0.19, 0.243, 0.102, 0.022],
      [0.298, 0.21, 0.079, 0.027, -0.024, -0.004],
      [0.324, 0.183, 0.061, 0.011, -0.026, -0.006],
    ],
    cap,
    lateral,
  )
  g.box(ore, add(cap, [-0.018, 0, 0.094]), [0.568, 0.436, 0.052], 0.016)
  const read = add(cap, [-0.091, 0.001, 0.123])
  g.box(black, read, [0.338, 0.26, 0.039], 0.011)
  if (fine) dial(p, add(read, [0, 0, 0.02]), 0.112, 0.324)
  else {
    g.band(steel, read, 0.011, 0.049, 0.112, 0, 0.008, n, front)
    g.band(paper, read, 0.043, 0.058, 0.095, 0, 0.006, n, front)
  }
  const glass = add(cap, [0.155, 0, 0.111])
  g.box(ink, glass, [0.094, 0.354, 0.044], 0.009)
  g.box(p.glass, add(glass, [0, 0, 0.027]), [0.077, 0.309, 0.024], 0.009)
  for (let i = 0; i < 11; i++)
    g.box(i < 8 ? live : emergency, add(glass, [0, -0.132 + i * 0.026, 0.041]), [0.049, 0.014, 0.005])
  const stem2: V = [0.38, 0.723, 0.591]
  g.pipe(steel, [0.729, 0.81, 0.513], stem2, 0.044, n)
  g.band(iron, stem2, -0.086, 0.114, 0.077, 0, 0.01, n, front)
  g.band(soot, stem2, 0.08, 0.166, 0.051, 0, 0.011, n, front)
  g.band(ox, stem2, 0.133, 0.169, 0.158, 0.131, 0.009, n, front)
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3 + 0.227
    g.beam(
      ox,
      add(stem2, [0, 0, 0.141]),
      add(stem2, [0.141 * Math.sin(a), 0.141 * Math.cos(a), 0.154]),
      0.023,
      0.03,
    )
  }
  g.band(brass, stem2, 0.149, 0.187, 0.033, 0, 0.004, 6, front)
  conduit(
    p,
    [
      [0.624, 1.213, 0.611],
      [0.337, 1.168, 0.634],
      [0.118, 0.77, 0.721],
      [0.065, 0.421, 0.56],
      [-0.132, 0.424, 0.529],
    ],
    0.026,
    0.093,
    fibre,
  )
  if (!fine) return
  for (const s of sides) {
    for (const t of sides) {
      const bolt = add(cap, [-0.018 + s * 0.261, 0.186 * t, 0.12])
      socketHead(g, bolt, Z, 0.012)
      if (t > 0) weep(g, bolt, [0.004, -0.214, 0], Z, 0.013, 63 + s)
    }
    g.box(iron, add(cap, [-0.281 * s, 0, 0.067]), [0.062, 0.099, 0.042], 0.008)
  }
  stencil(p, add(cap, [-0.108, -0.168, 0.12]), 'A-50', 0.044, paper)
  scuff(g, add(cap, [-0.177, 0.189, 0.12]), add(cap, [0.042, 0.192, 0.12]), Z, 0.006, 51)
  conduit(
    p,
    [
      [0.384, 0.723, 0.563],
      [0.384, 0.723, 0.347],
      [0.732, 0.71, 0.312],
      [0.792, 0.702, 0.57],
    ],
    0.025,
    0.087,
    heating,
  )
  conduit(
    p,
    [
      [0.723, 0.934, 0.641],
      [0.723, 0.863, 0.686],
      [0.802, 0.738, 0.744],
      [0.801, 0.612, 0.625],
      [0.927, 0.573, 0.571],
    ],
    0.013,
    0.043,
  )
  const decanter: V = [0.267, 1.919, 0.358]
  g.pipe(iron, add(decanter, [0.315, 0, 0]), add(decanter, [-0.369, 0, 0]), 0.041, n)
  g.band(soot, decanter, -0.116, 0.074, 0.083, 0, 0.007, n, up)
  g.band(smoke, decanter, 0.054, 0.337, 0.057, 0, 0.007, n, up)
  g.band(iron, decanter, 0.314, 0.38, 0.074, 0, 0.008, n, up)
  g.band(brass, decanter, 0.354, 0.427, 0.047, 0, 0.007, 6, up)
  for (let i = 0; i < 9; i++) {
    const q = add(decanter, [0.007, 0.092 + 0.024 * i, 0.056])
    g.box(ash, q, [i % 3 ? 0.023 : 0.047, 0.004, 0.005])
  }
  conduit(
    p,
    [add(decanter, [0, 0.411, 0]), [0.266, 2.463, 0.356], [0.18, 2.577, 0.423], [0.145, 2.657, 0.375]],
    0.018,
    0.064,
    heating,
  )
  weld(g, [0.882, 0.507, 0.6585], [1.074, 0.507, 0.6585], Z, 0.004, 795)
}

// A return lip sheds dust to the hot side. The replaceable runner hides
// the leading edge of the collector and carries the wiper carriage.
function shutter(p: Plant) {
  const { g, fine, n } = p
  const crown = pt(0.942, 0.07, 0.117)
  g.box(soot, crown, [0.173, 1.281, 0.12], 0.018, plane)
  g.box(ore, pt(0.954, 0.072, 0.178), [0.236, 1.295, 0.052], 0.007, plane)
  g.box(black, pt(0.924, 0.068, 0.188), [0.141, 0.936, 0.062], 0.006, plane)
  for (let j = 0; j < 7; j++)
    g.box(
      j % 3 ? iron : grout,
      pt(0.921, -0.349 + 0.124 * j, 0.221),
      [0.042, 0.088, 0.018],
      0.003,
      plane,
    )
  // Shaded, cross-braced machine side.
  const screen: V = [-1.317, 1.883, 0.024]
  g.loft(
    ore,
    [
      [0.961, 0.041, 0.131, 0.013, -0.022],
      [1.638, 0.072, 0.391, 0.021, -0.008],
      [2.429, 0.087, 0.414, 0.027],
    ],
    [-1.317, 0, 0.024],
    vertical,
  )
  g.beam(
    darkSteel,
    add(screen, [0, -0.692, -0.109]),
    add(screen, [0.196, -0.506, -0.488]),
    0.056,
    0.087,
    0.009,
  )
  g.beam(
    soot,
    add(screen, [0, -0.603, 0.121]),
    add(screen, [0.196, -0.391, 0.365]),
    0.066,
    0.069,
    0.008,
  )
  vent(p, add(screen, [-0.073, 0.152, 0]), 0.52, 0.481, 14, iron, [[-1, 0, 0], Z, Y])
  g.band(ink, add(screen, [0, -0.327, 0]), -0.047, 0.139, 0.115, 0, 0.013, n, facing(-1))
  g.band(zinc, add(screen, [0, -0.327, 0]), 0.112, 0.163, 0.095, 0.059, 0.008, n, facing(-1))
  g.band(ore, add(screen, [0, -0.327, 0]), 0.129, 0.174, 0.054, 0, 0.007, 6, facing(-1))
  const panel: V = [1.411, 0.172, 0.714]
  g.box(black, panel, [0.186, 0.207, 0.048], 0.007)
  g.box(iron, add(panel, [0, 0, 0.026]), [0.161, 0.167, 0.029], 0.005)
  if (!fine) return
  for (const s of sides) {
    const seat = pt(0.947, 0.072 + s * 0.544, 0.204)
    socketHead(g, seat, exposed, 0.023)
    g.box(soot, pt(0.974, s * 0.526, 0.08), [0.134, 0.122, 0.313], 0.017, plane)
  }
  for (let j = 0; j < 7; j++) {
    const pos = pt(0.918, -0.401 + 0.144 * j, 0.205)
    socketHead(g, pos, exposed, 0.009)
  }
  for (let j = 0; j < 4; j++) {
    const at = add(panel, [0, 0.053 - 0.034 * j, 0.0405])
    strip(p, j % 2 ? emergency : ink, at[0], at[1], at[2], 0.117, 0.017)
  }
  const screenBar: V = [-1.364, 1.811, 0.377]
  g.box(iron, screenBar, [0.081, 0.581, 0.083], 0.005)
  for (const t of sides) {
    const end = add(screenBar, [0, 0.251 * t, 0.0415])
    socketHead(g, end, Z, 0.013)
    weep(g, end, [0.005, -0.062, 0], Z, 0.018, 371 + t)
  }
}
