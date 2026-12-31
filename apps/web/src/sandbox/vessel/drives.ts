import { type HullShape, profile, mix, ramp } from './shape'
import { type Skin, skin, pressure, region, outward, trace } from './skin'
import { flightPaint as p } from './finish'
import { type Shell, type V, add, mul, roll, tau, pi, along, type Coating } from './geometry'

import { drives } from '../thrusters/layout'
export { drives } from '../thrusters/layout'

// Each throat shares its local origin and nominal bore with the exhaust shader.
function nozzle(g: Shell, at: V, r: number) {
  const pos = (x: number, a: number, radius: number) =>
    add(at, [x * r, Math.cos(a) * radius * r, Math.sin(a) * radius * r])
  const profile = (q: [number, number][]) => q.map(([x, y]): [number, number] => [x * r, y * r])
  g.turn(
    p.tungsten,
    at,
    profile([
      [0, 1],
      [0, 1.09],
      [0.12, 1.18],
      [0.86, 1.22],
      [1.42, 1.05],
      [1.42, 0.82],
      [0.52, 0.82],
      [0, 1],
    ]),
    40,
  )
  g.turn(
    p.nozzleCarbon,
    at,
    profile([
      [0.12, 0.916],
      [0.14, 0.95],
      [1.32, 0.88],
      [1.32, 0.19],
      [0.91, 0.19],
      [0.63, 0.51],
      [0.12, 0.916],
    ]),
    40,
  )
  for (const [a, b, out, inner, m] of [
    [0.012, 0.094, 1.125, 1, p.nickel],
    [0.19, 0.25, 1.196, 1.17, p.steel],
    [0.55, 0.64, 1.237, 1.15, p.steel],
    // Stagger the annular cooling channels down to a recessed throat.
    // At idle only their actual metal and carbon catches the environment.
    [0.075, 0.14, 0.986, 0.922, p.nozzleLip],
    [0.18, 0.24, 0.95, 0.826, p.nozzleLiner],
    [0.32, 0.39, 0.81, 0.708, p.nozzleLiner],
    [0.54, 0.6, 0.61, 0.482, p.nozzleLip],
    [0.89, 0.96, 0.29, 0, p.nozzleCarbon],
  ] as const)
    g.band(m, at, a * r, b * r, out * r, inner * r, 0.012 * r, 40)
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16
    g.turn(
      i % 4 ? p.graphite : p.steel,
      at,
      profile([
        [0.135, 1.15],
        [0.25, 1.23],
        [0.84, 1.31],
        [1.28, 1.22],
        [1.28, 1.05],
        [0.135, 1.05],
      ]),
      3,
      undefined,
      a - 0.167,
      a + 0.167,
    )
    g.box(i % 2 ? p.steel : p.copper, pos(0.75, a, 1.298), mul([0.51, 0.04, 0.078], r), 0, roll(a))
    g.box(p.nozzleLip, pos(0.296, a, 0.739), mul([0.085, 0.22, 0.047], r), 0, roll(a))
  }
}

const shroud = profile([
  { x: -10.035, center: 0, width: 3.079, height: 3.107, curvature: 2 },
  { x: -9.42, center: 0, width: 3.569, height: 3.35, curvature: 2.082 },
  { x: -9.045, center: 0, width: 3.846, height: 3.507, curvature: 2.137 },
  { x: -7.388, center: 0.017, width: 4.2, height: 3.951, curvature: 2.327 },
  { x: -5.73, center: 0.017, width: 4.011, height: 3.816, curvature: 2.45 },
  { x: -3.876, center: 0.056, width: 3.544, height: 3.38, curvature: 2.32 },
  { x: -1.49, center: 0.103, width: 2.788, height: 2.72, curvature: 2.083 },
  { x: 1.647, center: 0.097, width: 2.164, height: 1.749, curvature: 2.27 },
  { x: 4.365, center: 0.088, width: 1.357, height: 1.371, curvature: 2.46 },
  { x: 6.317, center: 0.114, width: 0.81, height: 0.749, curvature: 2.343 },
])

