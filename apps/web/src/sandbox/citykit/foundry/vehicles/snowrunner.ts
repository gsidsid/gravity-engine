import { formedTube, strand } from './street.ts'
import { scuff, weep } from '../wear.ts'
import { add, mul, type Axes, type Shell, type V, X, Z } from '../../../vessel/geometry'
import { bezier, forge, front, shade, sides, skin, vertical } from '../form.ts'
import {
  bead,
  black,
  broadside,
  fasten,
  iron,
  lead,
  loom,
  marker,
  panel,
  print,
  projector,
  signal,
  soot,
  stern,
  tread,
  type Fleet,
} from './coachwork.ts'
import { axle, cluster, receiver, saddle } from './plover.ts'
import { roadwheel, strut } from './running.ts'

// A split runner slides around the outboard landing wheel. The carbide
// skeg ends before the driven section, leaving a clear rolling slot.
function runner(g: Shell, p: Fleet, s: number) {
  const x = s * 0.325,
    f = broadside(s)
  roadwheel(g, p, x, 0.438, 0.157, 0.115)
  const stations = [
    [-0.226, 0.046, 0.072],
    [-0.156, 0.083, 0.027],
    [-0.094, 0.098, 0.022],
    [0.179, 0.099, 0.022],
    [0.271, 0.099, 0.025],
    [0.469, 0.099, 0.029],
    [0.613, 0.099, 0.028],
    [0.75, 0.094, 0.039],
    [0.82, 0.092, 0.056],
    [0.884, 0.086, 0.084],
    [0.948, 0.069, 0.131],
    [1.001, 0.036, 0.191],
  ]
  // Each row runs fore to aft, then across. Return the outer flanges
  // continuously, only closing the centre behind and ahead of the wheel.
  const strip = (edge: number, b: number, first = 0, end = stations.length) =>
    stations.slice(first, end).map(([z, w, y]): V => [x + edge * w, y + b, z])
  for (const d of sides) {
    const outside = strip(d, 0),
      inside = strip(d * 0.716, 0)
    const lower = strip(d, -0.013),
      under = strip(d * 0.716, -0.013)
    skin(g, [inside, outside], p.crown, false, d < 0)
    skin(g, [under, lower], iron, false, d > 0)
    skin(g, [outside, lower], p.shell, false, d < 0)
    skin(g, [inside, under], lead, false, d > 0)
    const lip = strip(d * 0.836, 0.004)
    strand(g, p.blade, lip, 0.0052, p.nut)
    for (const k of [0, stations.length - 1])
      g.face([inside[k], outside[k], lower[k], under[k]], lead, mul(Z, k === 0 ? -1 : 1))
    g.beam(p.cast, [x + d * 0.08, 0.031, 0.209], [x + d * 0.081, 0.158, 0.437], 0.026, 0.023, 0.005)
    g.beam(p.cast, [x + d * 0.082, 0.158, 0.437], [x + d * 0.078, 0.034, 0.672], 0.026, 0.023, 0.005)
    for (const z of [0.204, 0.66]) {
      const at: V = [x + d * 0.081, 0.033, z]
      g.band(lead, at, -0.01, 0.012, 0.015, 0, 0.003, p.nut, vertical)
      fasten(g, p, add(at, [0, 0.012, 0]), vertical, 0.0067)
    }
  }
  for (const [a, b] of [
    [0, 5],
    [6, stations.length],
  ]) {
    const left = strip(-0.716, 0, a, b),
      right = strip(0.716, 0, a, b)
    const leftLower = strip(-0.716, -0.013, a, b),
      rightLower = strip(0.716, -0.013, a, b)
    skin(g, [left, right], p.crown)
    skin(g, [leftLower, rightLower], iron, false, true)
    for (const k of [0, b - a - 1]) {
      g.face([left[k], right[k], rightLower[k], leftLower[k]], lead, mul(Z, k === 0 ? -1 : 1))
    }
    strand(g, iron, strip(0, -0.014, a, b), 0.006, p.nut)
    strand(g, p.shell, strip(0, 0.009, a, b), 0.011, p.nut)
  }
  const hub: V = [x, 0.157, 0.438]
  g.band(iron, hub, -0.134, 0.097, 0.028, 0, 0.004, p.round, f)
  fasten(g, p, add(hub, [s * 0.097, 0, 0]), f, 0.014, lead)
  const bridge: V = [s * 0.206, 0.193, 0.424]
  g.beam(p.cast, bridge, [s * 0.233, 0.402, 0.374], 0.048, 0.024, 0.008)
  strut(g, p, [s * 0.221, 0.181, 0.424], [s * 0.193, 0.46, 0.227], 0.024)
  g.beam(lead, [s * 0.197, 0.157, 0.431], [s * 0.131, 0.253, 0.643], 0.04, 0.043, 0.011)
  strand(
    g,
    loom,
    bezier(
      [s * 0.233, 0.157, 0.438],
      [s * 0.138, 0.109, 0.304],
      [s * 0.296, 0.333, 0.374],
      [s * 0.204, 0.431, 0.323],
      p.fine ? 19 : 7,
    ),
    0.006,
    8,
  )
  // Ice shear cover and its two removable axle hatches.
  forge(
    g,
    p.flank,
    [x, 0, 0],
    front,
    [
      [0.199, 0.04, 0.022, 0, 0.304],
      [0.283, 0.091, 0.042, 0, 0.341],
      [0.414, 0.104, 0.035, 0, 0.368],
      [0.528, 0.106, 0.039, 0, 0.348],
      [0.643, 0.098, 0.056, 0, 0.301],
      [0.72, 0.072, 0.043, 0, 0.244],
      [0.746, 0.031, 0.022, 0, 0.225],
    ],
    p.round,
  )
  g.beam(p.cast, [x + s * 0.079, 0.159, 0.438], [x + s * 0.076, 0.355, 0.432], 0.028, 0.028, 0.004)
  for (const z of [0.339, 0.509]) fasten(g, p, [s * 0.436, 0.348, z], f, 0.005, iron)
  g.beam(lead, [x + s * 0.071, 0.36, 0.448], [x + s * 0.068, 0.306, 0.609], 0.031, 0.02, 0.006)
  panel(g, p.shell, [s * 0.436, 0.348, 0.424], f, 0.227, 0.083, 0.06, 0.036, p.detail, 0.007)
  print(g, p.flank, [s * 0.436, 0.348, 0.426], f, 'C31', 0.049)
  if (p.fine) marker(g, p, [x, 0.271, 0.725], front, 0.123, 0.025, signal)
}

