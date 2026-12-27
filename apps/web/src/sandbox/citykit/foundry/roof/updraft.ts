// Dry-zone wind aspirator. The lower stack stays cylindrical through
// its moving bearing. Air escapes between curved steel vanes. The roof
// curb is anchored independently of the two service trestles.
import { add, along, cross, mul, sub, Y, Z, type Axes, type V } from '../../../vessel/geometry.ts'
import { metal, formedTube } from '../../../port/metalwork.ts'
import { bezier, coordinate, shade, sides, skin, socketHead, strand, tau, vertical } from '../form.ts'
import { cast, basalt } from '../mineral.ts'
import { weep, weld } from '../wear.ts'
import { darkSteel, dial, fitting, hatch, ink, tag, wire, zinc } from './hardware.ts'
import { aft, brass, circle, conduit, emergency, facing, iron, live, ox, pale, vent } from './field.ts'
import { black, bright, front, rubber, steel, up, type Plant } from './stock.ts'
import { roll, skinPanel } from './sheet.ts'
import { serviceLadder } from './access.ts'

const carbon = metal.carbon(0x343231)
const clay = metal.ceramic(0x765348)
const umber = metal.grit(0x78614e)
const bronze = metal.turned(0x886b55)
const ochre = metal.enamel(0x875133)
const castIron = metal.satin(0x5a5551)
const metalDust = metal.grit(0x827969)
const masonry = metal.grit(0x63564b)
const base: V = [0, 0, 0]
const around = (a: number, r: number, y: number): V => [r * Math.sin(a), y, r * Math.cos(a)]
const radial = (a: number): V => around(a, 1, 0)

function throat(p: Plant) {
  const { g, fine } = p,
    n = fine ? 57 : 16
  // Panel seams lie entirely outside the replaceable ceramic liner.
  g.band(black, base, 0, 0.178, 1.047, 0.616, 0.013, n, up)
  g.turn(
    carbon,
    base,
    [
      [0.116, 0.739],
      [0.116, 0.906],
      [0.248, 0.931],
      [0.388, 0.735],
      [0.63, 0.653],
      [1.249, 0.629],
      [2.78, 0.638],
      [3.51, 0.712],
      [3.913, 0.722],
      [3.964, 0.62],
      [3.918, 0.586],
      [0.329, 0.586],
      [0.117, 0.732],
    ],
    n,
    up,
  )
  g.band(iron, base, 0.237, 0.317, 0.945, 0.753, 0.012, n, up)
  for (const y of [0.598, 1.284, 2.139, 2.958, 3.262]) {
    const r = y > 2.8 ? 0.711 : 0.674
    g.band(soot, base, y - 0.059, y + 0.048, r, 0.611, 0.009, n, up)
    g.band(y === 2.139 ? ochre : steel, base, y - 0.017, y + 0.011, r + 0.019, r - 0.031, 0.005, n, up)
  }
  g.turn(
    soot,
    base,
    [
      [3.277, 0.644],
      [3.339, 0.771],
      [3.471, 0.871],
      [3.51, 0.892],
      [3.625, 0.833],
      [3.631, 0.693],
      [3.602, 0.659],
    ],
    n,
    up,
  )
  if (!fine) return
  circle(p, base, up, 0.178, 0.986, 17, 0.026)
  for (let j = 0; j < 9; j++) {
    const a = ((j + 0.29) * tau) / 9
    g.beam(iron, around(a, 0.899, 0.299), around(a, 0.641, 0.612), 0.048, 0.084, 0.005)
  }
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 9,
      b = a + tau / 9
    for (const [lo, hi] of [
      [0.619, 1.256],
      [1.296, 2.101],
      [2.164, 2.941],
    ]) {
      const coat = i === 2 && lo > 2 ? ochre : i % 3 ? castIron : clay
      skinPanel(
        p,
        coat,
        base,
        up,
        a + 0.013,
        b - 0.013,
        lo,
        hi,
        0.654,
        hi > 2.1 ? 0.672 : 0.648,
        0.041,
        9,
      )
      for (const h of [lo + 0.042, hi - 0.044]) {
        const r = 0.653 + ((hi > 2.1 ? 0.018 : -0.006) * (h - lo)) / (hi - lo)
        socketHead(g, around(a + 0.098, r, h), radial(a + 0.098), 0.012)
      }
    }
  }
  g.band(iron, base, 3.884, 3.951, 0.739, 0.618, 0.014, 48, up)
  roll(
    p,
    umber,
    base,
    up,
    [
      [3.951, 0.712, 0.79],
      [3.979, 0.681, 1.12],
      [3.986, 0.623, 0.83],
      [3.962, 0.596, 0.71],
      [3.919, 0.589, 0.63],
    ],
    52,
  )
}

