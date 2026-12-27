import { pour } from './casting.ts'
import { stain } from './stain.ts'
import { metal } from '../../../port/metalwork'
import { Y, mul, pi, type V } from '../../../vessel/geometry'
import { ash, cedar, pewter, pitch, rubber, salt, sides, type Site } from './commons.ts'
import { brass, ivory, label, tint, zinc } from './fabric.ts'
import { bay, blue, clay, firstRib, gild, iron, pitchAngle, shell, vellum, type Bay } from './orbit.ts'

const board = metal.grit(0x4c4134)
const moss = metal.enamel(0x4e6058)
const shellac = metal.enamel(0x6a3730)
const stocks = [board, moss, blue, clay, shellac, pewter, cedar, moss]

// A cast stringcourse ties the bases of the stanchions together. The two
// open desert alleys interrupt the stringcourse along with the stacks.
function stanchion(s: Site, a: number, i: number) {
  const { g, m, ice, dry, slab, fine } = s
  const { p, axes, into, right } = bay(a)
  const vertical: [V, V, V] = [Y, into, mul(right, -1)]
  const heel = ice ? 0.292 : dry && [2, 3, 8, 9].includes(i) ? 0.139 : dry ? 0.284 : 0.184
  g.loft(
    slab,
    [
      [0.014, 0.451, heel, 0.071, 4.326],
      [0.129, 0.438, heel - 0.026, 0.068, 4.326],
      [0.282, 0.342, 0.132, 0.061, 4.311],
    ],
    [0, 0, 0],
    vertical,
  )
  g.loft(
    dry ? clay : ice ? salt : cedar,
    [
      [0.236, 0.236, 0.123, 0.042, 4.318],
      [1.182, 0.161, 0.083, 0.023, 4.317],
      [2.38, 0.164, 0.084, 0.025, 4.317],
      [3.108, 0.326, 0.117, 0.041, 4.248],
    ],
    [0, 0, 0],
    vertical,
  )
  g.box(m.frame, p(0, 3.024, 4.286), [0.263, 0.203, 0.882], fine ? 0.051 : 0, axes)
  g.box(iron, p(0, 0.31, 4.314), [0.278, 0.173, 0.537], fine ? 0.022 : 0, axes)
  // Finial plates close the exposed ends and brace the upper rail.
  if (i === 0 || i === 11 || (dry && [2, 3, 8, 9].includes(i))) {
    g.box(m.frame, p(0, 1.701, 4.152), [0.233, 2.547, 0.437], fine ? 0.033 : 0, axes)
    g.box(m.trim, p(0, 1.722, 3.926), [0.168, 2.301, 0.053], fine ? 0.012 : 0, axes)
    const k = i <= 2 ? 1 : -1
    if (i === 0 || i === 11) {
      // Concrete blades bear the projecting edge of the roof on the open
      // plaza side. Offset kick plates protect the base from delivery carts.
      const exterior: [V, V, V] = [mul(into, k), Y, mul(right, k)]
      pour(s, p(k * 0.336, 1.572, 4.259), 0.886, 2.811, 0.243, i + 37, exterior)
      g.box(iron, p(k * 0.359, 0.482, 4.252), [0.071, 0.222, 0.832], fine ? 0.017 : 0, axes)
      g.box(m.inlay, p(k * 0.363, 2.357, 4.263), [0.086, 0.402, 0.618], fine ? 0.019 : 0, axes)
      label(s, i === 0 ? 'A1' : 'B2', p(k * 0.406, 2.389, 4.263), 0.137, m.signal, exterior[0])
      g.box(m.trim, p(k * 0.404, 2.261, 4.26), [0.038, 0.031, 0.332], 0, axes)
      if (fine) stain(s, p(k * 0.336, 2.156, 4.223), [0, -0.437, 0], exterior[2], 0.114, i + 79, 'rust')
    }
    g.box(m.panel, p(k * 0.114, 1.576, 4.18), [0.026, 1.805, 0.315], 0, axes)
    g.box(m.glow, p(k * 0.129, 2.31, 4.176), [0.027, 0.042, 0.278], 0, axes)
    if (fine)
      for (let j = 0; j < 5; j++)
        g.box(
          m.trim,
          p(k * 0.126, 1.043 + j * 0.107, 4.202),
          [0.018, 0.023, 0.139 + 0.02 * (j % 3)],
          0,
          axes,
        )
  }
  if (!fine) return
  for (const y of [0.392, 2.29, 2.806]) {
    g.box(m.trim, p(0, y, 4.304), [0.257, 0.065, y > 2.5 ? 0.543 : 0.441], 0.013, axes)
    g.pipe(zinc, p(0, y, 4.16), p(0, y, 4.011), 0.028, 7)
  }
  for (const d of sides) {
    g.pipe(iron, p(d * 0.079, 0.366, 4.09), p(d * 0.079, 0.424, 4.09), 0.023, 6)
    g.pipe(pewter, p(d * 0.085, 0.686, 4.414), p(d * 0.085, 2.436, 4.445), 0.023, 6)
  }
  g.pipe(ice ? m.inlay : iron, p(0, 0.224, 4.576), p(0, 3.055, 4.558), ice ? 0.084 : 0.057, 9)
  for (let j = 0; j < 4; j++) {
    const y = 0.528 + j * 0.699
    g.box(pewter, p(0, y, 4.519), [0.155, 0.056, 0.259], 0, axes)
  }
}

