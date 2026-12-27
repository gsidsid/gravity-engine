import { formedTube, strand } from './street.ts'
import { scuff } from '../wear.ts'
import { metal } from '../../../port/metalwork'
import { add, along, type Axes, type V, type Shell } from '../../../vessel/geometry'
import { bezier, coordinate, forge, front, lateral, sides, tau, vertical } from '../form.ts'
import {
  ash,
  black,
  bronze,
  broadside,
  chrome,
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
  stop,
  tread,
  type Fleet,
} from './coachwork.ts'
import { axle, grip, mirror, receiver, saddle } from './plover.ts'
import { fender, roadwheel, strut } from './running.ts'

/** A self-cleaning centrifugal filter. Replaceable lower bowls retain
 * the heavier particles. The clean return enters the air box above. */
function cyclone(g: Shell, p: Fleet, s: number) {
  const at: V = [s * 0.151, 0.47, 0.114]
  const n = p.round
  g.turn(
    p.cast,
    at,
    [
      [-0.183, 0],
      [-0.183, 0.04],
      [-0.175, 0.05],
      [-0.126, 0.059],
      [-0.097, 0.074],
      [-0.082, 0.074],
      [-0.066, 0.062],
      [0.113, 0.065],
      [0.12, 0.087],
      [0.217, 0.082],
      [0.232, 0.058],
      [0.232, 0],
    ],
    n,
    vertical,
  )
  g.turn(
    metal.enamel(0x75503e),
    at,
    [
      [-0.134, 0.049],
      [-0.126, 0.063],
      [-0.094, 0.071],
      [-0.03, 0.069],
      [0.114, 0.071],
      [0.117, 0.064],
    ],
    n,
    vertical,
  )
  for (const y of [-0.121, 0.084, 0.199]) {
    g.band(lead, at, y - 0.011, y + 0.012, y > 0.18 ? 0.089 : 0.076, 0.061, 0.003, n, vertical)
    g.band(
      bronze,
      at,
      y - 0.003,
      y + 0.003,
      y > 0.18 ? 0.091 : 0.078,
      y > 0.18 ? 0.086 : 0.073,
      0.0008,
      n,
      vertical,
    )
  }
  // Bent vanes drive dust into the settling bowl.
  const count = p.fine ? 18 : 9
  for (let j = 0; j < count; j++) {
    const a = (j * tau) / count
    const point = (y: number, t: number) =>
      coordinate(at, vertical, y, 0.084 * Math.cos(t), 0.084 * Math.sin(t))
    g.beam(iron, point(0.121, a), point(0.187, a + 0.153), 0.014, 0.013, 0.002)
  }
  g.band(black, at, 0.222, 0.25, 0.063, 0, 0.004, p.round, vertical)
  g.band(p.blade, at, 0.242, 0.258, 0.051, 0, 0.004, p.round, vertical)
  fasten(g, p, add(at, [0, 0.258, 0]), vertical, 0.014)
  const f = broadside(s)
  panel(g, lead, add(at, [s * 0.08, -0.029, 0]), f, 0.088, 0.101, 0.042, 0.022, p.detail)
  print(g, ash, add(at, [s * 0.08, -0.018, 0]), f, 'F2', 0.038)
  if (p.fine)
    for (let k = 0; k < 4; k++)
      panel(
        g,
        k === 3 ? p.blade : p.cast,
        add(at, [s * 0.083, -0.054, 0.024 - 0.016 * k]),
        f,
        0.009,
        0.011,
        0.006,
        0.003,
        2,
      )
  formedTube(
    g,
    iron,
    [add(at, [0, 0.171, 0]), [s * 0.144, 0.647, 0.218], [s * 0.058, 0.684, 0.258]],
    0.028,
    0.045,
    p.nut,
  )
  strand(
    g,
    loom,
    bezier(
      add(at, [0, -0.172, 0]),
      [s * 0.155, 0.267, 0.124],
      [s * 0.085, 0.228, 0.062],
      [s * 0.058, 0.265, -0.11],
      p.fine ? 17 : 7,
    ),
    0.011,
    p.nut,
  )
}

/** The fork is inclined back toward the top yoke. Split dust gaiters
 * expose a short polished travel section under the clamp. */