const soot = metal.satin(0x413f3b)

function outriggers(p: Plant) {
  const { g, n, fine } = p
  for (const s of sides) {
    const side = facing(s),
      x = s * 1.267
    cast(g, s < 0 ? masonry : basalt, [x, 0.201, 0.728], front, 0.452, 0.402, 1.579, fine, {
      batter: [0.069, 0.049],
      ties: [1, 2],
      lot: 321 + s,
    })
    g.box(ink, [x, 0.418, -0.057], [0.398, 0.129, 1.446], 0.029)
    for (const z of [0.477, -0.608]) {
      const lower: V = [x, 0.467, z],
        upper: V = [s * 0.753, 3.432, 0.498 * z]
      const axis = along(lower, upper)
      const end = Math.hypot(...sub(upper, lower))
      g.loft(
        soot,
        [
          [0, 0.139, 0.097, 0.019],
          [0.339, 0.084, 0.066, 0.014],
          [end - 0.289, 0.053, 0.053, 0.006],
          [end, 0.084, 0.076, 0.016],
        ],
        lower,
        axis,
      )
      g.beam(
        iron,
        add(lower, [0.054 * s, 0, 0.017]),
        add(upper, [0.047 * s, 0, 0.017]),
        0.084,
        0.073,
        0.006,
      )
      g.box(iron, lower, [0.309, 0.126, 0.306], 0.015)
      g.band(iron, upper, -0.074, 0.169, 0.112, 0, 0.013, n, side)
      g.band(ox, upper, 0.142, 0.204, 0.079, 0, 0.009, 8, side)
      if (!fine) continue
      socketHead(g, add(upper, [s * 0.204, 0, 0]), side[0], 0.034)
      for (const u of sides)
        for (const v of sides) socketHead(g, add(lower, [u * 0.118, 0.063, v * 0.114]), Y, 0.023)
      for (let i = 0; i < 4; i++) {
        const at = coordinate(lower, axis, 0.423 + i * 0.671, 0, 0)
        g.band(iron, at, -0.047, 0.05, 0.103, 0, 0.011, n, axis)
        g.band(i === 2 ? ochre : carbon, at, 0.012, 0.044, 0.111, 0.092, 0.005, n, axis)
      }
    }
    const lower: V = [x, 0.58, -0.538],
      upper: V = [0.816 * s, 3.224, 0.251]
    g.beam(iron, lower, upper, 0.061, 0.057, 0.005)
    g.beam(iron, [x, 0.597, 0.466], [s * 0.804, 3.321, -0.326], 0.062, 0.042, 0.004)
    for (const h of [0.451, 1.487, 2.664]) {
      const span = s * (1.31 - 0.173 * h)
      g.beam(h < 1 ? ochre : soot, [s * 0.59, h, -0.011], [span, h, -0.012], 0.129, 0.159, 0.011)
      g.beam(iron, [span, h, 0.471 - 0.037 * h], [span, h, -0.611 + 0.089 * h], 0.082, 0.077, 0.008)
      if (fine) {
        const pivot: V = [span, h, -0.026]
        g.band(castIron, pivot, -0.064, 0.074, 0.103, 0, 0.009, n, side)
        g.band(black, pivot, 0.059, 0.103, 0.074, 0, 0.008, 8, side)
        socketHead(g, add(pivot, [s * 0.103, 0, 0]), side[0], 0.023)
      }
    }
  }
}

