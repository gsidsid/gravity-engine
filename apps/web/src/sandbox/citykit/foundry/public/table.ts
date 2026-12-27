import { metal } from '../../../port/metalwork'
import { add, mul, X, Y, Z, tau, pi, type V, type Axes } from '../../../vessel/geometry'
import { ash, front, salt, pitch, pewter, rubber, sides, up, type Site } from './commons.ts'
import { brass, ivory, label, tint, zinc } from './fabric.ts'
import { bay, blue, clay, gild, iron, ray, vellum, zero } from './orbit.ts'

// The table is open below the reading lip. Setting the chassis back leaves
// knee room at every bearing. The azimuth scale runs clockwise from north.
function azimuth(s: Site) {
  const { g, m, fine, ice, dry, slab } = s,
    n = fine ? 64 : 20
  g.turn(
    slab,
    zero,
    [
      [0.015, 0],
      [0.015, 0.729],
      [0.057, 0.725],
      [0.121, 0.623],
      [0.121, 0],
    ],
    n / 2,
    up,
  )
  g.turn(
    iron,
    zero,
    [
      [0.105, 0],
      [0.105, 0.596],
      [0.177, 0.578],
      [0.231, 0.434],
      [0.633, 0.405],
      [0.746, 0.673],
      [0.746, 0],
    ],
    n / 2,
    up,
  )
  const spokes = dry ? 7 : ice ? 4 : 6
  for (let i = 0; i < spokes; i++) {
    const a = (tau * i) / spokes,
      { p, axes } = bay(a)
    g.beam(m.panel, p(-0.061, 0.121, 0.546), p(0.064, 0.665, 0.476), 0.137, 0.169, fine ? 0.027 : 0)
    g.beam(m.frame, p(0.06, 0.543, 0.49), p(0.09, 0.74, 0.824), 0.109, 0.119)
    if (fine) {
      g.pipe(pewter, p(0.056, 0.604, 0.522), p(0.056, 0.604, 0.576), 0.047, 8)
      g.beam(m.trim, p(-0.042, 0.178, 0.61), p(0.035, 0.52, 0.553), 0.023, 0.047)
      g.box(m.glow, p(0, 0.23, 0.615), [0.044, 0.029, 0.029], 0, axes)
    }
  }
  g.turn(
    pitch,
    zero,
    [
      [0.711, 0],
      [0.711, 0.894],
      [0.735, 1.039],
      [0.789, 1.081],
      [0.821, 1.048],
      [0.821, 0],
    ],
    n,
    up,
  )
  g.band(m.trim, zero, 0.764, 0.798, 1.089, 1.062, 0, n, up)
  g.band(dry ? clay : ice ? salt : blue, zero, 0.814, 0.848, 1.053, 0, 0.011, n, up)
  g.band(m.glass, zero, 0.836, 0.854, 0.827, 0, 0, n, up)
  g.band(m.frame, zero, 0.843, 0.859, 0.924, 0.808, 0, n, up)
  g.band(brass, zero, 0.837, 0.854, 1.031, 1.018, 0, n, up)
  const marks = fine ? 120 : 24
  for (let j = 0; j < marks; j++) {
    const a = (tau * j) / marks,
      major = !fine || j % 5 === 0
    g.beam(
      major ? ivory : pewter,
      ray(a, major ? 0.825 : 0.862, 0.858),
      ray(a, 0.908, 0.858),
      0.009,
      major ? 0.014 : 0.007,
    )
    if (major && fine) {
      const { p, right, out } = bay(a)
      if (j % 15 === 0) {
        const station = ['A0', 'A1', 'A2', 'A3', 'B0', 'B1', 'B2', 'B3']
        label(
          s,
          station[j / 15],
          p(0, 0.848, 0.961),
          0.057,
          ice ? blue : vellum,
          mul(right, -1),
          out,
          0.002,
        )
      } else {
        g.pipe(iron, p(0, 0.843, 0.963), p(0, 0.855, 0.963), 0.023, 8)
        g.pipe(zinc, p(0, 0.85, 0.963), p(0, 0.864, 0.963), 0.013, 6)
      }
    }
  }
  if (!fine) return
  // Bearing readout and drive handles sit proud of the rolled skirt.
  for (const t of sides) {
    const { p, axes } = bay(t * 0.647)
    g.box(iron, p(0, 0.787, 1.07), [0.186, 0.106, 0.064], 0.021, axes)
    g.pipe(rubber, p(0, 0.789, 1.089), p(0, 0.789, 1.146), 0.046, 14)
    g.pipe(brass, p(0, 0.789, 1.141), p(0, 0.789, 1.15), 0.034, 12)
    g.box(pitch, p(0, 0.802, 1.149), [0.008, 0.026, 0.008], 0, axes)
  }
  g.box(rubber, [0, 0.776, 1.066], [0.52, 0.103, 0.087], 0.019)
  g.box(m.glass, [0, 0.776, 1.109], [0.436, 0.082, 0.014])
  label(s, '312', [0, 0.776, 1.116], 0.057, m.signal)
  for (const d of sides)
    for (let i = 0; i < 3; i++)
      g.box(i === 0 ? m.glow : iron, [d * (0.114 + 0.032 * i), 0.775, 1.117], [0.023, 0.041, 0.012])
}

