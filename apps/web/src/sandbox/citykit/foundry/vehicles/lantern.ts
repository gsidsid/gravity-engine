import { formedTube, strand } from './street.ts'
import { add, type Shell, type V, X, Z } from '../../../vessel/geometry'
import { forge, front, shade, sides, skin, vertical } from '../form.ts'
import { scuff, weep } from '../wear.ts'
import {
  ash,
  bead,
  black,
  bronze,
  broadside,
  fasten,
  iron,
  lamp,
  lead,
  marker,
  panel,
  print,
  projector,
  soot,
  stern,
  stop,
  tread,
  type Fleet,
} from './coachwork.ts'
import { canopy, glasshouse, survey, type Chord } from './panorama.ts'
import { seat, slat, validator } from './saloon.ts'

function end(g: Shell, p: Fleet, t: number) {
  const f = t === 1 ? front : stern
  const sill: Chord = [0.687, 0.941, 0.674, 1.295, 2.76]
  const bottom = canopy(
    g,
    p,
    t,
    p.shell,
    lead,
    [
      [0.242, 0.779, 0.703, 1.058, 3.47],
      [0.27, 0.829, 0.688, 1.141, 3.32],
      [0.343, 0.89, 0.681, 1.225, 3.18],
      [0.465, 0.918, 0.675, 1.268, 2.89],
      [0.611, 0.933, 0.674, 1.293, 2.81],
      sill,
    ],
    0.106,
  )
  strand(g, p.flank, bottom[2], 0.045, p.nut)
  strand(g, iron, bottom[4], 0.018, p.nut)
  const glass: Chord[] = [
    sill,
    [0.793, 0.959, 0.679, 1.33, 2.621],
    [0.954, 0.978, 0.682, 1.361, 2.49],
    [1.157, 0.994, 0.681, 1.385, 2.408],
    [1.369, 0.998, 0.679, 1.393, 2.373],
    [1.545, 0.989, 0.68, 1.382, 2.391],
    [1.764, 0.967, 0.68, 1.349, 2.435],
    [1.91, 0.937, 0.68, 1.304, 2.543],
    [2.038, 0.888, 0.682, 1.22, 2.661],
    [2.119, 0.829, 0.685, 1.131, 2.758],
  ]
  glasshouse(g, p, t, glass, [0.548, 1], 0.032)
  const band = Array.from({ length: p.fine ? 37 : 15 }, (_, j) =>
    survey(t, glass[2], j / (p.fine ? 18 : 7) - 1, -0.016),
  )
  strand(g, lead, band, 0.031, p.nut)
  for (const s of sides) {
    const x = s * 0.674
    // Load continues behind the glazed bow. The outside muntin is a
    // replaceable guard, distinct from this internal tension member.
    g.beam(iron, [x, 0.264, t * 0.911], [s * 0.539, 2.258, t * 0.874], 0.064, 0.079, 0.014)
    g.beam(lead, [s * 0.631, 0.307, t * 0.905], [s * 0.469, 0.284, t * 0.704], 0.083, 0.071, 0.012)
    const ledge = survey(t, glass[1], s * 0.828, -0.012)
    g.band(iron, ledge, -0.068, 0.029, 0.064, 0, 0.007, p.round, broadside(s))
    fasten(g, p, add(ledge, [s * 0.029, 0, 0]), broadside(s), 0.024, lead)
    seat(g, p, s * 0.262, t * 0.911, 0.707, t, 0.491)
    panel(
      g,
      p.flank,
      [s * 0.262, 0.522, t * 0.878],
      vertical,
      0.451,
      0.418,
      0.419,
      0.056,
      p.detail,
      0.011,
    )
    g.beam(p.cast, [s * 0.277, 0.481, t * 0.877], [s * 0.277, 0.631, t * 0.912], 0.156, 0.184, 0.011)
  }
  // A single sweeping blade follows the compound bend. On the blind
  // end an external demister picks up at the two mullion clamps.
  if (t > 0) {
    const pick = survey(t, glass[2], -0.169, -0.028)
    const line = glass.slice(3, 9).map((c, k) => survey(t, c, -0.31 + 0.016 * k, -0.021))
    strand(g, black, line, 0.014, p.nut)
    strand(
      g,
      iron,
      line.map((q) => add(q, [-0.015, 0, 0])),
      0.008,
      p.nut,
    )
    g.band(lead, pick, -0.042, 0.038, 0.048, 0, 0.007, p.round, front)
    fasten(g, p, add(pick, [0, 0, 0.038]), front, 0.017, iron)
    g.beam(iron, add(pick, [0, 0, 0.036]), line[2], 0.027, 0.021, 0.005)
    g.beam(lead, add(line[2], [0, -0.074, 0]), add(line[2], [0, 0.069, 0.008]), 0.037, 0.033, 0.008)
  } else {
    for (const i of [3, 5, 7]) {
      const turn = Array.from({ length: 23 }, (_, j) =>
        survey(t, glass[i], (j / 11 - 1) * 0.546, -0.004),
      )
      strand(g, bronze, turn, 0.005, p.nut)
    }
  }
  panel(g, lead, [-0.089, 2.064, t * 1.256], f, 0.712, 0.201, 0.179, 0.036, p.detail, 0.008)
  panel(g, soot, [-0.089, 2.064, t * 1.264], f, 0.647, 0.152, 0.027, 0.024, p.detail)
  print(g, p.signal, [-0.176, 2.064, t * 1.264], f, 'C2', 0.104)
  marker(g, p, [0.081, 2.073, t * 1.278], f, 0.174, 0.042, t > 0 ? lamp : stop, 8)
  for (const s of sides) {
    // The scratched angular guards abut the lower rub rail.
    const x = s * 0.629
    g.beam(p.cast, [x, 0.366, t * 1.119], [s * 0.711, 0.781, t * 1.161], 0.079, 0.084, 0.009)
    panel(g, lead, [x, 0.532, t * 1.225], f, 0.167, 0.357, 0.163, 0.032, p.detail, 0.009)
    panel(g, iron, [x, 0.523, t * 1.238], f, 0.117, 0.268, 0.039, 0.027, p.detail)
    for (const y of [0.438, 0.6]) fasten(g, p, [x, y, t * 1.238], f, 0.014, lead)
    if (p.fine) {
      weep(g, [x, 0.585, t * 1.238], [s * 0.007, -0.104, 0], f[0], 0.022, 39 + t + s)
      scuff(
        g,
        [x - 0.042, 0.479, t * 1.238],
        [x + 0.044, 0.487, t * 1.238],
        f[0],
        0.016,
        7 + t + s,
        lead,
      )
    }
  }
  // One heavy fixed buffer, off-axis route beacon and a breakaway hatch.
  panel(g, lead, [0, 0.48, t * 1.306], f, 1.068, 0.289, 0.188, 0.082, p.detail, 0.026)
  panel(g, p.flank, [0, 0.491, t * 1.337], f, 0.989, 0.226, 0.073, 0.047, p.detail, 0.011)
  const cap: V = [-0.277, 0.492, t * 1.358]
  g.band(iron, cap, -0.06, 0.018, 0.109, 0, 0.008, p.round, f)
  if (t > 0) projector(g, p, cap, f, 0.092)
  else g.band(stop, cap, 0.014, 0.027, 0.079, 0.044, 0.005, p.round, f)
  print(g, ash, [0.003, 0.496, t * 1.337], f, 'C23', 0.089)
  marker(g, p, [0.297, 0.506, t * 1.345], f, 0.222, 0.054, t > 0 ? p.signal : stop, 6)
  if (p.fine) {
    scuff(g, [-0.141, 0.397, t * 1.337], [0.267, 0.404, t * 1.337], f[0], 0.017, 91 + t, iron)
    scuff(g, [0.197, 0.577, t * 1.337], [0.396, 0.575, t * 1.337], f[0], 0.007, 67 + t, p.cast)
  }
  for (const s of sides) {
    const portal: V = [s * 0.456, 0.482, t * 1.343]
    fasten(g, p, portal, f, 0.016)
    g.band(lead, portal, -0.036, 0.002, 0.033, 0, 0.004, p.nut, f)
  }
}

