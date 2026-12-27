import { formedTube, strand } from './street.ts'
import { scuff, weep, weld } from '../wear.ts'
import { add, mul, type V, type Axes, type Shell, X, Y, Z } from '../../../vessel/geometry'
import { forge, front, sides, tau, vertical } from '../form.ts'
import {
  ash,
  bead,
  black,
  bronze,
  broadside,
  chrome,
  fasten,
  iron,
  lamp,
  lead,
  marker,
  panel,
  print,
  projector,
  signal,
  soot,
  stern,
  stop,
  tread,
  type Fleet,
} from './coachwork.ts'
import { canopy, glasshouse, survey, type Chord } from './panorama.ts'
import { fender, roadwheel } from './running.ts'
import { boarding, folding, pole, seat, slat, validator } from './saloon.ts'

function wheelhouses(g: Shell, p: Fleet, t: number) {
  const z = 1.326 * t
  for (const s of sides) {
    const x = 0.755 * s
    roadwheel(g, p, x, z, 0.274, 0.186)
    fender(g, p, x, z, 0.274, 0.128, 1.243, 1.243)
    g.beam(lead, [s * 0.626, 0.231, z], [s * 0.662, 0.603, z], 0.083, 0.077, 0.011)
    g.beam(iron, [s * 0.643, 0.583, z], [s * 0.779, 0.638, z], 0.072, 0.073, 0.01)
    g.beam(lead, [s * 0.639, 0.327, t * 1.62], [s * 0.771, 0.334, t * 1.692], 0.084, 0.127, 0.017)
    g.beam(iron, [s * 0.623, 0.376, t * 1.652], [s * 0.664, 0.659, t * 1.609], 0.038, 0.046, 0.008)
  }
  g.band(iron, [0, 0.274, z], -0.774, 0.774, 0.069, 0, 0.009, p.round)
  forge(
    g,
    p.flank,
    [0, 0, z],
    front,
    [
      [-0.428, 0.544, 0.126, 0, 0.376],
      [-0.346, 0.628, 0.19, 0, 0.35],
      [-0.293, 0.641, 0.194, 0, 0.348],
      [0.27, 0.642, 0.19, 0, 0.348],
      [0.359, 0.609, 0.173, 0, 0.377],
      [0.42, 0.511, 0.123, 0, 0.411],
    ],
    p.round,
  )
  panel(g, soot, [0, 0.665, z], vertical, 1.531, 0.823, 0.193, 0.176, p.detail, 0.028)
  panel(g, p.crown, [0, 0.677, z], vertical, 1.505, 0.762, 0.031, 0.148, p.detail, 0.007)
  // Upper cushion and the seat itself are visible through the aisle.
  for (const x of [-0.445, 0.054]) seat(g, p, x, t * 1.295, 0.761, t, 0.469)
  const inward: Axes = [mul(Z, -t), mul(X, -t), Y]
  panel(g, p.flank, [0, 0.437, t * 0.878], inward, 1.542, 0.43, 0.161, 0.084, p.detail, 0.011)
  panel(g, lead, [0.112, 0.473, t * 0.857], inward, 1.136, 0.202, 0.048, 0.047, p.detail)
  for (let j = 0; j < 5; j++) {
    panel(
      g,
      j === 3 ? p.trim : iron,
      [0.109, 0.41 + 0.032 * j, t * 0.844],
      inward,
      1.033,
      0.016,
      0.026,
      0.007,
      2,
    )
  }
}