// An inclined, bearing-mounted terrestrial sphere. All three scales have
// independent races and scales. Pins through the poles link the two axles.
function armillary(s: Site) {
  const { g, m, fine } = s
  const n = fine ? 48 : 16,
    c: V = [0, 1.632, 0]
  const tilt = 0.426
  const pole: V = [Math.sin(tilt), Math.cos(tilt), 0],
    east: V = [Math.cos(tilt), -Math.sin(tilt), 0]
  const polar: Axes = [pole, Z, east],
    meridian: Axes = [east, pole, Z]
  const mark = (a: number, r: number, h: number): V =>
    add(c, add(mul(pole, h), add(mul(east, r * Math.sin(a)), mul(Z, r * Math.cos(a)))))
  g.turn(
    iron,
    zero,
    [
      [0.842, 0],
      [0.842, 0.367],
      [0.887, 0.301],
      [0.898, 0.116],
      [0.993, 0.112],
      [0.993, 0],
    ],
    n / 2,
    up,
  )
  g.band(brass, c, -0.041, 0.041, 0.718, 0.659, fine ? 0.011 : 0, n, front)
  g.band(blue, c, -0.017, 0.017, 0.724, 0.704, 0, n, front)
  g.band(zinc, c, -0.023, 0.023, 0.635, 0.579, fine ? 0.008 : 0, n, meridian)
  g.band(gild, c, -0.067, 0.067, 0.609, 0.563, 0, n, polar)
  g.band(blue, c, -0.037, 0.037, 0.617, 0.594, 0, n, polar)
  g.pipe(pitch, mark(0, 0, -0.74), mark(0, 0, 0.741), 0.03, n / 2)
  for (const t of sides) {
    g.pipe(gild, mark(0, 0, t * 0.549), mark(0, 0, t * 0.649), 0.079, n / 2)
    g.pipe(m.trim, mark(0, 0, t * 0.699), mark(0, 0, t * 0.778), 0.055, n / 2, 0.034)
    g.pipe(iron, mark((t * pi) / 2, 0.542, 0), mark((t * pi) / 2, 0.734, 0), 0.041, n / 2)
    g.pipe(gild, mark(0, t * 0.548, 0), mark(0, t * 0.658, 0), 0.047, n / 2)
  }
  const count = fine ? 23 : 9
  const bins: Array<[number, number]> = []
  for (let j = 0; j <= count; j++) {
    const a = (j * pi) / count
    bins.push([-0.409 * Math.cos(a), j > 0 && j < count ? 0.409 * Math.sin(a) : 0])
  }
  if (!fine) g.turn(m.glass, c, bins, n, polar)
  else {
    g.turn(m.glass, c, bins.slice(0, 2), n, polar)
    g.turn(m.glass, c, bins.slice(-2), n, polar)
  }
  if (!fine) return
  // Brass isobars and broken landmass silhouettes are locked to the sphere
  // by sampling the same latitudes and longitudes as the optical shell.
  const terrain = [salt, ash, metal.grit(0x889283), metal.enamel(0x4e6058)]
  const sphere = (u: number, v: number, h: number) =>
    mark((u * tau) / n, h * Math.sin((v * pi) / count), -h * Math.cos((v * pi) / count))
  for (let j = 1; j < count - 1; j++) {
    for (let k = 0; k < n; k++) {
      const x = (k * tau) / n,
        y = (j * pi) / count
      const z =
        Math.sin(3 * x + y * 1.4) +
        Math.cos(8 * y + Math.sin(x * 2)) +
        0.66 * Math.cos(7 * x + 7 * y) +
        0.48 * Math.sin(x * 15 - 8 * y)

      const f = (i: number, l: number) => sphere(k + i, j + l, 0.409)
      const mid = sphere(k + 0.5, j + 0.5, 0.412)
      const ps = [f(0, 0), f(1, 0), f(1, 1), f(0, 1)]
      g.face(
        ps,
        z < 0.549 ? m.glass : terrain[Math.min(3, Math.floor(z))],
        add(mid, mul(c, -1)),
        ps.map((p) => mul(add(p, mul(c, -1)), 1 / 0.409)),
      )
    }
  }
  for (let j = 3; j <= 20; j += 4) {
    const a = (j * pi) / count,
      h = -0.409 * Math.cos(a),
      r = 0.409 * Math.sin(a)
    g.band(gild, c, h - 0.004, h + 0.004, r + 0.006, r - 0.013, 0, n, polar)
  }
  for (let j = 0; j < 48; j++) {
    const a = (tau * j) / 48
    const z = j % 4 === 0 ? 0.046 : 0.023
    g.beam(j % 4 ? brass : ivory, mark(a, 0.619, -z), mark(a, 0.619, z), 0.011, 0.014)
    const p = (r: number): V => add(c, [r * Math.sin(a), r * Math.cos(a), 0.043])
    g.beam(j % 4 ? pitch : m.signal, p(j % 4 ? 0.681 : 0.672), p(0.703), 0.011, 0.009)
  }
}