function fork(g: Shell, p: Fleet, s: number) {
  const a: V = [s * 0.139, 0.303, 0.654],
    b: V = [s * 0.118, 1.026, 0.308],
    f = along(a, b)
  const turn = (u: number, v: number, r: number) => g.band(lead, a, u, v, r, 0, 0.005, p.round, f)
  g.pipe(p.cast, a, b, 0.027, p.round, 0.023)
  turn(-0.024, 0.042, 0.048)
  g.band(p.shell, a, 0.031, 0.296, 0.038, 0, 0.006, p.round, f)
  g.band(bronze, a, 0.078, 0.129, 0.041, 0, 0.003, p.round, f)
  g.band(iron, a, 0.273, 0.346, 0.041, 0, 0.003, p.round, f)
  g.band(black, a, 0.339, 0.532, 0.036, 0, 0.01, p.round, f)
  for (let j = 0; j < (p.fine ? 13 : 6); j++) {
    const t = 0.35 + (p.fine ? 0.014 : 0.031) * j
    g.band(tread, a, t, t + 0.009, 0.041, 0.031, 0.002, p.nut, f)
  }
  g.band(chrome, a, 0.523, 0.677, 0.027, 0, 0.002, p.round, f)
  turn(0.662, 0.697, 0.042)
  turn(0.735, 0.793, 0.041)
  g.beam(p.cast, [s * 0.132, 0.71, 0.478], [s * 0.043, 0.686, 0.452], 0.049, 0.051, 0.009)
  strand(
    g,
    loom,
    bezier(
      add(a, [s * 0.009, 0.013, 0]),
      [s * 0.221, 0.564, 0.66],
      [s * 0.121, 0.821, 0.455],
      [s * 0.124, 0.971, 0.335],
      p.fine ? 24 : 9,
    ),
    0.0065,
    8,
  )
}

// A mechanical compass has a rotating crown and an anti-glare hood.
function compass(g: Shell, p: Fleet, at: V) {
  const f: Axes = [
    [0, 0.8, -0.6],
    [-1, 0, 0],
    [0, 0.6, 0.8],
  ]
  const n = p.round
  g.band(lead, at, -0.053, 0.011, 0.062, 0, 0.008, n, f)
  g.band(bronze, at, 0.008, 0.023, 0.063, 0.054, 0.002, n, f)
  g.band(p.glass, at, 0.01, 0.017, 0.055, 0, 0.002, n, f)
  for (let i = 0; i < (p.fine ? 24 : 12); i++) {
    const a = (i * tau) / (p.fine ? 24 : 12)
    const q = (r: number) => coordinate(at, f, 0.017, r * Math.cos(a), r * Math.sin(a))
    g.beam(i === 0 ? p.blade : ash, q(i % 3 === 0 ? 0.037 : 0.043), q(0.049), 0.0025, 0.0025)
  }
  g.beam(
    p.blade,
    coordinate(at, f, 0.0195, 0.001, -0.014),
    coordinate(at, f, 0.0195, 0.019, 0.039),
    0.004,
    0.006,
    0.0009,
  )
  g.band(iron, at, 0.016, 0.023, 0.011, 0, 0.002, p.nut, f)
}