function coachend(g: Shell, p: Fleet, t: number) {
  const f = t === 1 ? front : stern,
    face = t === 1 ? 1.82 : 1.795
  const low: Chord = [0.624, 0.801, 0.81, face - 0.091, 3.65]
  const belt: Chord = [0.993, 0.837, 0.809, face - 0.024, 3.78]
  const lintel: Chord = [2.166, 0.741, 0.836, t > 0 ? 1.449 : 1.558, 3.383]
  const skirt: Chord[] = [
    low,
    [0.661, 0.85, 0.812, face - 0.018, 3.687],
    [0.742, 0.861, 0.81, face + 0.009, 3.687],
    [0.834, 0.856, 0.81, face + 0.012, 3.753],
    [0.928, 0.845, 0.809, face - 0.002, 3.766],
    belt,
  ]
  const panels = canopy(g, p, t, p.shell, lead, skirt, 0.087)
  strand(g, lead, panels[0], 0.028, p.nut)
  const glass: Chord[] = [
    belt,
    [1.071, 0.837, 0.808, face - 0.017, 3.77],
    [1.289, 0.829, 0.81, face - 0.027, 3.731],
    [1.529, 0.822, 0.815, face - (t > 0 ? 0.065 : 0.046), 3.675],
    [1.764, 0.809, 0.827, face - (t > 0 ? 0.136 : 0.081), 3.551],
    [1.943, 0.79, 0.834, face - (t > 0 ? 0.212 : 0.134), 3.479],
    [2.086, 0.772, 0.835, face - (t > 0 ? 0.293 : 0.193), 3.437],
    lintel,
  ]
  glasshouse(g, p, t, glass, [0.581, 1])
  const inset = panels[4].map((q) => add(q, [Math.sign(q[0]) * 0.003, 0, 0.004 * t]))
  strand(g, p.trim, inset, 0.021, p.nut)
  // A low bumper wraps the power cassette. Its ends stop before the
  // wheels and carry a cast towing eye with a capped service recess.
  const bumper = canopy(
    g,
    p,
    t,
    p.flank,
    lead,
    [
      [0.327, 0.583, 1.577, face - 0.057, 3.3],
      [0.382, 0.739, 1.633, face + 0.016, 3.4],
      [0.481, 0.785, 1.643, face + 0.042, 3.4],
      [0.588, 0.806, 1.665, face + 0.027, 3.34],
      [0.687, 0.75, 1.64, face - 0.033, 3.2],
    ],
    0.107,
  )
  strand(g, black, bumper[2], 0.036, p.nut)
  for (const s of sides) {
    const x = 0.423 * s
    if (t > 0) {
      panel(g, black, [x, 0.794, 1.84], f, 0.402, 0.182, 0.134, 0.082, p.detail, 0.013)
      bead(g, p.trim, [x, 0.794, 1.854], f, 0.374, 0.159, 0.027, 0.076, 0.011, p.detail)
      projector(g, p, [s * 0.472, 0.806, 1.851], f, 0.062)
      projector(g, p, [s * 0.344, 0.812, 1.849], f, 0.047)
      marker(g, p, [s * 0.344, 0.751, 1.845], f, 0.147, 0.026, signal)
    } else {
      panel(g, lead, [x, 0.803, -1.828], f, 0.321, 0.184, 0.111, 0.072, p.detail)
      marker(g, p, [x, 0.834, -1.843], f, 0.276, 0.057, stop, 10)
      marker(g, p, [x, 0.767, -1.84], f, 0.232, 0.043, signal, 7)
    }
    const at: V = [s * 0.55, 0.459, t * (face + 0.051)]
    g.band(lead, at, -0.085, 0.016, 0.068, 0, 0.008, p.round, f)
    g.band(iron, at, 0.009, 0.022, 0.053, 0.038, 0.005, p.round, f)
    g.band(black, at, 0.004, 0.018, 0.043, 0, 0.002, p.nut, f)
    fasten(g, p, add(at, [0, 0, t * 0.018]), f, 0.017)
  }
  for (const s of sides) {
    // End rails protect the softer curved shell during coupling.
    panel(g, lead, [s * 0.193, 0.441, t * (face + 0.067)], f, 0.369, 0.149, 0.102, 0.023, p.detail)
    panel(g, iron, [s * 0.193, 0.431, t * (face + 0.072)], f, 0.346, 0.086, 0.024, 0.018, p.detail)
    for (const d of sides) {
      fasten(g, p, [s * 0.193 + d * 0.134, 0.436, t * (face + 0.072)], f, 0.014, lead)
      if (p.fine)
        weep(
          g,
          [s * 0.193 + d * 0.134, 0.423, t * (face + 0.072)],
          [0.003 * d, -0.027, 0],
          f[0],
          0.009,
          72 + s + d,
        )
    }
    if (p.fine) {
      scuff(
        g,
        [s * 0.081, 0.421, t * (face + 0.072)],
        [s * 0.286, 0.416, t * (face + 0.072)],
        f[0],
        0.015,
        41 + s + t,
        lead,
      )
      weld(
        g,
        [s * 0.069, 0.483, t * (face + 0.067)],
        [s * 0.294, 0.483, t * (face + 0.067)],
        f[0],
        0.005,
        9 + s,
      )
    }
  }
  panel(g, lead, [0, 0.786, t * (face + 0.022)], f, 0.349, 0.181, 0.057, 0.041, p.detail)
  panel(g, ash, [0, 0.786, t * (face + 0.027)], f, 0.317, 0.156, 0.014, 0.031, p.detail)
  print(g, p.flank, [0, 0.792, t * (face + 0.027)], f, 'R112', 0.078)
  if (t === 1) {
    // Dual pantographs park along the lower curve. The rubber follows
    // the actual glass section, including the varying rake.
    for (const s of sides) {
      const edge = glass[1],
        at = survey(t, edge, 0.199 * s, -0.023)
      g.band(lead, at, -0.045, 0.022, 0.035, 0, 0.006, p.round, front)
      fasten(g, p, add(at, [0, 0, 0.022]), front, 0.013)
      const blade = glass.slice(1, 6).map((row, k) => survey(t, row, s * (0.298 - 0.029 * k), -0.025))
      strand(g, soot, blade, 0.012, p.nut)
      strand(
        g,
        iron,
        blade.map((a) => add(a, [s * 0.012, 0, 0.009])),
        0.007,
        p.nut,
      )
      g.beam(lead, add(at, [0, 0, 0.017]), add(blade[2], [0, 0, 0.023]), 0.017, 0.019, 0.004)
      g.beam(iron, add(blade[2], [0, -0.058, 0]), add(blade[2], [0, 0.062, 0.026]), 0.034, 0.021, 0.006)
    }
  } else {
    for (const chord of glass.slice(1, 6)) {
      const line = Array.from({ length: p.fine ? 23 : 9 }, (_, j) =>
        survey(t, chord, 0.499 * (j / (p.fine ? 11 : 4) - 1), -0.003),
      )
      strand(g, bronze, line, 0.006, p.nut)
    }
  }
  const crest = t === 1 ? 1.629 : 1.71
  panel(g, p.flank, [0, 2.058, t * crest], f, 1.021, 0.234, 0.183, 0.104, p.detail, 0.017)
  panel(g, black, [0, 2.063, t * (crest + 0.017)], f, 0.962, 0.193, 0.047, 0.088, p.detail)
  bead(g, p.trim, [0, 2.063, t * (crest + 0.024)], f, 0.941, 0.179, 0.015, 0.081, 0.009, p.detail)
  print(g, p.signal, [0, 2.063, t * (crest + 0.017)], f, 'R2', 0.118)
  for (const s of sides) {
    marker(g, p, [s * 0.308, 2.061, t * (crest + 0.021)], f, 0.232, 0.029, t === 1 ? lamp : stop, 8)
  }
}