// Ice keeps the route-relief bed below the clearance of a two-rail line
// scanner. Every ridge is an actual height field, including the cut ends.
function terrain(s: Site) {
  const { g, m, fine } = s,
    n = fine ? 39 : 12
  g.box(iron, [0, 0.873, 0], [1.084, 0.066, 1.051], fine ? 0.028 : 0)
  const snow = [m.glass, blue, m.inlay, zinc, pewter, salt, m.panel, ivory]
  const cell = (i: number, j: number): V => {
    const u = i / n - 0.5,
      v = j / n - 0.5
    const ridge = Math.max(0, 1 - Math.abs(u + 0.134 * Math.cos(8 * v)) * 4.9)
    const spur = Math.max(0, 1 - Math.abs(0.28 + v - 0.97 * u) * 5.67)
    const h =
      0.286 * ridge * (0.69 + 0.24 * Math.cos(12 * v)) +
      0.161 * spur +
      0.025 * Math.sin(23 * u - 5 * v) +
      0.018 * Math.cos(v * 41 + 12 * u)
    return [u, 0.927 + Math.max(0.013, h), v]
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const p = cell(i, j),
        q = cell(i + 1, j),
        r = cell(i + 1, j + 1),
        t = cell(i, j + 1)
      const tone = snow[Math.min(7, Math.floor(((p[1] + q[1] + r[1] + t[1]) * 0.25 - 0.928) * 24))]
      g.face([p, q, r], tone, Y)
      g.face([p, r, t], tone, Y)
    }
  for (const t of sides) {
    for (let i = 0; i < n; i++) {
      const edge = (p: V, q: V, out: V) =>
        g.face([p, q, [q[0], 0.894, q[2]], [p[0], 0.894, p[2]]], m.inlay, out)
      const k = t < 0 ? 0 : n
      edge(cell(i, k), cell(i + 1, k), mul(Z, t))
      edge(cell(k, i), cell(k, i + 1), mul(X, t))
    }
    g.pipe(zinc, [t * 0.557, 0.968, -0.474], [t * 0.557, 0.968, 0.484], 0.026, fine ? 12 : 7)
    for (const d of sides)
      g.box(m.frame, [t * 0.557, 0.903, d * 0.465], [0.081, 0.193, 0.088], fine ? 0.018 : 0)
    g.box(m.panel, [t * 0.558, 0.98, -0.166], [0.12, 0.114, 0.263], fine ? 0.021 : 0)
    g.beam(iron, [t * 0.561, 1.012, -0.171], [t * 0.482, 1.473, -0.19], 0.091, 0.091)
  }
  g.box(blue, [0, 1.459, -0.19], [1.078, 0.096, 0.148], fine ? 0.022 : 0)
  g.box(m.signal, [0, 1.406, -0.19], [0.904, 0.029, 0.091])
  g.box(m.panel, [0.113, 1.454, -0.192], [0.302, 0.142, 0.199], fine ? 0.03 : 0)
  g.band(m.glass, [0.116, 1.387, -0.192], -0.059, 0.017, 0.076, 0, 0.009, fine ? 16 : 7, up)
  if (fine) {
    for (let k = 0; k < 14; k++)
      g.box(pewter, [0.113 + (k - 6.5) * 0.017, 1.523, -0.192], [0.009, 0.014, 0.101])
    g.box(m.glow, [0.113, 1.459, -0.091], [0.129, 0.021, 0.017])
  }
}