// Turbine section. Each blade has two distinct curved faces, rolled edges,
// a lean in the direction of rotation and a narrow dust-shedding hem.
// The profile is generated from the two actual attachment circles.
function baskets(p: Plant) {
  const { g, fine } = p,
    steps = fine ? 58 : 22
  g.band(black, base, 3.578, 3.6695, 0.819, 0.693, 0.013, steps, up)
  g.band(zinc, base, 3.61, 3.669, 0.854, 0.739, 0.008, steps, up)
  g.turn(
    castIron,
    base,
    [
      [3.694, 0.776],
      [3.701, 0.921],
      [3.739, 1.067],
      [3.754, 1.167],
      [3.817, 1.198],
      [3.856, 1.173],
      [3.861, 0.79],
      [3.841, 0.773],
    ],
    steps,
    up,
  )
  g.band(ochre, base, 3.795, 3.854, 1.211, 1.093, 0.012, steps, up)
  g.turn(
    iron,
    base,
    [
      [4.657, 0.401],
      [4.668, 1.069],
      [4.695, 1.182],
      [4.776, 1.174],
      [4.832, 0.974],
      [4.843, 0.78],
      [4.841, 0],
    ],
    steps,
    up,
  )
  g.band(soot, base, 4.727, 4.785, 1.196, 1.14, 0.009, steps, up)
  g.turn(
    clay,
    base,
    [
      [4.785, 0],
      [4.792, 0.941],
      [4.855, 0.904],
      [4.933, 0.702],
      [4.982, 0.422],
      [5.009, 0.256],
      [5.009, 0],
    ],
    steps,
    up,
  )
  g.band(black, base, 4.983, 5.054, 0.221, 0, 0.012, steps, up)
  const radialCount = fine ? 8 : 4,
    verticalCount = fine ? 10 : 3
  const count = 13
  for (let j = 0; j < count; j++) {
    const q = (tau * j) / count
    function pos(i: number, k: number, gap: number) {
      const u = k / radialCount,
        h = i / verticalCount
      const y = 3.826 + 0.899 * h
      const a = q + 0.19 * h + 0.326 * u * u + 0.053 * u + gap
      const r = 0.79 + 0.358 * u + 0.037 * Math.sin(h * Math.PI)
      return around(a, r, y)
    }
    const row = (d: number) =>
      Array.from({ length: verticalCount + 1 }, (_, i) =>
        Array.from({ length: radialCount + 1 }, (_, k) => pos(i, k, d)),
      )
    const left = row(-0.008),
      right = row(0.008)
    skin(g, left, (i, k) =>
      shade(j === 8 ? steel : castIron, 0.744 + (0.26 * k) / radialCount + 0.11 * Math.sin(i * 0.57)),
    )
    skin(g, right, j === 8 ? iron : soot, false, true)
    for (const edge of [0, radialCount]) {
      const path = [left.map((r) => r[edge]), right.map((r) => r[edge])]
      skin(g, path, edge === 0 ? black : iron, false, edge !== 0)
    }
    if (!fine) continue
    const path = right.map((a) => a[radialCount])
    strand(g, j % 4 === 0 ? ox : steel, path, 0.012, 7)
    const tab = around(q + 0.413, 1.209, 3.821)
    socketHead(g, tab, radial(q + 0.413), 0.016)
    const top = around(q + 0.534, 1.193, 4.752)
    socketHead(g, top, radial(q + 0.534), 0.017)
    for (const h of [2, 8]) {
      const a = pos(h, 7, -0.009)
      const b = pos(h, 3, -0.008)
      g.beam(iron, a, b, 0.014, 0.024, 0.002)
    }
  }
  if (!fine) return
  circle(p, base, up, 5.054, 0.17, 8, 0.013)
  g.band(zinc, base, 4.893, 4.908, 0.812, 0.743, 0.005, steps, up)
  for (let i = 0; i < 11; i++) {
    const t = (i * tau) / 11
    g.beam(iron, around(t, 0.183, 5.002), around(t, 0.821, 4.871), 0.029, 0.036, 0.004)
    g.beam(iron, around(t, 0.818, 4.873), around(t, 1.021, 4.784), 0.031, 0.037, 0.003)
  }
}