function wall(s: Site, at: Bay, index: number) {
  const { m, g, ice, dry, fine } = s
  const { p, a, axes } = at
  const u = a - pitchAngle * 0.5,
    v = a + pitchAngle * 0.5,
    n = fine ? 6 : 2
  shell(s, ash, 3.943, 4.652, 0.016, 0.189, n, u, v, fine ? 0.042 : 0)
  shell(s, m.frame, 4.196, 4.439, 0.154, 2.397, n, u + 0.002, v - 0.002)
  shell(s, m.glass, 4.302, 4.367, 2.359, 2.989, n, u + 0.007, v - 0.007)
  shell(s, ice ? m.inlay : m.trim, 3.959, 4.621, 2.223, 2.351, n, u, v, fine ? 0.021 : 0)
  shell(s, m.frame, 4.026, 4.641, 2.939, 3.087, n, u, v)
  const paint = ice ? m.panel : dry ? tint(m.panel, (index % 3) * 5) : index % 2 ? moss : m.panel
  // Rear inspection doors sit on the chords so seals and grill slats are
  // flat replaceable parts, while the cavity itself is rolled to a radius.
  g.box(paint, p(0, 1.193, 4.443), [1.548, 2.023, 0.162], fine ? 0.042 : 0, axes)
  g.box(m.trim, p(0, 0.521, 4.521), [1.43, 0.061, 0.029], 0, axes)
  for (const t of sides) {
    const h = ice ? 0.722 : dry ? 1.839 : 1.244
    g.box(m.frame, p(t * 0.737, 1.413, 4.52), [0.075, h, 0.073], 0, axes)
    if (fine) g.box(pewter, p(t * 0.635, 1.061, 4.532), [0.031, 0.899, 0.024], 0, axes)
  }
  // Black-sky glare filters are hinged outside the reveal. Ice gets an
  // insulated, divided transom instead of the brise-soleil.
  if (dry) {
    for (let i = 0; i < 3; i++)
      g.beam(clay, p(-0.77, 2.457 + i * 0.205, 4.431), p(0.77, 2.457 + i * 0.205, 4.431), 0.058, 0.383)
  } else if (ice) {
    g.box(salt, p(0, 2.667, 4.329), [0.088, 0.667, 0.152], 0, axes)
  } else {
    g.box(gild, p(0, 2.628, 4.304), [1.568, 0.023, 0.133], 0, axes)
  }
  if (!fine) return
  g.box(pitch, p(0, 1.706, 4.521), [1.114, 0.492, 0.045], 0.019, axes)
  // Air intakes and field labels are visible from service walks behind
  // the archive. The stepped weather lip runs along the whole row.
  const vents = index % 3 !== 2
  if (vents) {
    for (let i = 0; i < 8; i++)
      g.box(ice ? pewter : iron, p(0, 1.501 + 0.057 * i, 4.554), [1.034, 0.024, 0.077], 0, axes)
  } else {
    g.box(m.panel, p(0.239, 1.704, 4.548), [0.513, 0.407, 0.036], 0.015, axes)
    label(s, 'AIR', p(-0.247, 1.717, 4.5435), 0.123, ivory, mul(at.right, -1))
    for (let j = 0; j < 4; j++)
      g.box(zinc, p(0.248, 1.583 + 0.044 * j, 4.57), [0.369, 0.016, 0.011], 0, axes)
  }
  g.box(m.trim, p(0, 1.986, 4.581), [1.249, 0.041, 0.157], 0.013, axes)
  for (const t of sides) {
    for (const b of sides) {
      g.pipe(
        zinc,
        p(t * 0.686, 1.181 + b * 0.852, 4.511),
        p(t * 0.686, 1.181 + b * 0.852, 4.546),
        0.021,
        7,
      )
    }
    g.box(rubber, p(t * 0.267, 1.003, 4.528), [0.503, 0.582, 0.022], 0, axes)
    g.box(tint(paint, 7 * t), p(t * 0.267, 1.013, 4.542), [0.47, 0.544, 0.024], 0, axes)
    g.box(iron, p(t * 0.124, 1.057, 4.571), [0.052, 0.18, 0.059], 0.009, axes)
    g.box(m.trim, p(t * 0.124, 1.057, 4.601), [0.04, 0.127, 0.029], 0, axes)
    g.box(m.trim, p(t * 0.473, 2.655, 4.353), [0.044, 0.596, 0.128], 0, axes)
  }
  for (const t of sides) {
    stain(s, p(t * 0.682, 1.983, 4.524), [0, -0.37, 0], at.into, 0.073, 18 + index + t, 'rust')
    stain(s, p(t * 0.243, 0.667, 4.524), [0, -0.161, 0], at.into, 0.139, 49 + index + t, 'runoff')
    stain(s, p(t * 0.267, 1.26, 4.554), [0, -0.166, 0], at.into, 0.207, index + 17 + t, 'rust')
  }
  g.box(m.glow, p(0, 2.28, 3.957), [1.218, 0.047, 0.043], 0, axes)
  g.box(iron, p(0, 2.361, 3.972), [1.436, 0.029, 0.168], 0, axes)
}