// During transfer the four glass leaves are folded against their stops.
// The pivots are borne by the side posts, clear of the moving step.
function foldedDoor(g: Shell, p: Fleet, t: number) {
  const f = t > 0 ? stern : front
  const side = broadside(1)
  const z = 0.702 * t
  for (const d of sides) {
    const v: V = [0.824, 1.216, z + d * 0.056]
    g.beam(lead, [0.982, 0.341, v[2]], [0.982, 2.122, v[2]], 0.057, 0.041, 0.009)
    panel(g, p.flank, v, f, 0.415, 1.826, 0.051, 0.054, p.detail, 0.006)
    panel(g, p.glass, add(v, [0, 0.274, -t * 0.012]), f, 0.325, 1.048, 0.046, 0.068, p.detail)
    bead(g, black, add(v, [0, 0.275, -t * 0.021]), f, 0.346, 1.082, 0.041, 0.082, 0.014, p.detail)
    panel(g, p.shell, add(v, [0, -0.571, -t * 0.016]), f, 0.318, 0.471, 0.051, 0.049, p.detail)
    for (const h of [1.084, 1.61])
      panel(g, p.cast, [0.832, h, v[2] - t * 0.018], f, 0.32, 0.017, 0.028, 0.006, p.detail)
  }
  g.band(black, [1.018, 0, z], 0.315, 2.134, 0.046, 0, 0.008, p.round, vertical)
  for (const y of [0.411, 1.069, 1.913]) {
    g.band(p.cast, [1.018, y, z], -0.086, 0.086, 0.059, 0, 0.008, p.round, vertical)
    g.band(lead, [1.018, y, z], -0.042, 0.042, 0.069, 0, 0.006, p.nut, vertical)
    fasten(g, p, [1.086, y, z], side, 0.014)
  }
  panel(g, p.flank, [1.033, 1.314, 0.81 * t], side, 0.175, 1.403, 0.142, 0.049, p.detail)
  panel(g, iron, [1.046, 1.356, 0.807 * t], side, 0.106, 1.246, 0.039, 0.029, p.detail)
  panel(g, p.blade, [1.053, 1.421, 0.807 * t], side, 0.041, 0.532, 0.017, 0.011, p.detail)
  for (const y of [0.842, 1.798]) {
    fasten(g, p, [1.046, y, t * 0.807], side, 0.011)
    if (p.fine) weep(g, [1.046, y - 0.009, t * 0.807], [0, -0.069, -t * 0.008], X, 0.013, 17 + t)
  }
  formedTube(
    g,
    p.trim,
    [
      [0.865, 0.743, t * 0.702],
      [0.841, 0.754, t * 0.515],
      [0.84, 1.643, t * 0.515],
      [0.871, 1.656, t * 0.698],
    ],
    0.023,
    0.074,
    p.nut,
  )
  for (const y of [0.821, 1.504])
    g.band(lead, [0.84, y, t * 0.515], -0.033, 0.043, 0.032, 0, 0.004, p.nut, vertical)
  const roll: V = [0.983, 2.129, t * 0.718]
  g.band(iron, roll, -0.092, 0.059, 0.069, 0, 0.009, p.round, side)
  fasten(g, p, add(roll, [0.059, 0, 0]), side, 0.023, lead)
}