export function updraft(p: Plant) {
  throat(p)
  outriggers(p)
  baskets(p)
  serviceLadder(p, 0.579)
  bearing(p)
  capture(p)
  governor(p)
  returnAir(p)
}

// The load is carried on twelve replaceable axial rollers, not by the
// front service frame. Ends of each roller sit in recessed carrier ears.
function bearing(p: Plant) {
  const { g, fine } = p
  for (let i = 0; i < 12; i++) {
    const t = (tau * (i + 0.42)) / 12
    const a = around(t, 0.811, 3.681),
      v = radial(t)
    const ax: Axes = [v, cross(Y, v), Y]
    g.band(bright, a, -0.057, 0.072, 0.021, 0, 0.003, fine ? 15 : 7, ax)
    g.band(black, a, -0.078, 0.088, 0.013, 0, 0.002, fine ? 11 : 6, ax)
    if (fine) {
      g.box(castIron, add(a, mul(v, 0.082)), [0.013, 0.054, 0.044], 0.004, ax)
      socketHead(g, add(a, mul(v, 0.088)), v, 0.011)
    }
  }
  const probe: V = [-0.726, 3.61, 0.591]
  g.pipe(brass, probe, [-0.726, 3.751, 0.59], 0.039, fine ? 14 : 7)
  g.pipe(iron, [-0.72, 3.609, 0.586], [-0.531, 3.548, 0.484], 0.051, fine ? 15 : 6)
  g.band(soot, probe, -0.097, 0.042, 0.058, 0, 0.011, fine ? 14 : 7, up)
  conduit(
    p,
    [
      [-0.748, 3.601, 0.601],
      [-0.956, 3.586, 0.669],
      [-0.903, 3.128, 0.623],
      [-0.938, 2.401, 0.58],
      [-1.074, 2.153, 0.683],
    ],
    0.023,
    0.102,
  )
}

// Dust falls down a tangential separator into the small pull-out sump.
// The inclined branch above the sight tap feeds the scavenge ejector.
function capture(p: Plant) {
  const { g, fine, n } = p,
    k = fine ? 36 : 10
  const c: V = [0.829, 0, 0.594]
  g.turn(
    clay,
    c,
    [
      [0.704, 0],
      [0.704, 0.113],
      [0.883, 0.124],
      [1.537, 0.293],
      [1.644, 0.308],
      [2.27, 0.309],
      [2.345, 0.264],
      [2.406, 0.125],
      [2.41, 0],
    ],
    k,
    up,
  )
  g.band(black, c, 0.666, 0.821, 0.133, 0, 0.014, n, up)
  g.turn(
    castIron,
    c,
    [
      [0.384, 0],
      [0.384, 0.174],
      [0.424, 0.231],
      [0.603, 0.232],
      [0.665, 0.161],
      [0.703, 0.129],
      [0.703, 0],
    ],
    n,
    up,
  )
  g.band(ink, c, 0.576, 0.619, 0.249, 0.171, 0.008, k, up)
  g.band(ochre, c, 0.621, 0.677, 0.237, 0.143, 0.011, k, up)
  g.beam(iron, [0.623, 0.441, 0.602], [1.179, 0.441, 0.546], 0.103, 0.151, 0.011)
  for (const y of [1.592, 2.232]) {
    g.band(soot, c, y - 0.053, y + 0.067, 0.334, 0.264, 0.013, k, up)
    g.band(zinc, c, y - 0.024, y + 0.016, 0.346, 0.316, 0.008, k, up)
    g.beam(soot, [0.548, y, 0.624], [0.421, y, 0.418], 0.091, 0.108, 0.008)
  }
  formedTube(
    g,
    soot,
    [
      [0.829, 2.369, 0.594],
      [0.829, 2.819, 0.594],
      [0.678, 2.986, 0.41],
      [0.469, 2.989, 0.387],
    ],
    0.098,
    0.141,
    fine ? 17 : 7,
  )
  const probe: V = [0.829, 1.911, 0.881]
  g.band(carbon, probe, -0.086, 0.089, 0.175, 0, 0.014, n, front)
  g.band(steel, probe, 0.049, 0.137, 0.153, 0.106, 0.014, n, front)
  g.band(p.glass, probe, 0.077, 0.129, 0.118, 0, 0.007, n, front)
  g.band(black, c, 2.384, 2.522, 0.151, 0, 0.011, n, up)
  if (!fine) return
  circle(p, probe, front, 0.137, 0.13, 7, 0.011)
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.042
    const h = Math.sqrt(0.129 ** 2 - x * x)
    g.beam(iron, add(probe, [x, -h, 0.138]), add(probe, [x, h, 0.138]), 0.009, 0.011)
  }
  fitting(p, [0.829, 2.633, 0.594], Y, 0.098)
  roll(
    p,
    metalDust,
    c,
    up,
    [
      [0.961, 0.146],
      [0.981, 0.157],
      [1.037, 0.173],
      [1.053, 0.164],
    ],
    26,
  )
  for (let i = 0; i < 4; i++) {
    const phi = (tau * (i + 0.125)) / 4
    const x = 0.213 * Math.sin(phi),
      z = 0.213 * Math.cos(phi)
    const latch = add(c, [x, 0.587, z])
    g.band(darkSteel, latch, -0.056, 0.047, 0.041, 0, 0.005, n, up)
    g.band(bronze, latch, 0.031, 0.08, 0.033, 0, 0.003, 6, up)
  }
  g.box(ink, add(c, [0, 1.314, 0.241]), [0.292, 0.139, 0.119], 0.009)
  tag(p, add(c, [0, 1.314, 0.303]), 0.256, 'A-8')
  formedTube(
    g,
    steel,
    [
      [0.691, 0.49, 0.759],
      [0.691, 0.49, 0.943],
      [0.971, 0.49, 0.943],
      [0.971, 0.49, 0.744],
    ],
    0.017,
    0.056,
    11,
  )
  g.band(rubber, [0.821, 0.49, 0.943], -0.082, 0.096, 0.026, 0, 0.005, 16)
  const tube: V = [1.063, 1.828, 0.764]
  conduit(p, [tube, [1.264, 1.805, 0.655], [1.186, 1.683, 0.417], [1.081, 1.534, 0.383]], 0.018, 0.087)
}