export function switchback(g: Shell, p: Fleet) {
  // A single, tall, long-travel fork. Two rear hub drives carry panniers
  // without steering kickback. The exposed trellis can be field welded.
  roadwheel(g, p, 0, 0.654, 0.303, 0.171)
  fender(g, p, 0, 0.654, 0.303, 0.114, 0.862, 0.543)
  axle(g, p, 0, 0.303, 0.654, 0.163, 0.034)
  receiver(g, p)
  g.pipe(lead, [-0.307, 0.241, -0.684], [0.307, 0.241, -0.684], 0.066, p.round)
  forge(
    g,
    iron,
    [0, 0.236, -0.684],
    lateral,
    [
      [-0.188, 0.066, 0.076],
      [-0.137, 0.108, 0.108],
      [-0.07, 0.137, 0.14],
      [0.052, 0.137, 0.14],
      [0.131, 0.101, 0.113],
      [0.189, 0.079, 0.08],
    ],
    p.round,
  )
  for (const s of sides) {
    const x = s * 0.311,
      f = broadside(s)
    roadwheel(g, p, x, -0.684, 0.241, 0.166)
    // Short rear clay guards are carried by stays at the *inner* hub.
    fender(g, p, x, -0.684, 0.241, 0.109, 1.36, 0.92)
    const hinge: V = [s * 0.187, 0.243, -0.684]
    g.beam(iron, hinge, [s * 0.201, 0.516, -0.759], 0.04, 0.04, 0.007)
    g.beam(lead, hinge, [s * 0.17, 0.307, -0.281], 0.067, 0.061, 0.014)
    g.beam(p.cast, [s * 0.188, 0.523, -0.72], [s * 0.187, 0.633, -0.74], 0.037, 0.044, 0.008)
    g.beam(iron, [s * 0.176, 0.495, -0.855], [s * 0.232, 0.482, -0.858], 0.033, 0.036, 0.006)
    g.beam(iron, [s * 0.174, 0.478, -0.848], [s * 0.179, 0.631, -0.921], 0.034, 0.037, 0.007)
    strut(g, p, [s * 0.185, 0.257, -0.585], [s * 0.162, 0.639, -0.409], 0.025)
    const boss: V = [x, 0.241, -0.684]
    g.turn(
      p.flank,
      boss,
      [
        [0.073, 0.049],
        [0.074, 0.131],
        [0.091, 0.141],
        [0.098, 0.137],
        [0.104, 0.08],
        [0.103, 0.04],
      ],
      p.round,
      f,
    )
    g.band(bronze, boss, 0.097, 0.111, 0.092, 0.077, 0.002, p.round, f)
    for (let j = 0; j < 6; j++) {
      const angle = (j * tau) / 6,
        d = 0.118
      fasten(g, p, coordinate(boss, f, 0.101, Math.cos(angle) * d, Math.sin(angle) * d), f, 0.007)
    }
    g.beam(p.cast, [s * 0.148, 0.635, -0.541], [s * 0.187, 0.598, -0.277], 0.044, 0.046, 0.008)
    formedTube(
      g,
      p.shell,
      [
        [s * 0.183, 0.468, -0.558],
        [s * 0.172, 0.279, -0.331],
        [s * 0.123, 0.226, 0.134],
        [s * 0.069, 0.524, 0.322],
        [s * 0.078, 0.838, 0.361],
      ],
      0.023,
      0.083,
      p.nut,
    )
    formedTube(
      g,
      iron,
      [
        [s * 0.179, 0.497, -0.666],
        [s * 0.122, 0.642, -0.31],
        [s * 0.125, 0.657, -0.156],
        [s * 0.063, 0.788, 0.087],
        [s * 0.065, 0.811, 0.343],
      ],
      0.022,
      0.077,
      p.nut,
    )
    g.beam(bronze, [s * 0.174, 0.318, -0.359], [s * 0.112, 0.662, -0.145], 0.027, 0.028, 0.006)
    g.beam(lead, [s * 0.113, 0.644, -0.137], [s * 0.136, 0.237, -0.069], 0.035, 0.033, 0.007)
    g.beam(p.shell, [s * 0.137, 0.262, -0.065], [s * 0.061, 0.718, 0.32], 0.038, 0.031, 0.006)
    // Hinged diamond foot pegs and a cue strip.
    g.band(lead, [s * 0.114, 0.25, -0.151], -0.035, 0.196, 0.027, 0, 0.007, p.nut, f)
    g.band(black, [s * 0.114, 0.25, -0.151], 0.079, 0.191, 0.034, 0, 0.007, p.nut, f)
    for (let j = 0; j < (p.fine ? 9 : 5); j++) {
      const a = 0.09 + j * (p.fine ? 0.011 : 0.02)
      g.band(
        j === 0 ? p.blade : iron,
        [s * 0.114, 0.25, -0.151],
        a,
        a + 0.006,
        0.038,
        0.03,
        0.001,
        p.nut,
        f,
      )
    }
    cyclone(g, p, s)
    fork(g, p, s)
    g.beam(p.cast, [s * 0.132, 0.546, 0.544], [s * 0.101, 0.632, 0.586], 0.021, 0.018, 0.003)
    g.beam(p.cast, [s * 0.12, 0.719, 0.46], [s * 0.083, 0.77, 0.307], 0.042, 0.03, 0.007)
    g.beam(iron, [s * 0.184, 0.596, -0.288], [s * 0.137, 0.661, -0.208], 0.033, 0.033, 0.006)
    g.beam(lead, [s * 0.185, 0.6, -0.292], [s * 0.166, 0.495, -0.357], 0.028, 0.033, 0.004)
    g.beam(p.cast, [s * 0.188, 0.621, -0.733], [s * 0.265, 0.497, -0.711], 0.035, 0.031, 0.004)
    g.beam(lead, [s * 0.106, 0.796, 0.443], [s * 0.126, 0.838, 0.398], 0.019, 0.02, 0.004)
    g.band(lead, [s * 0.096, 0.642, 0.59], -0.017, 0.017, 0.022, 0, 0.003, p.nut, lateral)
    fasten(g, p, [s * 0.113, 0.642, 0.59], f, 0.009)

    marker(g, p, [s * 0.292, 0.448, -0.933], stern, 0.124, 0.036, stop)
    g.beam(iron, [s * 0.291, 0.467, -0.808], [s * 0.29, 0.449, -0.922], 0.028, 0.034, 0.006)
    if (p.fine) {
      strand(
        g,
        loom,
        bezier(
          hinge,
          [s * 0.131, 0.144, -0.399],
          [s * 0.132, 0.161, -0.176],
          [s * 0.075, 0.244, -0.051],
          18,
        ),
        0.012,
        p.nut,
      )
      strand(
        g,
        loom,
        bezier(
          [s * 0.093, 0.816, 0.349],
          [s * 0.207, 0.816, 0.105],
          [s * 0.142, 0.876, 0.003],
          [s * 0.269, 1.171, 0.17],
          21,
        ),
        0.006,
        8,
      )
    }
  }
  forge(
    g,
    soot,
    [0, 0, 0],
    front,
    [
      [-0.467, 0.122, 0.081, 0, 0.453],
      [-0.37, 0.14, 0.162, 0, 0.416],
      [-0.234, 0.126, 0.17, 0, 0.403],
      [-0.075, 0.114, 0.154, 0, 0.391],
      [0.054, 0.097, 0.113, 0, 0.367],
      [0.154, 0.084, 0.078, 0, 0.343],
    ],
    p.round,
  )
  // Exchangeable under-seat battery with finned side plates.
  for (const s of sides) {
    const f = broadside(s)
    panel(g, lead, [s * 0.153, 0.441, -0.24], f, 0.237, 0.286, 0.066, 0.042, p.detail, 0.009)
    panel(g, black, [s * 0.161, 0.437, -0.24], f, 0.204, 0.245, 0.014, 0.031, p.detail)
    for (let i = 0; i < 8; i++) {
      panel(g, p.cast, [s * 0.177, 0.36 + i * 0.022, -0.24], f, 0.161, 0.01, 0.022, 0.004, 2)
    }
    panel(g, p.blade, [s * 0.183, 0.534, -0.239], f, 0.132, 0.036, 0.029, 0.011, p.detail)
    print(g, soot, [s * 0.183, 0.534, -0.239], f, 'R22', 0.028)
    if (p.fine) {
      scuff(g, [s * 0.183, 0.523, -0.282], [s * 0.183, 0.522, -0.238], f[0], 0.004, 64 + s, iron)
      scuff(g, [s * 0.177, 0.426, -0.304], [s * 0.177, 0.425, -0.217], f[0], 0.004, 82 + s, lead)
    }
    strut(g, p, [s * 0.109, 0.543, -0.31], [s * 0.098, 0.752, -0.381], 0.021, 5)
  }
  forge(
    g,
    p.cast,
    [0, 0, 0],
    front,
    [
      [-0.472, 0.096, 0.022, 0, 0.767],
      [-0.319, 0.176, 0.027, 0, 0.727],
      [-0.159, 0.137, 0.036, 0, 0.712],
      [-0.023, 0.092, 0.027, 0, 0.74],
    ],
    p.round,
  )
  saddle(g, p, 0.803, -0.231, 0.175, 0.233)
  forge(
    g,
    p.shell,
    [0, 0, 0],
    front,
    [
      [-0.054, 0.067, 0.039, 0, 0.717],
      [0.011, 0.123, 0.062, 0, 0.745],
      [0.09, 0.153, 0.072, 0, 0.767],
      [0.163, 0.142, 0.074, 0, 0.776],
      [0.241, 0.109, 0.056, 0, 0.796],
      [0.31, 0.076, 0.038, 0, 0.812],
    ],
    p.round,
  )
  g.band(lead, [0, 0.834, 0.142], -0.016, 0.021, 0.057, 0, 0.007, p.round, vertical)
  g.band(p.cast, [0, 0.834, 0.142], 0.015, 0.034, 0.046, 0, 0.004, p.round, vertical)
  fasten(g, p, [0, 0.868, 0.142], vertical, 0.019, lead)
  // The stays share a lower yoke. Its inspection cover protects the
  // flexible brake line as it passes the crown of the front wheel.
  g.band(lead, [0, 0.702, 0.457], -0.118, 0.118, 0.029, 0, 0.004, p.nut, lateral)
  g.beam(iron, [0, 0.693, 0.44], [0, 0.881, 0.428], 0.071, 0.039, 0.009)
  panel(g, p.flank, [0, 0.733, 0.49], front, 0.187, 0.074, 0.062, 0.014, p.detail)
  panel(g, p.cast, [0, 0.731, 0.497], front, 0.113, 0.035, 0.021, 0.006, p.detail)
  for (const side of sides) fasten(g, p, [side * 0.076, 0.732, 0.49], front, 0.006, iron)
  // Double yoke, high bar with a mechanical gauge, safety cage and two
  // independently replaceable driving lamps.
  for (const y of [0.918, 1.013])
    g.band(iron, [0, y, 0.796 - 0.474 * y], -0.133, 0.133, 0.045, 0, 0.009, p.round, lateral)
  formedTube(
    g,
    bronze,
    [
      [-0.34, 1.171, 0.168],
      [-0.264, 1.171, 0.168],
      [-0.137, 1.096, 0.293],
      [-0.094, 1.026, 0.292],
      [0.094, 1.026, 0.292],
      [0.137, 1.096, 0.293],
      [0.264, 1.171, 0.168],
      [0.34, 1.171, 0.168],
    ],
    0.019,
    0.049,
    p.nut,
  )
  g.pipe(iron, [-0.196, 1.117, 0.24], [0.196, 1.117, 0.24], 0.012, p.nut)
  g.beam(lead, [0, 1.017, 0.282], [0, 1.099, 0.193], 0.043, 0.038, 0.007)
  compass(g, p, [0, 1.084, 0.208])
  for (const s of sides) {
    grip(g, p, s, 1.171, 0.168, 0.423)
    g.band(black, [s * 0.124, 0.892, 0.37], -0.062, 0.072, 0.037, 0, 0.006, p.nut, front)
    marker(g, p, [s * 0.124, 0.892, 0.446], front, 0.068, 0.025, signal, 4)
  }
  mirror(g, p, -1, [-0.244, 1.16, 0.186], [-0.339, 1.243, 0.224])
  g.beam(iron, [0, 0.94, 0.351], [0, 0.94, 0.5], 0.111, 0.086, 0.018)
  for (const i of [0, 1]) {
    const at: V = [0, 0.883 + i * 0.163, 0.492],
      r = i === 0 ? 0.085 : 0.058
    g.band(p.cast, at, -0.112, 0.024, r * 1.106, 0, 0.012, p.round, front)
    projector(g, p, add(at, [0, 0, 0.029]), front, r)
  }
  formedTube(
    g,
    lead,
    [
      [-0.114, 0.781, 0.419],
      [-0.102, 0.808, 0.517],
      [-0.099, 1.112, 0.534],
      [0.098, 1.112, 0.534],
      [0.102, 0.808, 0.517],
      [0.114, 0.781, 0.419],
    ],
    0.011,
    0.041,
    p.nut,
  )
  for (const y of [0.853, 0.913, 0.99, 1.049]) g.pipe(iron, [-0.1, y, 0.561], [0.1, y, 0.561], 0.004, 8)
  for (const s of sides) {
    g.beam(lead, [s * 0.098, 0.828, 0.559], [s * 0.098, 1.084, 0.559], 0.013, 0.02, 0.004)
    for (const y of [0.842, 1.07])
      g.band(iron, [s * 0.098, y, 0.538], -0.019, 0.026, 0.012, 0, 0.002, p.nut, front)
  }
}