// Each leaf parks over a wheel house, with its edge seal running beside
// the open jamb. One rail is on the reveal, the other carries the rollers.
function pocket(g: Shell, p: Fleet, t: number) {
  const f = broadside(1),
    z = t * 1.111
  panel(g, lead, [0.86, 1.397, z], f, 0.691, 1.548, 0.168, 0.091, p.detail, 0.014)
  panel(g, p.crown, [0.875, 1.398, z], f, 0.669, 1.511, 0.042, 0.084, p.detail, 0.009)
  panel(g, p.flank, [0.888, 1.527, z + t * 0.019], f, 0.536, 1.039, 0.034, 0.184, p.detail, 0.008)
  panel(g, p.glass, [0.897, 1.528, z + t * 0.019], f, 0.487, 0.984, 0.019, 0.164, p.detail)
  bead(g, black, [0.899, 1.528, z + t * 0.019], f, 0.524, 1.016, 0.025, 0.181, 0.027, p.detail)
  bead(g, p.trim, [0.906, 1.528, z + t * 0.019], f, 0.481, 0.975, 0.013, 0.161, 0.009, p.detail)
  panel(g, p.shell, [0.891, 0.837, z], f, 0.556, 0.297, 0.032, 0.062, p.detail, 0.009)
  for (let j = 0; j < 7; j++)
    slat(g, p, [0.913, 0.837, z + (j - 3) * 0.068], f, 0.061, 0.218, j + t * 7)
  panel(g, lead, [0.919, 0.744, z], f, 0.436, 0.043, 0.043, 0.011, p.detail)
  for (const d of sides) {
    fasten(g, p, [0.919, 0.744, z + 0.191 * d], f, 0.008)
    if (p.fine)
      scuff(g, [0.919, 0.753, z + 0.166 * d], [0.919, 0.755, z + 0.019 * d], f[0], 0.0074, 61 + t + d)
  }
  panel(g, black, [0.896, 1.352, t * 0.799], f, 0.037, 1.301, 0.067, 0.013, p.detail)
  panel(g, p.blade, [0.903, 1.391, t * 0.836], f, 0.021, 0.936, 0.036, 0.008, p.detail)
  panel(g, p.cast, [0.912, 1.083, t * 0.858], f, 0.061, 0.261, 0.041, 0.019, p.detail)
  for (const q of sides) {
    const y = q > 0 ? 1.988 : 0.721
    fasten(g, p, [0.875, y, t * 0.841], f, 0.01)
    const pivot: V = [0.879, 2.085, z + q * 0.198]
    g.band(lead, pivot, -0.043, 0.019, 0.049, 0, 0.008, p.round, f)
    g.band(p.cast, pivot, 0.009, 0.024, 0.032, 0, 0.004, p.nut, f)
    fasten(g, p, add(pivot, [0.024, 0, 0]), f, 0.013)
  }
  // The foot of each leaf telescopes into the wood-faced panel before
  // retracting over the wheel arch. Its interlocking lips stay visible.
  for (let j = 0; j < 3; j++) {
    panel(
      g,
      j === 0 ? lead : iron,
      [0.881 + 0.004 * j, 0.637 + 0.017 * j, z],
      f,
      0.516,
      0.014,
      0.029,
      0.005,
      2,
    )
  }
  panel(g, lead, [0.843, 0.498, t * 0.812], f, 0.137, 0.526, 0.142, 0.043, p.detail)
  panel(g, iron, [0.852, 0.464, t * 0.787], f, 0.059, 0.366, 0.054, 0.021, p.detail)
  panel(g, p.blade, [0.859, 0.526, t * 0.787], f, 0.021, 0.189, 0.022, 0.008, 2)
  for (const y of [0.349, 0.702]) fasten(g, p, [0.852, y, t * 0.785], f, 0.008)
  panel(g, p.trim, [0.902, 1.286, z + t * 0.021], f, 0.484, 0.017, 0.014, 0.007, p.detail)
  panel(g, lead, [0.907, 1.295, z + t * 0.019], f, 0.148, 0.092, 0.028, 0.036, p.detail)
  print(g, ash, [0.907, 1.295, z + t * 0.019], f, t > 0 ? '01' : '02', 0.052)
  for (const y of [1.01, 1.157]) fasten(g, p, [0.912, y, t * 0.858], f, 0.007)
  pole(g, p, 0.616, t * 0.726, 0.223, 2.174)
  g.beam(p.cast, [0.615, 0.609, t * 0.728], [0.799, 0.635, t * 0.882], 0.038, 0.047, 0.008)
  g.beam(p.cast, [0.617, 1.771, t * 0.729], [0.789, 1.778, t * 0.875], 0.044, 0.039, 0.009)
  formedTube(
    g,
    p.blade,
    [
      [0.756, 1.064, t * 0.846],
      [0.694, 1.064, t * 0.741],
      [0.692, 1.574, t * 0.74],
      [0.745, 1.575, t * 0.851],
    ],
    0.016,
    0.043,
    p.nut,
  )
}