/** Lower saddle, heated wraparound footwell and a two-hand tiller. There
 * is no step-through or exposed steering column in this configuration. */
export function snowrunner(g: Shell, p: Fleet) {
  const n = p.fine ? 44 : 16
  for (const s of sides) runner(g, p, s)
  roadwheel(g, p, 0, -0.688, 0.257, 0.219)
  axle(g, p, 0, 0.257, -0.688, 0.158, 0.034)
  forge(
    g,
    soot,
    [0, 0, 0],
    front,
    [
      [-0.492, 0.166, 0.052, 0, 0.434],
      [-0.4, 0.187, 0.117, 0, 0.331],
      [-0.237, 0.218, 0.146, 0, 0.301],
      [0.113, 0.216, 0.142, 0, 0.283],
      [0.467, 0.208, 0.137, 0, 0.309],
      [0.776, 0.159, 0.111, 0, 0.356],
      [0.886, 0.078, 0.063, 0, 0.414],
    ],
    n,
  )
  forge(
    g,
    p.crown,
    [0, 0, 0],
    front,
    [
      [-0.543, 0.153, 0.063, 0, 0.519],
      [-0.439, 0.202, 0.107, 0, 0.469],
      [-0.332, 0.209, 0.121, 0, 0.437],
      [-0.065, 0.193, 0.112, 0, 0.389],
      [0.342, 0.211, 0.109, 0, 0.373],
      [0.658, 0.228, 0.097, 0, 0.391],
      [0.874, 0.175, 0.081, 0, 0.426],
      [0.931, 0.096, 0.032, 0, 0.465],
    ],
    n,
  )
  forge(
    g,
    p.shell,
    [0, 0, 0],
    front,
    [
      [-0.523, 0.145, 0.038, 0, 0.544],
      [-0.416, 0.21, 0.082, 0, 0.515],
      [-0.308, 0.236, 0.082, 0, 0.491],
      [-0.066, 0.208, 0.074, 0, 0.466],
      [0.184, 0.198, 0.093, 0, 0.47],
      [0.41, 0.272, 0.169, 0, 0.528],
      [0.555, 0.309, 0.171, 0, 0.536],
      [0.639, 0.306, 0.154, 0, 0.535],
      [0.769, 0.264, 0.114, 0, 0.518],
      [0.87, 0.159, 0.07, 0, 0.498],
      [0.936, 0.094, 0.044, 0, 0.47],
      [0.947, 0.047, 0.029, 0, 0.472],
    ],
    n,
    (i, k) => shade(p.shell, 0.92 + 0.086 * Math.sin(i * 0.44) + 0.022 * Math.cos(k * 1.741)),
  )
  receiver(g, p)
  saddle(g, p, 0.576, -0.149, 0.181, 0.324)
  for (const s of sides) {
    const f = broadside(s)
    // Deep pack cheek with a removable heat exchanger cover.
    g.beam(p.flank, [s * 0.154, 0.258, -0.704], [s * 0.181, 0.348, -0.236], 0.143, 0.049, 0.018)
    g.beam(lead, [s * 0.153, 0.261, -0.688], [s * 0.16, 0.63, -0.822], 0.037, 0.046, 0.005)
    g.beam(iron, [s * 0.131, 0.603, -0.969], [s * 0.157, 0.391, -0.794], 0.046, 0.026, 0.007)
    strut(g, p, [s * 0.165, 0.309, -0.608], [s * 0.153, 0.625, -0.453], 0.024)
    forge(
      g,
      p.shell,
      [s * 0.136, 0, 0],
      front,
      [
        [-0.958, 0.021, 0.039, 0, 0.431],
        [-0.87, 0.059, 0.086, 0, 0.48],
        [-0.747, 0.072, 0.064, 0, 0.541],
        [-0.633, 0.071, 0.062, 0, 0.585],
        [-0.539, 0.062, 0.073, 0, 0.572],
        [-0.432, 0.047, 0.048, 0, 0.536],
      ],
      p.round,
    )
    g.beam(iron, [s * 0.13, 0.643, -0.594], [s * 0.165, 0.531, -0.49], 0.043, 0.031, 0.007)
    panel(g, black, [s * 0.211, 0.5, -0.752], f, 0.206, 0.118, 0.054, 0.037, p.detail)
    for (let j = 0; j < 7; j++) {
      const z = -0.831 + j * 0.026
      panel(
        g,
        j === 0 ? p.blade : iron,
        [s * 0.218, 0.499, z],
        f,
        0.013,
        0.093 - 0.009 * Math.abs(j - 3),
        0.019,
        0.006,
        2,
      )
    }
    // Folding foot trays and heated return. Small gaps remain between
    // the bearing ribs so pooled water can escape.
    panel(g, p.cast, [s * 0.246, 0.243, -0.043], vertical, 0.155, 0.581, 0.038, 0.049, p.detail, 0.008)
    panel(g, tread, [s * 0.256, 0.251, -0.047], vertical, 0.119, 0.537, 0.014, 0.036, p.detail)
    for (let j = 0; j < (p.fine ? 17 : 7); j++) {
      const z = -0.269 + j * (p.fine ? 0.028 : 0.071)
      panel(g, iron, [s * 0.268, 0.257, z], vertical, 0.082, 0.01, 0.009, 0.004, 2)
    }
    formedTube(
      g,
      p.blade,
      [
        [s * 0.215, 0.298, -0.358],
        [s * 0.326, 0.268, -0.31],
        [s * 0.324, 0.268, 0.188],
        [s * 0.224, 0.389, 0.275],
      ],
      0.012,
      0.041,
      p.nut,
    )
    strand(
      g,
      iron,
      bezier(
        [s * 0.178, 0.365, -0.412],
        [s * 0.256, 0.194, -0.228],
        [s * 0.261, 0.207, 0.236],
        [s * 0.184, 0.499, 0.332],
        p.fine ? 19 : 8,
      ),
      0.015,
      p.nut,
    )
    panel(g, lead, [s * 0.237, 0.387, -0.115], f, 0.348, 0.145, 0.085, 0.058, p.detail)
    panel(g, p.flank, [s * 0.244, 0.387, -0.115], f, 0.329, 0.128, 0.018, 0.049, p.detail)
    bead(g, p.crown, [s * 0.248, 0.387, -0.115], f, 0.306, 0.107, 0.008, 0.038, 0.008, p.detail)
    print(g, p.shell, [s * 0.244, 0.391, -0.06], f, '31', 0.067)
    for (let i = 0; i < 5; i++)
      panel(
        g,
        i === 0 ? p.blade : p.cast,
        [s * 0.252, 0.387, -0.238 + i * 0.025],
        f,
        0.012,
        0.054,
        0.013,
        0.005,
        2,
      )
    for (const d of sides) fasten(g, p, [s * 0.244, 0.387, -0.115 + d * 0.149], f, 0.007)
    if (p.fine) {
      scuff(g, [s * 0.436, 0.32, 0.357], [s * 0.436, 0.318, 0.494], f[0], 0.006, 42 + s, iron)
      scuff(g, [s * 0.248, 0.435, -0.176], [s * 0.248, 0.434, -0.077], f[0], 0.004, 35 + s, lead)
      weep(g, [s * 0.436, 0.341, 0.509], [0, -0.019, -0.002], f[0], 0.006, 51 + s)
    }
    const at: V = [s * 0.202, 0.57, 0.874]
    forge(
      g,
      p.shell,
      [s * 0.193, 0.565, 0],
      front,
      [
        [0.628, 0.091, 0.069],
        [0.721, 0.11, 0.091],
        [0.797, 0.11, 0.092],
        [0.838, 0.102, 0.085],
        [0.866, 0.091, 0.076],
      ],
      p.round,
    )
    panel(g, lead, at, front, 0.158, 0.134, 0.119, 0.049, p.detail)
    projector(g, p, [s * 0.202, 0.589, 0.881], front, 0.046)
    marker(g, p, [s * 0.202, 0.526, 0.883], front, 0.105, 0.023, signal, 6)
    formedTube(
      g,
      iron,
      [
        [s * 0.164, 0.336, 0.693],
        [s * 0.193, 0.366, 0.862],
        [s * 0.106, 0.451, 0.943],
        [s * 0.042, 0.456, 0.92],
      ],
      0.012,
      0.031,
      p.nut,
    )
  }
  // Replaceable delta-section anti-impact rails below the headlamps.
  panel(g, p.flank, [0, 0.408, 0.919], front, 0.346, 0.066, 0.114, 0.015, p.detail, 0.006)
  panel(g, iron, [0, 0.41, 0.93], front, 0.282, 0.042, 0.04, 0.009, p.detail)
  for (const s of sides) {
    fasten(g, p, [s * 0.115, 0.41, 0.93], front, 0.012, lead)
    g.beam(lead, [s * 0.114, 0.392, 0.856], [s * 0.243, 0.43, 0.684], 0.052, 0.04, 0.008)
    g.beam(lead, [s * 0.115, 0.355, 0.885], [s * 0.13, 0.399, 0.926], 0.041, 0.03, 0.007)
  }
  if (p.fine) scuff(g, [-0.087, 0.401, 0.93], [0.066, 0.407, 0.93], Z, 0.012, 74, lead)
  // A dimpled fresh-air cowl leads into the demister duct.
  forge(
    g,
    p.crown,
    [0, 0, 0],
    vertical,
    [
      [0.572, 0.152, 0.138, 0, -0.488],
      [0.622, 0.195, 0.214, 0, -0.481],
      [0.698, 0.229, 0.219, 0, -0.474],
      [0.768, 0.261, 0.163, 0, -0.473],
      [0.792, 0.27, 0.153, 0, -0.463],
      [0.823, 0.257, 0.137, 0, -0.445],
      [0.829, 0.23, 0.114, 0, -0.442],
    ],
    n,
  )
  const slope: Axes = [[0, 0.70710678, 0.70710678], X, [0, 0.70710678, -0.70710678]]
  panel(g, black, [0, 0.713, 0.708], slope, 0.316, 0.108, 0.075, 0.041, p.detail)
  for (let i = 0; i < 3; i++) {
    const d = 0.017 * (i - 1)
    panel(
      g,
      i === 1 ? iron : p.cast,
      [0, 0.723 + d, 0.718 - d],
      slope,
      0.277,
      0.01,
      0.024,
      0.004,
      p.fine ? 3 : 1,
    )
  }
  panel(g, p.flank, [0, 0.783, 0.286], stern, 0.344, 0.137, 0.082, 0.048, p.detail)
  for (const s of sides) {
    g.band(black, [s * 0.109, 0.773, 0.28], -0.02, 0.009, 0.036, 0, 0.004, p.round, stern)
    g.band(p.cast, [s * 0.109, 0.773, 0.28], 0.004, 0.013, 0.029, 0, 0.003, p.round, stern)
    g.band(s < 0 ? p.blade : lead, [s * 0.109, 0.773, 0.28], 0.01, 0.018, 0.021, 0, 0.003, p.nut, stern)
  }
  print(g, p.shell, [0, 0.773, 0.286], stern, 'R1', 0.042)
  panel(g, soot, [0, 0.519, 0.964], front, 0.195, 0.064, 0.058, 0.023, p.detail)
  for (const j of [-1, 0, 1])
    panel(
      g,
      j === 0 ? p.blade : p.cast,
      [0, 0.519 + j * 0.014, 0.969],
      front,
      0.146,
      0.006,
      0.01,
      0.0024,
      2,
    )
  // Recessed pale thermal shroud protects hands as the tiller pivots.
  for (const s of sides) {
    const x = 0.277 * s
    g.beam(lead, [0, 0.855, 0.348], [x, 0.842, 0.286], 0.051, 0.066, 0.015)
    formedTube(
      g,
      p.cast,
      [
        [x, 0.84, 0.283],
        [x, 0.86, 0.193],
        [x, 1.009, 0.184],
        [s * 0.17, 1.015, 0.291],
      ],
      0.018,
      0.035,
      p.nut,
    )
    g.band(black, [x, 0.932, 0.192], -0.063, 0.063, 0.028, 0, 0.007, p.round, vertical)
    if (p.fine)
      for (let j = 0; j < 10; j++)
        g.band(tread, [x, 0.88 + j * 0.011, 0.192], -0.002, 0.003, 0.029, 0, 0.001, 12, vertical)
    panel(g, p.blade, [x, 0.982, 0.158], stern, 0.029, 0.03, 0.024, 0.012, p.detail)
    forge(
      g,
      p.shell,
      [x, 0, 0],
      front,
      [
        [0.228, 0.065, 0.078, 0, 0.921],
        [0.253, 0.102, 0.105, 0, 0.925],
        [0.292, 0.111, 0.119, 0, 0.925],
        [0.333, 0.103, 0.107, 0, 0.915],
        [0.406, 0.077, 0.081, 0, 0.894],
        [0.442, 0.039, 0.035, 0, 0.881],
      ],
      p.round,
    )
    panel(g, p.flank, [s * 0.391, 0.934, 0.304], broadside(s), 0.114, 0.118, 0.043, 0.04, p.detail)
    for (const d of [-1, 0, 1])
      panel(
        g,
        d === 0 ? p.blade : p.cast,
        [s * 0.4, 0.934 + d * 0.023, 0.304],
        broadside(s),
        0.074,
        0.011,
        0.016,
        0.004,
        2,
      )
    marker(g, p, [x, 0.888, 0.443], front, 0.095, 0.024, signal)
    g.beam(iron, [x, 0.884, 0.373], [s * 0.167, 0.798, 0.473], 0.027, 0.037, 0.006)
    strand(
      g,
      loom,
      bezier(
        [x, 0.843, 0.198],
        [x, 0.758, 0.169],
        [s * 0.123, 0.598, 0.308],
        [s * 0.112, 0.554, 0.392],
        p.fine ? 17 : 7,
      ),
      0.008,
      8,
    )
  }
  cluster(g, p, 0.897, 0.307, 0.22)
  // Narrow upper edge leaves a forward sight line over the heat screen.
  const membrane = (offset: number) =>
    Array.from({ length: 9 }, (_, i) =>
      Array.from({ length: n + 1 }, (_, j): V => {
        const t = i / 8,
          u = (j / n) * 2 - 1
        return [
          u * (0.249 - 0.075 * t),
          0.775 + 0.326 * t - 0.067 * t * u * u,
          0.617 - 0.245 * t - u * u * 0.079 + offset,
        ]
      }),
    )
  const top = membrane(0)
  skin(g, top, (i) => shade(p.glass, 0.894 + 0.059 * i))
  skin(g, membrane(-0.009), p.glass, false, true)
  strand(g, iron, top[8], 0.009, p.nut)
  for (const s of sides)
    strand(
      g,
      lead,
      top.map((row) => row[s > 0 ? n : 0]),
      0.011,
      p.nut,
    )
  if (p.fine) for (const row of [2, 3, 4]) strand(g, p.cast, top[row], 0.00094, 6)
}