// Manual overspeed trip and differential gauge are accessible below the
// rotating basket, clear of the ladder and the drop of the catch pot.
function governor(p: Plant) {
  const { g, n, fine } = p
  const housing: V = [-1.026, 1.584, 0.631]
  g.loft(
    soot,
    [
      [0.987, 0.161, 0.168, 0.017, -0.054],
      [1.099, 0.228, 0.188, 0.032, -0.025],
      [1.737, 0.194, 0.195, 0.033, 0.014],
      [2.116, 0.158, 0.139, 0.024, 0.047, -0.019],
    ],
    [-1.026, 0, 0.631],
    vertical,
  )
  g.beam(castIron, [-1.077, 1.085, 0.642], [-1.181, 0.823, 0.363], 0.089, 0.104, 0.006)
  g.beam(iron, [-1.062, 1.393, 0.529], [-1.034, 1.524, 0.231], 0.123, 0.122, 0.017)
  const gauge = add(housing, [0.031, 0.206, 0.169])
  g.band(black, gauge, -0.116, 0.104, 0.189, 0, 0.02, n, front)
  if (fine) dial(p, add(gauge, [0, 0, 0.129]), 0.146, 0.544)
  else g.band(pale, gauge, 0.091, 0.136, 0.136, 0, 0.01, n, front)
  const post = add(housing, [-0.017, -0.277, 0.187])
  if (fine) hatch(p, post, 0.375, 0.324, ochre)
  else g.box(ochre, post, [0.386, 0.339, 0.039], 0.009)
  const view = add(post, [0, 0.067, 0.031])
  g.box(ink, view, [0.241, 0.097, 0.027], 0.009)
  g.box(p.glass, add(view, [0, 0, 0.017]), [0.213, 0.079, 0.021], 0.007)
  for (let j = 0; j < 11; j++)
    g.box(
      j < 7 ? live : j === 9 ? emergency : iron,
      add(view, [-0.089 + 0.017 * j, 0, 0.028]),
      [0.011, 0.046, 0.005],
    )
  const trip = add(post, [0, -0.056, 0.076])
  g.band(black, trip, -0.066, 0.028, 0.051, 0, 0.009, n, front)
  g.band(steel, trip, 0.013, 0.092, 0.032, 0, 0.005, 6, front)
  g.beam(ox, add(trip, [-0.129, -0.027, 0.065]), add(trip, [0.089, 0.021, 0.065]), 0.049, 0.035, 0.009)
  g.box(black, [-1.027, 1.53, 0.844], [0.519, 0.051, 0.244], 0.009)
  const tap: V = [-0.81, 2.248, 0.496]
  g.band(brass, tap, -0.064, 0.142, 0.057, 0, 0.009, n, front)
  g.beam(darkSteel, [-0.935, 1.816, 0.581], tap, 0.077, 0.085, 0.006)
  conduit(
    p,
    [tap, [-0.688, 2.291, 0.779], [-0.599, 2.309, 0.733], [-0.473, 2.353, 0.449]],
    0.024,
    0.044,
    bronze,
  )
  if (!fine) return
  // Label rail, locking pin, service-open cable and test lead.
  tag(p, [-1.011, 2.014, 0.795], 0.241, 'F-60')
  for (const s of sides) {
    const latch = add(post, [s * 0.13, -0.124, 0.025])
    socketHead(g, latch, Z, 0.011)
    weep(g, latch, [0.001, -0.018, 0], Z, 0.009, s + 64)
  }
  weld(g, [-1.216, 1.528, 0.966], [-1.059, 1.528, 0.966], Z, 0.005, 62)
  conduit(
    p,
    [
      [-1.082, 1.086, 0.722],
      [-1.106, 0.939, 0.807],
      [-0.718, 0.61, 0.943],
      [-0.601, 0.473, 0.706],
      [-0.498, 0.441, 0.469],
    ],
    0.019,
    0.127,
  )
  const hook: V = [-1.195, 1.077, 0.609]
  strand(
    g,
    wire,
    bezier(hook, [-1.527, 1.22, 0.606], [-1.372, 1.461, 0.416], [-1.144, 1.414, 0.39], 22),
    0.017,
    8,
  )
  fitting(p, [-1.076, 1.091, 0.72], Y, 0.019)
}