function roadside(g: Shell, p: Fleet) {
  const f = broadside(-1)
  panel(g, p.shell, [-0.845, 1.198, 0], f, 1.711, 1.978, 0.135, 0.155, p.detail, 0.023)
  panel(g, lead, [-0.859, 1.556, 0], f, 1.626, 1.108, 0.047, 0.171, p.detail)
  for (const s of sides) {
    panel(g, p.glass, [-0.87, 1.548, 0.393 * s], f, 0.732, 1.016, 0.033, 0.112, p.detail)
    bead(g, p.trim, [-0.884, 1.548, 0.393 * s], f, 0.738, 1.024, 0.023, 0.126, 0.014, p.detail)
    panel(g, p.crown, [-0.868, 0.625, 0.407 * s], f, 0.76, 0.593, 0.052, 0.073, p.detail, 0.009)
    panel(g, p.flank, [-0.878, 0.626, 0.407 * s], f, 0.709, 0.537, 0.024, 0.061, p.detail)
    for (let j = 0; j < 8; j++)
      slat(g, p, [-0.898, 0.625, 0.407 * s + (j - 3.5) * 0.079], f, 0.073, 0.469, j + s * 7)
    folding(g, p, s, s * 0.399)
  }
  panel(g, p.cast, [-0.883, 1.56, 0], f, 0.055, 1.057, 0.043, 0.021, p.detail)
  panel(g, p.flank, [-0.917, 0.662, 0], f, 0.516, 0.248, 0.039, 0.107, p.detail)
  bead(g, p.trim, [-0.926, 0.662, 0], f, 0.492, 0.228, 0.017, 0.099, 0.011, p.detail)
  print(g, ash, [-0.917, 0.662, 0], f, 'R2', 0.147)
  formedTube(
    g,
    chrome,
    [
      [-0.723, 1.323, -0.733],
      [-0.563, 1.324, -0.728],
      [-0.563, 1.324, 0.728],
      [-0.723, 1.323, 0.733],
    ],
    0.02,
    0.061,
    p.nut,
  )
  for (const s of sides)
    g.band(tread, [-0.563, 1.324, 0.368 * s], -0.149, 0.149, 0.027, 0, 0.007, p.nut, front)
  panel(g, p.glass, [-0.684, 1.689, 0], broadside(1), 1.491, 0.537, 0.052, 0.094, p.detail)
  bead(g, p.cast, [-0.674, 1.689, 0], broadside(1), 1.503, 0.557, 0.026, 0.111, 0.021, p.detail)
}