// Pressure-tight folio cases. The two spine bands encode recorder and
// campaign. Gaps and forward-pulled copies record the day's circulation.
function shelf(s: Site, at: Bay, k: number) {
  const { g, m, ice, dry, fine } = s
  const { p, axes, right } = at
  const plank = dry ? vellum : ice ? m.inlay : cedar
  g.box(pitch, p(0, 1.192, 4.122), [1.37, 2.103, 0.14], 0, axes)
  for (const d of sides) {
    g.box(plank, p(d * 0.674, 1.176, 3.952), [0.065, 2.122, 0.416], 0, axes)
    if (fine) g.box(zinc, p(d * 0.676, 1.248, 3.741), [0.048, 1.827, 0.018], 0, axes)
  }
  g.box(iron, p(0, 0.451, 3.911), [1.315, 0.589, 0.329], 0, axes)
  for (const d of sides) {
    g.box(m.panel, p(d * 0.314, 0.455, 3.74), [0.592, 0.476, 0.047], fine ? 0.012 : 0, axes)
    g.box(brass, p(d * 0.314, 0.549, 3.704), [0.267, 0.063, 0.066], 0, axes)
    if (fine)
      for (let i = 0; i < 3; i++)
        g.box(m.frame, p(d * 0.315, 0.306 + i * 0.036, 3.707), [0.315, 0.019, 0.027], 0, axes)
  }
  if (fine)
    for (const d of sides) {
      stain(s, p(d * 0.314, 0.495, 3.7165), [0, -0.113, 0], at.out, 0.167, k * 31 + d, 'runoff')
      stain(s, p(d * 0.314, 0.303, 3.7165), mul(right, 0.172), at.out, 0.031, k * 2 + d, 'chips')
    }
  for (let j = 0; j < 4; j++) {
    const h = 0.718 + j * 0.373
    g.box(plank, p(0, h, 3.937), [1.327, 0.047, 0.463], 0, axes)
    if (fine) {
      g.box(zinc, p(0, h - 0.009, 3.699), [1.306, 0.023, 0.029], 0, axes)
      g.box(m.accent, p(0.552, h, 3.684), [0.066, 0.032, 0.012], 0, axes)
    }
    if (!fine) {
      for (let i = 0; i < 3; i++)
        g.box(
          stocks[(i + j * 2 + k) % stocks.length],
          p((i - 1) * 0.403, h + 0.164, 3.912),
          [0.392, 0.289, 0.293],
          0,
          axes,
        )
      continue
    }
    const num = 7 + ((k + 3 * j) % 5),
      span = 1.199 / num
    for (let i = 0; i < num; i++) {
      const id = 17 * i + j * 31 + k * 53
      if (id % 19 === 7 || (j === 2 && i >= num - 2)) continue
      const height = 0.247 + 0.027 * (id % 4)
      const r = 3.745 - (id % 11 === 1 ? 0.096 : 0.005 * (id % 5))
      const x = span * (i - (num - 1) * 0.5)
      const mat = tint(stocks[id % stocks.length], 4 * Math.sin(id * 72.5))
      g.box(mat, p(x, h + 0.021 + height * 0.5, r + 0.138), [span - 0.011, height, 0.278], 0, axes)
      g.box(id % 3 ? ivory : gild, p(x, h + 0.067, r - 0.003), [span - 0.029, 0.043, 0.011], 0, axes)
      g.box(
        id % 3 ? zinc : m.inlay,
        p(x, h + height - 0.016, r - 0.002),
        [span - 0.013, 0.014, 0.008],
        0,
        axes,
      )
      g.box(
        id % 3 === 0 ? brass : iron,
        p(x, h + 0.153, r - 0.004),
        [span * 0.41, 0.061, 0.014],
        0,
        axes,
      )
      if (id % 5 === 0) g.box(gild, p(x, h + 0.143, r - 0.011), [span * 0.23, 0.013, 0.008], 0, axes)
    }
  }
  g.box(m.frame, p(0, 2.143, 3.931), [1.381, 0.155, 0.487], 0, axes)
  if (fine) {
    label(
      s,
      ['A1', 'B1', 'C1', 'A2', 'B2', 'C2', 'A3', 'B3', 'C3', 'R1', 'R2'][k],
      p(0, 2.145, 3.6875),
      0.092,
      m.signal,
      right,
    )
    for (const d of sides) g.box(brass, p(d * 0.431, 2.132, 3.688), [0.371, 0.013, 0.012], 0, axes)
  }
}