function windowBay(g: Shell, p: Fleet) {
  // The long side glazing is barrel-formed across the load-bearing hoops.
  const f = broadside(-1)
  const cuts = [
    [0.641, -0.94],
    [0.723, -0.957],
    [0.968, -0.979],
    [1.159, -0.993],
    [1.364, -0.996],
    [1.62, -0.979],
    [1.802, -0.958],
    [1.951, -0.92],
    [2.054, -0.882],
    [2.121, -0.841],
  ]
  const points = (d: number) =>
    cuts.map(([y, x]) =>
      Array.from({ length: 21 }, (_, k): V => [
        x + d - 0.051 * (1 - (k / 10 - 1) ** 2),
        y,
        0.068 * (k - 10),
      ]),
    )
  const front = points(0)
  skin(g, front, (i, j) => shade(p.glass, 0.801 + 0.037 * i + 0.011 * Math.cos(j)))
  skin(g, points(0.029), p.glass, false, true)
  for (const q of [0, 2, 9]) strand(g, q === 0 ? lead : black, front[q], 0.028, p.nut)
  for (const j of [0, 10, 20])
    strand(
      g,
      iron,
      front.map((row) => row[j]),
      0.026,
      p.nut,
    )
  panel(g, p.flank, [-0.953, 0.49, 0], f, 1.415, 0.462, 0.177, 0.08, p.detail)
  panel(g, lead, [-0.977, 0.496, 0], f, 1.288, 0.337, 0.061, 0.058, p.detail)
  for (let j = 0; j < 12; j++) slat(g, p, [-0.997, 0.498, (j - 5.5) * 0.099], f, 0.091, 0.264, j)
  // Sacrificial rub rail and side emergency handle.
  for (const s of sides) {
    g.beam(iron, [-0.884, 0.287, s * 0.534], [-1.105, 0.593, s * 0.538], 0.063, 0.065, 0.008)
    g.beam(lead, [-0.954, 0.61, s * 0.53], [-1.098, 0.638, s * 0.534], 0.073, 0.042, 0.009)
  }
  panel(g, p.cast, [-1.14, 0.594, 0], f, 1.363, 0.127, 0.098, 0.045, p.detail, 0.008)
  panel(g, black, [-1.158, 0.594, 0], f, 1.281, 0.076, 0.039, 0.034, p.detail)
  if (p.fine) {
    scuff(g, [-1.158, 0.596, -0.449], [-1.158, 0.609, 0.084], f[0], 0.026, 51, p.cast)
    scuff(g, [-1.158, 0.611, 0.111], [-1.158, 0.6, 0.486], f[0], 0.009, 57, p.cast)
  }
  panel(g, lead, [-0.846, 0.518, 0], broadside(1), 1.28, 0.364, 0.099, 0.063, p.detail)
  formedTube(
    g,
    p.cast,
    [
      [-0.888, 0.683, -0.532],
      [-0.666, 0.746, -0.461],
      [-0.666, 0.746, 0.461],
      [-0.888, 0.683, 0.532],
    ],
    0.022,
    0.071,
    p.nut,
  )
}