function rainroof(g: Shell, p: Fleet) {
  const n = p.fine ? 56 : 24
  forge(
    g,
    p.flank,
    [0, 0, 0],
    vertical,
    [
      [2.126, 0.691, 1.424, 0, 0.044, 4.7],
      [2.146, 0.814, 1.592, 0, 0.047, 4.26],
      [2.186, 0.879, 1.641, 0, 0.041, 4.15],
      [2.239, 0.881, 1.644, 0, 0.039, 4.17],
      [2.261, 0.825, 1.602, 0, 0.042, 4.22],
    ],
    n,
  )
  forge(
    g,
    p.crown,
    [0, 0, 0],
    vertical,
    [
      [2.223, 0.807, 1.535, 0, 0.041, 4.43],
      [2.246, 0.889, 1.669, 0, 0.041, 4.13],
      [2.276, 0.895, 1.668, 0, 0.041, 4.02],
      [2.313, 0.831, 1.594, 0, 0.037, 3.87],
      [2.36, 0.691, 1.435, 0, 0.022, 3.617],
      [2.389, 0.49, 1.113, 0, -0.022, 3.32],
      [2.396, 0.271, 0.839, 0, -0.079, 3.11],
    ],
    n,
  )
  const down: Axes = [[0, -1, 0], X, Z]
  for (const s of sides) {
    panel(g, lead, [s * 0.318, 2.108, 0], down, 0.132, 1.812, 0.047, 0.053, p.detail)
    panel(g, lamp, [s * 0.318, 2.105, 0], down, 0.057, 1.688, 0.011, 0.021, p.detail)
    formedTube(
      g,
      p.trim,
      [
        [s * 0.523, 2.313, -1.069],
        [s * 0.523, 2.416, -0.894],
        [s * 0.523, 2.416, 0.846],
        [s * 0.523, 2.294, 1.188],
      ],
      0.018,
      0.089,
      p.nut,
    )
    for (const z of [-0.547, 0.636])
      g.band(lead, [s * 0.523, 2.378, z], -0.051, 0.053, 0.038, 0, 0.004, p.nut, vertical)
  }
  panel(g, lead, [0.888, 2.203, 0], broadside(1), 2.393, 0.117, 0.152, 0.039, p.detail, 0.008)
  panel(g, p.trim, [0.903, 2.233, 0], broadside(1), 2.314, 0.019, 0.041, 0.007, p.detail)
  panel(g, p.signal, [0.904, 2.178, 0], broadside(1), 1.296, 0.021, 0.033, 0.009, p.detail)
  for (const s of sides) {
    panel(g, lead, [0.914, 2.205, s * 0.959], broadside(1), 0.372, 0.184, 0.085, 0.017, p.detail)
    for (const d of sides) {
      fasten(g, p, [0.914, 2.236, s * 0.959 + d * 0.123], broadside(1), 0.013)
      if (p.fine)
        weep(g, [0.914, 2.222, s * 0.959 + d * 0.123], [0, -0.083, 0.006 * d], X, 0.014, 77 + s + d)
    }
  }
  const at: V = [0, 2.386, 0.578]
  g.turn(
    lead,
    at,
    [
      [-0.063, 0],
      [-0.063, 0.188],
      [-0.009, 0.201],
      [0.016, 0.191],
      [0.041, 0.153],
      [0.041, 0],
    ],
    p.round,
    vertical,
  )
  g.band(p.glass, at, 0.033, 0.102, 0.152, 0, 0.009, p.round, vertical)
  g.turn(
    p.shell,
    at,
    [
      [0.092, 0],
      [0.092, 0.155],
      [0.101, 0.169],
      [0.11, 0.171],
      [0.126, 0.141],
      [0.134, 0.09],
      [0.134, 0],
    ],
    p.round,
    vertical,
  )
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    const f: Axes = [[Math.sin(a), 0, Math.cos(a)], [Math.cos(a), 0, -Math.sin(a)], Y]
    g.band(
      i % 3 === 0 ? p.signal : iron,
      add(at, [0, 0.069, 0]),
      0.143,
      0.156,
      0.014,
      0,
      0.003,
      p.nut,
      f,
    )
  }
  panel(g, lead, [0, 2.416, -0.483], vertical, 0.762, 0.783, 0.095, 0.17, p.detail, 0.017)
  for (let j = 0; j < 10; j++) {
    const z = -0.779 + j * 0.066
    panel(
      g,
      j === 1 ? p.trim : iron,
      [0, 2.438, z],
      vertical,
      0.593 - 0.004 * (j - 4) ** 2,
      0.043,
      0.037,
      0.018,
      p.detail,
      0.006,
    )
  }
}

export function trolley(g: Shell, p: Fleet) {
  boarding(g, p)
  for (const t of sides) {
    wheelhouses(g, p, t)
    coachend(g, p, t)
    pocket(g, p, t)
  }
  roadside(g, p)
  rainroof(g, p)
  validator(g, p, [0.768, 1.219, 0.729], broadside(1))
}