// The climate liners double as structural end diaphragms. They stop the
// last leaf curling away from the shell when a return slot is operated.
function returns(s: Site, at: Bay, k: number) {
  const { g, m, fine } = s
  const { p, axes, right } = at
  g.box(m.inlay, p(0, 1.162, 4.079), [1.348, 2.181, 0.317], fine ? 0.054 : 0, axes)
  g.box(m.frame, p(0, 1.516, 3.921), [1.126, 1.172, 0.11], fine ? 0.044 : 0, axes)
  g.box(m.glass, p(0, 1.54, 3.858), [0.953, 0.762, 0.041], fine ? 0.018 : 0, axes)
  label(s, k < 5 ? 'AIR' : 'RIFT', p(0, 1.661, 3.8375), 0.198, m.signal, right)
  g.box(iron, p(0, 0.993, 3.817), [1.248, 0.398, 0.253], fine ? 0.031 : 0, axes)
  g.box(rubber, p(0, 1.038, 3.692), [0.901, 0.138, 0.042], 0, axes)
  g.box(m.trim, p(0, 0.949, 3.63), [1.009, 0.054, 0.221], 0, axes)
  g.box(m.glow, p(0, 1.169, 3.698), [0.823, 0.023, 0.026], 0, axes)
  g.box(m.panel, p(0, 0.493, 3.905), [1.239, 0.566, 0.161], fine ? 0.041 : 0, axes)
  if (!fine) return
  for (const t of sides) {
    g.box(zinc, p(t * 0.579, 1.689, 3.934), [0.029, 0.753, 0.136], 0, axes)
    g.box(iron, p(t * 0.397, 0.481, 3.791), [0.081, 0.136, 0.083], 0.014, axes)
    g.pipe(brass, p(t * 0.397, 0.481, 3.769), p(t * 0.397, 0.481, 3.735), 0.032, 7)
  }
  for (let i = 0; i < 10; i++) {
    g.box(i === k ? m.glow : zinc, p((i - 4.5) * 0.07, 1.38, 3.838), [0.048, 0.036, 0.012], 0, axes)
  }
  for (let j = 0; j < 7; j++) {
    g.box(pitch, p(0, 0.327 + j * 0.044, 3.822), [0.48, 0.023, 0.019], 0, axes)
  }
  if (k === 0) {
    g.box(shellac, p(0, 0.995, 3.613), [0.404, 0.057, 0.221], 0.012, axes)
    g.box(ivory, p(0, 0.998, 3.51), [0.377, 0.032, 0.021], 0, axes)
    g.box(brass, p(0.086, 0.996, 3.501), [0.067, 0.058, 0.028], 0, axes)
  }
}

export function library(
  s: Site,
  desk: (s: Site, at: Bay, side: number) => void,
  record: (s: Site) => void,
) {
  for (let i = 0; i < 12; i++) stanchion(s, firstRib + pitchAngle * i, i)
  for (let i = 0; i < 11; i++) {
    if (s.dry && (i === 2 || i === 8)) continue
    const at = bay(pi + (i - 5) * pitchAngle)
    wall(s, at, i)
    if (i === 0 || i === 10) returns(s, at, i)
    else if (i === 1 || i === 9) desk(s, at, i === 9 ? -1 : 1)
    else if (i === 5) record(s)
    else shelf(s, at, i)
  }
}