// The dust archive displays direction frequency with replaceable, rolled
// sheet-brass petals. A taller leaf records more hours of wind in that sector.
function windRose(s: Site) {
  const { g, m, fine } = s,
    n = fine ? 36 : 12
  g.turn(
    clay,
    zero,
    [
      [0.841, 0],
      [0.841, 0.622],
      [0.882, 0.624],
      [0.941, 0.514],
      [0.941, 0],
    ],
    n,
    up,
  )
  g.band(iron, zero, 0.913, 0.966, 0.389, 0, 0, n, up)
  g.band(blue, zero, 0.936, 1.749, 0.094, 0, 0, n, up)
  g.band(gild, zero, 1.607, 1.678, 0.147, 0, 0.014, n, up)
  const count = 16
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count,
      h = 0.179 + 0.107 * (1 + Math.sin(2 * a + 0.4)) + 0.187 * (1 + Math.cos(a * 3 - 1))
    const leaf = tint(i % 4 ? brass : gild, (-i % 7) * 5)
    const v = (u: number, d: number, t: number): V => {
      const r = 0.277 + 0.329 * u + 0.063 * Math.sin(pi * u)
      return ray(a + u * 0.183 + t * (0.118 + 0.048 * u), r, 0.923 + h * Math.pow(u, 1.48) + d * 0.009)
    }
    const num = fine ? 9 : 3
    for (let j = 0; j < num; j++) {
      const u = j / num,
        r = (j + 1) / num
      for (const d of sides) {
        const normal = add(mul(Y, d), ray(a, -d * 2, 0))
        g.face([v(u, d, -1), v(r, d, -1), v(r, d, 1), v(u, d, 1)], leaf, normal)
        g.face([v(u, -1, d), v(r, -1, d), v(r, 1, d), v(u, 1, d)], iron, ray(a + d * pi * 0.5, 1, 0))
      }
    }
    g.face([v(1, -1, -1), v(1, -1, 1), v(1, 1, 1), v(1, 1, -1)], m.trim, ray(a, 1, 0))
    if (fine) g.pipe(iron, ray(a, 0.342, 0.896), v(0.221, 0, 0), 0.018, 7)
  }
  const a = -0.968,
    tip = ray(a, 0.374, 1.714)
  g.pipe(gild, ray(a, -0.269, 1.721), tip, 0.028, 10)
  g.pipe(m.accent, tip, ray(a, 0.527, 1.711), 0.073, 11, 0.002)
  g.box(iron, ray(a, -0.297, 1.72), [0.038, 0.208, 0.137], fine ? 0.012 : 0, bay(a).axes)
  g.band(m.signal, zero, 1.728, 1.79, 0.078, 0, 0.014, 12, up)
}

export function instrument(s: Site) {
  azimuth(s)
  if (s.dry) windRose(s)
  else if (s.ice) terrain(s)
  else armillary(s)
}