function shoulder(g: Shell, s: number, shape: HullShape) {
  const body = pressure(
    (x) => {
      const b = shroud(x)
      const taper = ramp(-5.119, -1.93, x)
      b.width *= 1 + (shape.fairingWidth - 1) * taper
      b.height *= 1 + (shape.crown - 1) * taper
      return b
    },
    s,
    (x) => 4.55 - 0.137 * ramp(-8.554, -5.616, x) - 2.957 * ramp(-5.316, 7.843, x),
  )
  const az = [-pi * 0.5, -0.711, 0.121, 0.478, 0.842, 1.238, 1.43, 1.746, 2.121, 2.562, pi, pi * 1.5]
  for (let i = 1; i < az.length; i++) {
    const a = az[i - 1],
      b = az[i],
      n = outward(s, (a + b) * 0.5),
      k = Math.ceil((b - a) * 10)
    const bare = a >= 1.746
    const inner = a < 0 || a > pi
    const paint = (m: Coating) => (bare ? p.shield : inner ? p.darkTile : m)
    const piece = (m: Coating, x: number, y: number, j: number, seam = true) => {
      // Sweep each gap with the same changing azimuth as the skin.
      const station = (l: number, t: number) =>
        l + (1.164 * Math.cos(t) - 0.493) * ramp(-9.42, -5.88, l) * ramp(5.61, 1.14, l)
      const d: Skin = (u, v, r) => {
        const t = mix(a, b, v)
        return body(mix(station(x, t), station(y, t), u), t, r)
      }
      skin(g, m, d, n, j, k, { seam })
      return d
    }
    piece(p.steel, -10.035, -9.87, 3)
    piece(p.carbon, -9.87, -9.68, 2, false)
    piece(p.nickel, -9.68, -9.622, 1, false)
    const ring = piece(p.darkTile, -9.622, -8.719, 4)
    if (i === 4 || i === 5) {
      skin(g, p.graphite, region(ring, [0.147, 0.832, 0.047, 0.949]), n, 3, 6, { depth: 0.023 })
      for (let j = 0; j < 5; j++) {
        const t = 0.08 + 0.173 * j
        trace(g, p.tungsten, (u) => ring(mix(0.182, 0.783, u), t + 0.12 * u, 0.047), 0.048, 5)
        trace(g, p.nickel, (u) => ring(mix(0.267, 0.698, u), t + 0.12 * u, 0.094), 0.013, 3)
      }
    }
    piece(paint(i === 4 ? p.vermilion : p.zinc), -8.719, -8.577, 2, false)
    piece(paint(i === 3 ? p.grey : p.tile), -8.577, -7.514, 4)
    if (i === 4 || i === 5) {
      const panel = region(body, [-7.514, -5.448, a, b])
      // Vent follows the changing surface, with mechanically separate vanes.
      skin(g, p.graphite, panel, n, 9, k, { depth: 0.025 })
      for (let j = 0; j < 9; j++) {
        const u = 0.049 + 0.104 * j
        const vane: Skin = (h, t) =>
          panel(u + h * 0.067 + 0.019 * t, 0.018 + 0.964 * t, 0.126 - 0.085 * h)
        skin(g, j === 7 ? p.zinc : p.tungsten, vane, n, 2, 4)
        trace(g, p.nickel, (t) => vane(0, t), 0.012, 4)
      }
    }
    piece(i === 4 || i === 5 ? p.graphite : paint(i === 6 ? p.zinc : p.tile), -7.514, -5.448, 7)
    const shoulder = piece(
      paint(i === 3 || i === 4 ? p.ice : i === 5 ? p.grey : p.tile),
      -5.448,
      -3.167,
      8,
    )
    if (i === 4 || i === 5) {
      skin(g, p.graphite, region(shoulder, [0.103, 0.852, 0.151, 0.862]), n, 8, 6, { depth: 0.037 })
      skin(g, i === 5 ? p.zinc : p.grey, region(shoulder, [0.123, 0.833, 0.166, 0.843]), n, 8, 6, {
        depth: 0.049,
        seam: true,
      })
      for (const u of [0.167, 0.781]) {
        trace(g, p.steel, (v) => shoulder(u, mix(0.193, 0.815, v), 0.067), 0.014, 7)
        for (const v of [0.194, 0.812]) {
          const axis = outward(s, mix(a, b, v))
          const at = shoulder(u, v, 0.069)
          g.pipe(p.shadow, at, add(at, mul(axis, 0.014)), 0.051, 8)
          g.pipe(p.steel, at, add(at, mul(axis, 0.019)), 0.022, 6)
        }
      }
      if (i === 5) {
        const ring = shoulder(0.482, 0.504, 0.049)
        const normal = outward(s, (a + b) * 0.5)
        const facing = along([0, 0, 0], normal)
        g.band(p.carbon, ring, -0.097, 0.061, 0.245, 0, 0.017, 28, facing)
        g.band(p.zinc, ring, 0.056, 0.091, 0.236, 0.171, 0.008, 28, facing)
        g.band(p.rubber, ring, 0.057, 0.083, 0.151, 0, 0.011, 24, facing)
        g.band(p.polished, ring, 0.077, 0.088, 0.134, 0.113, 0.002, 24, facing)
        trace(
          g,
          p.bronze,
          (u) => add(add(ring, mul(facing[1], (2 * u - 1) * 0.131)), mul(normal, 0.098)),
          0.027,
          3,
        )
      }
    }
    const sash = piece(
      paint(i === 5 ? p.graphite : i === 6 ? p.vermilion : i === 7 ? p.darkTile : p.tile),
      -3.167,
      0.827,
      11,
    )
    if (i === 5) {
      skin(g, p.graphite, region(sash, [0.062, 0.939, 0.217, 0.735]), n, 11, 3, { depth: 0.064 })
      trace(g, p.steel, (u) => sash(mix(0.083, 0.916, u), 0.241, 0.079), 0.019, 13)
      trace(g, p.lamp, (u) => sash(mix(0.244, 0.576, u), 0.426, 0.079), 0.024, 8, 6, 'exposed')
    }
    piece(paint(i === 5 ? p.graphite : p.ice), 0.827, 3.121, 7)
    piece(paint(p.tile), 3.121, 6.317, 9)
    skin(
      g,
      p.shadow,
      (u, v) => {
        const q = body(-10.035, mix(a, b, v))
        return [q[0], q[1] * u, mix(s * 4.55, q[2], u)]
      },
      [-1, 0, 0],
      1,
      k,
    )
  }
}