export function lantern(g: Shell, p: Fleet) {
  const n = p.fine ? 52 : 24
  forge(
    g,
    lead,
    [0, 0, 0],
    vertical,
    [
      [0.132, 0.534, 0.844, 0, 0, 4.1],
      [0.163, 0.722, 0.938, 0, 0, 3.7],
      [0.226, 0.879, 1.078, 0, 0, 3.32],
      [0.281, 0.917, 1.114, 0, 0, 3.12],
      [0.31, 0.904, 1.098, 0, 0, 3.14],
    ],
    n,
  )
  panel(g, p.tread, [0.029, 0.311, 0], vertical, 1.876, 1.45, 0.033, 0.199, p.detail)
  for (let j = 0; j < 9; j++)
    panel(
      g,
      j % 3 === 0 ? lead : tread,
      [0.04, 0.316, (j - 4) * 0.118],
      vertical,
      1.798,
      0.039,
      0.013,
      0.009,
      2,
    )
  for (const t of sides) {
    end(g, p, t)
    foldedDoor(g, p, t)
  }
  windowBay(g, p)
  validator(g, p, [1.121, 1.24, 0.706], broadside(1))
  panel(g, lead, [1.052, 2.188, 0], broadside(1), 1.861, 0.161, 0.33, 0.054, p.detail, 0.012)
  panel(g, p.cast, [1.063, 2.229, 0], broadside(1), 1.683, 0.037, 0.066, 0.014, p.detail)
  panel(g, p.signal, [1.064, 2.159, -0.062], broadside(1), 1.062, 0.021, 0.057, 0.009, p.detail)
  forge(
    g,
    p.flank,
    [0, 0, 0],
    vertical,
    [
      [2.082, 0.803, 1.126, 0, 0, 3.16],
      [2.129, 0.944, 1.218, 0, 0, 3.07],
      [2.221, 0.943, 1.204, 0, 0, 3.04],
      [2.302, 0.841, 1.083, 0, 0, 3.07],
    ],
    n,
  )
  forge(
    g,
    p.shell,
    [0, 0, 0],
    vertical,
    [
      [2.213, 0.896, 1.179, 0, 0, 3.18],
      [2.259, 0.934, 1.192, 0, 0, 3.16],
      [2.322, 0.865, 1.128, 0, 0, 3.122],
      [2.391, 0.688, 1.014, 0, 0, 3.151],
      [2.421, 0.484, 0.856, 0, 0, 3.296],
    ],
    n,
  )
  panel(g, lead, [0, 2.463, 0], vertical, 0.673, 1.949, 0.115, 0.147, p.detail, 0.024)
  for (const t of sides) {
    g.band(p.cast, [0, 2.447, t * 0.682], -0.371, 0.372, 0.096, 0, 0.011, p.round)
    for (const s of sides) {
      const f = broadside(s)
      g.band(iron, [s * 0.33, 2.448, t * 0.682], -0.063, 0.076, 0.081, 0, 0.007, p.round, f)
      fasten(g, p, [s * 0.406, 2.448, t * 0.682], f, 0.042)
    }
    g.beam(iron, [t * 0.596, 2.374, -0.647], [t * 0.595, 2.374, 0.646], 0.071, 0.078, 0.011)
    panel(g, lamp, [t * 0.331, 2.061, 0], [[0, -1, 0], X, Z], 0.054, 1.247, 0.046, 0.021, p.detail)
  }
  panel(g, iron, [0, 2.48, 0], vertical, 0.546, 0.717, 0.068, 0.059, p.detail)
  for (let j = 0; j < 9; j++)
    panel(
      g,
      j === 1 ? p.blade : lead,
      [0, 2.509, (j - 4) * 0.071],
      vertical,
      0.433,
      0.033,
      0.063,
      0.013,
      p.detail,
    )
}