function returnAir(p: Plant) {
  const { g, n, fine } = p
  // Pressure pickup manifold on the back of the shaft and sampling case.
  formedTube(
    g,
    castIron,
    [
      [0.416, 2.494, -0.493],
      [0.416, 2.494, -0.808],
      [0.416, 1.072, -0.811],
      [0.208, 0.904, -0.803],
      [0.214, 0.904, -0.592],
    ],
    0.066,
    0.124,
    fine ? 15 : 7,
  )
  const c: V = [-0.29, 1.744, -0.749]
  g.box(soot, c, [0.536, 0.771, 0.336], 0.023)
  vent(p, add(c, [0, 0.11, -0.162]), 0.419, 0.417, 8, iron, aft)
  g.band(black, add(c, [0, -0.169, -0.123]), -0.052, 0.124, 0.107, 0, 0.008, n, aft)
  g.band(brass, add(c, [0, -0.169, -0.123]), 0.114, 0.156, 0.083, 0, 0.008, 6, aft)
  conduit(
    p,
    [
      [-0.02, 1.711, -0.68],
      [0.205, 1.711, -0.816],
      [0.409, 1.712, -0.806],
    ],
    0.031,
    0.094,
  )
  if (!fine) return
  fitting(p, [0.416, 2.175, -0.808], Y, 0.066)
  fitting(p, [0.416, 1.405, -0.809], Y, 0.066)
  conduit(
    p,
    [
      [-0.527, 1.939, -0.691],
      [-0.817, 1.939, -0.728],
      [-0.903, 2.602, -0.628],
      [-0.719, 3.417, -0.323],
    ],
    0.021,
    0.113,
  )
  conduit(
    p,
    [
      [-0.383, 1.466, -0.753],
      [-0.389, 0.763, -0.867],
      [-0.651, 0.74, -0.497],
      [-1.161, 1.247, -0.442],
    ],
    0.024,
    0.148,
  )
}