// A concentric nickel channel sits between the segmented petals and the
// cooling jacket. Feed lines and pressure tap positions vary by side.
function chamber(g: Shell, s: number) {
  const center: V = [0, 0, 4.55 * s]
  g.band(p.tungsten, center, -10.79, -9.94, 1.449, 1.173, 0.063, 40)
  g.band(p.foil, center, -10.524, -10.241, 1.475, 1.41, 0.022, 40)
  for (const [x, m] of [
    [-10.642, p.polished],
    [-10.583, p.steel],
    [-10.211, p.copper],
    [-10.141, p.nickel],
  ] as const)
    g.band(m, center, x, x + 0.045, 1.509, 1.398, 0.016, 40)
  for (let i = 0; i < 9; i++) {
    const t = ((i + 0.213 * s) * tau) / 9
    const anchor = (x: number, r: number) => add(center, [x, Math.cos(t) * r, Math.sin(t) * r])
    g.pipe(i === 3 ? p.copper : p.steel, anchor(-10.788, 1.408), anchor(-10.009, 1.517), 0.066, 7)
    g.pipe(p.graphite, anchor(-10.177, 1.493), anchor(-10.067, 1.509), 0.087, 6)
  }
}

function feeds(g: Shell, s: number) {
  for (let i = 0; i < 3; i++) {
    const run = (u: number): V => [
      -9.092 - 1.074 * Math.sin(u * pi) - 0.318 * u,
      0.527 + 0.148 * i + 0.28 * Math.sin(u * pi),
      s * (0.518 + 2.683 * u),
    ]
    trace(g, i === 0 ? p.copper : i === 1 ? p.steel : p.tungsten, run, 0.082, 21, 8)
    for (const t of [0.29, 0.744]) {
      trace(g, p.graphite, (u) => run(t + u * 0.045), 0.114, 2)
      trace(g, p.nickel, (u) => run(t + u * 0.011), 0.118, 1)
    }
    if (i === 2)
      trace(
        g,
        p.copper,
        (u) => add(run(u), [0.105 * Math.sin(13 * tau * u), 0.115 * Math.cos(13 * tau * u), 0]),
        0.017,
        91,
        5,
      )
  }
}

export function engines(g: Shell, shape: HullShape) {
  for (const [at, r] of drives) nozzle(g, at, r)
  for (const s of [-1, 1]) {
    shoulder(g, s, shape)
    chamber(g, s)
    if (shape.manifold) feeds(g, s)
  }
}
