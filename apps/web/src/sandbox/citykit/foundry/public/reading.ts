import { formedTube, metal } from '../../../port/metalwork'
import { add, mul, Y, tau, type V } from '../../../vessel/geometry'
import { type Site, ash, rubber, salt, cedar, sides, up, front, pewter } from './commons.ts'
import { tint, brass, label, zinc, screw } from './fabric.ts'
import { type Bay, blue, clay, iron, vellum, gild } from './orbit.ts'

const paper = metal.grit(0xd9d1ba)
const binding = metal.cord(0x734431)

// Bent paper under spring hold-downs. The ink paths share the sampled
// cross-section of the paper and stop at the dog-ear margins.
function atlas(s: Site, at: Bay, d: number) {
  const { g, m, fine } = s
  const { p, axes } = at
  const a = -d * 0.121,
    b = 3.633
  g.box(binding, p(a, 0.839, b), [0.536, 0.022, 0.331], fine ? 0.006 : 0, axes)
  for (const t of sides) {
    const q = (x: number, y: number, z: number) => p(a + t * x, 0.842 + y, b + z)
    const paperAt = (x: number, z: number, h = 0) =>
      q(x, 0.024 + 0.027 * Math.sin(x * 11.65 + 0.161) + h, z)
    g.box(vellum, q(0.131, 0.014, 0), [0.252, 0.031, 0.311], 0, axes)
    const n = fine ? 10 : 2
    for (let i = 0; i < n; i++) {
      const u = 0.006 + (i * 0.25) / n,
        v = 0.006 + ((i + 1) * 0.25) / n
      const end = (x: number, z: number) => paperAt(x, z)
      g.face([end(u, -0.151), end(v, -0.151), end(v, 0.151), end(u, 0.151)], paper, Y)
      for (const k of sides)
        g.face(
          [q(u, 0.018, k * 0.151), q(v, 0.018, k * 0.151), end(v, k * 0.151), end(u, k * 0.151)],
          vellum,
          mul(at.into, k),
        )
      if (!fine) continue
      for (let j = 0; j < 12; j++) {
        const z = -0.122 + j * 0.021
        if (i === 0 || i === 9 || (j % 5 === 4 && i > 6)) continue
        const r = t < 0 && j > 3 && j < 9
        const trace = (x: number) => (r ? 0.009 * Math.sin(51 * x + 1.1 * j) : 0)
        g.face(
          [
            paperAt(u, z + trace(u), 0.001),
            paperAt(v, z + trace(v), 0.001),
            paperAt(v, z + trace(v) + 0.004, 0.001),
            paperAt(u, z + trace(u) + 0.004, 0.001),
          ],
          r ? m.inlay : j > 9 ? binding : pewter,
          Y,
        )
      }
    }
    if (fine)
      for (const k of sides)
        g.box(tint(vellum, -26), q(0.128, 0.009 + k * 0.006, 0.155), [0.212, 0.002, 0.003], 0, axes)
  }
  g.box(gild, p(a, 0.86, b - 0.014), [0.018, 0.027, 0.331], 0, axes)
  g.box(m.accent, p(a + 0.052, 0.856, b - 0.151), [0.023, 0.008, 0.106], 0, axes)
}

function lamp(s: Site, at: Bay, d: number) {
  const { g, m, fine, w } = s
  const p = (x: number, y: number, r: number) => at.p(d * x, y, r)
  const q = p(-0.469, 0.826, 3.95)
  g.band(iron, q, -0.013, 0.043, 0.103, 0, 0.008, fine ? 12 : 7, up)
  const a = p(-0.469, 0.854, 3.95),
    b = p(-0.562, 1.267, 4.039),
    c = p(-0.203, 1.466, 3.731)
  g.beam(m.trim, a, b, 0.046, 0.042)
  g.beam(m.trim, b, c, 0.049, 0.037)
  for (const u of [a, b, c])
    g.pipe(blue, add(u, mul(at.right, -0.045)), add(u, mul(at.right, 0.043)), 0.04, fine ? 10 : 6)
  if (fine) {
    g.beam(iron, p(-0.438, 0.85, 3.944), p(-0.528, 1.239, 4.033), 0.017, 0.028)
    g.beam(zinc, p(-0.516, 1.242, 4.029), p(-0.174, 1.443, 3.738), 0.012, 0.016)
    for (const u of [a, b, c])
      g.pipe(brass, add(u, mul(at.right, -0.056)), add(u, mul(at.right, 0.058)), 0.019, 6)
    formedTube(
      g,
      rubber,
      [p(-0.453, 0.848, 3.969), p(-0.611, 1.275, 4.021), p(-0.445, 1.38, 3.941), c],
      0.009,
      0.061,
      7,
    )
  }
  g.turn(
    s.ice ? salt : blue,
    c,
    [
      [-0.157, 0.143],
      [-0.157, 0.173],
      [-0.126, 0.173],
      [-0.042, 0.088],
      [-0.013, 0.062],
      [-0.013, 0],
    ],
    fine ? 18 : 8,
    up,
  )
  g.band(m.glow, c, -0.162, -0.149, 0.153, 0, 0, fine ? 15 : 7, up)
  g.band(gild, c, -0.13, -0.117, 0.176, 0.151, 0, fine ? 15 : 7, up)
  w.lamp(add(c, [0, -0.184, 0]), m.glow[0], 0.51, -1.21)
}

function cup(s: Site, at: Bay, d: number) {
  const { g, m, fine } = s
  const p = (dx: number, y: number) => at.p(d * (0.424 + dx), 0.831 + y, 3.71)
  const o = p(0, 0),
    n = fine ? 16 : 7
  g.band(m.inlay, o, -0.006, 0.011, 0.107, 0, 0.003, n, up)
  g.turn(
    s.dry ? salt : m.panel,
    o,
    [
      [0.006, 0],
      [0.006, 0.052],
      [0.031, 0.065],
      [0.148, 0.072],
      [0.158, 0.069],
      [0.158, 0.064],
      [0.149, 0.063],
      [0.047, 0.058],
    ],
    n,
    up,
  )
  g.band(gild, o, 0.142, 0.151, 0.074, 0.067, 0, n, up)
  g.band(coffee, o, 0.105, 0.122, 0.064, 0, 0, n, up)
  formedTube(
    g,
    s.dry ? salt : m.panel,
    [p(0.055, 0.052), p(0.115, 0.043), p(0.127, 0.116), p(0.056, 0.139)],
    0.011,
    0.023,
    fine ? 9 : 6,
  )
}
const coffee = metal.enamel(0x35251f)

function stool(s: Site, at: Bay) {
  const { g, m, fine, seat, slab } = s
  const a = at.p(0.084, 0, 2.921)
  g.turn(
    slab,
    a,
    [
      [0.016, 0],
      [0.016, 0.275],
      [0.048, 0.243],
      [0.076, 0.163],
      [0.076, 0],
    ],
    fine ? 16 : 8,
    up,
  )
  g.pipe(iron, add(a, [0, 0.065, 0]), add(a, [0, 0.423, 0]), 0.078, fine ? 12 : 7, 0.061)
  g.band(m.trim, a, 0.203, 0.234, 0.085, 0, 0, fine ? 10 : 6, up)
  g.band(m.frame, a, 0.384, 0.443, 0.257, 0, 0.017, fine ? 17 : 8, up)
  g.turn(
    seat,
    a,
    [
      [0.429, 0],
      [0.429, 0.25],
      [0.452, 0.265],
      [0.474, 0.253],
      [0.491, 0.194],
      [0.485, 0],
    ],
    fine ? 23 : 8,
    up,
  )
  if (fine) {
    g.band(m.trim, a, 0.435, 0.448, 0.261, 0.225, 0, 20, up)
    g.pipe(iron, at.p(0.084, 0.356, 2.925), at.p(0.338, 0.351, 2.885), 0.015, 8)
    g.box(m.accent, at.p(0.321, 0.349, 2.883), [0.093, 0.029, 0.056], 0.009, at.axes)
  }
}

export function reader(s: Site, at: Bay, d: number) {
  const { g, m, fine, seat } = s
  const { p, axes, right } = at
  for (const t of sides) {
    g.beam(m.frame, p(t * 0.546, 0.364, 4.214), p(t * 0.546, 0.784, 3.482), 0.092, 0.084)
    g.box(m.frame, p(t * 0.539, 0.761, 3.749), [0.105, 0.069, 0.787], 0, axes)
  }
  g.box(m.frame, p(0, 0.779, 3.776), [1.304, 0.054, 0.874], fine ? 0.017 : 0, axes)
  g.box(s.ice ? m.panel : seat, p(0, 0.808, 3.771), [1.313, 0.047, 0.871], fine ? 0.015 : 0, axes)
  g.box(gild, p(0, 0.787, 3.334), [1.284, 0.027, 0.017], 0, axes)
  g.box(blue, p(0, 1.583, 4.179), [1.328, 1.35, 0.167], fine ? 0.052 : 0, axes)
  g.box(s.ice ? m.glass : board, p(0, 1.565, 4.074), [1.243, 1.236, 0.066], 0, axes)
  label(s, d > 0 ? 'AIR' : 'T3', p(0.194, 1.993, 4.041), 0.139, vellum, right)
  for (let i = 0; i < 4; i++) {
    const u = (i % 2) * 0.414 - 0.089,
      h = 1.301 + Math.floor(i * 0.5) * 0.367
    g.box(i === 0 ? m.inlay : paper, p(u, h, 4.035), [0.332, 0.317, 0.019], 0, axes)
    g.box(brass, p(u, h + 0.145, 4.021), [0.109, 0.048, 0.027], 0, axes)
    if (fine) {
      for (let j = 0; j < 6; j++) {
        const l = 0.137 + 0.084 * Math.cos(j * 13.124 + i)
        g.box(
          i ? pewter : gild,
          p(u - 0.123 + l * 0.5, h + 0.054 - j * 0.029, 4.026),
          [l, 0.009, 0.008],
          0,
          axes,
        )
      }
    }
  }
  if (d > 0) stool(s, at)
  atlas(s, at, d)
  lamp(s, at, d)
  cup(s, at, d)
}

const board = metal.grit(0x595045)

function dial(s: Site, x: number, y: number, z: number, r: number, phase: number) {
  const { g, m, fine } = s
  const c: V = [x, y, z],
    n = fine ? 32 : 12
  g.band(rubber, c, -0.063, 0.062, r, 0, 0.018, n, front)
  g.band(m.trim, c, 0.035, 0.087, r * 0.976, r * 0.84, 0.008, n, front)
  g.band(s.ice ? m.glass : blue, c, 0.06, 0.081, r * 0.866, 0, 0, n, front)
  const marks = fine ? 48 : 12
  for (let i = 0; i < marks; i++) {
    const a = (i * tau) / marks
    const p = (u: number): V => [x + Math.sin(a) * r * u, y + Math.cos(a) * r * u, z + 0.083]
    g.beam(
      i % 4 ? pewter : vellum,
      p(i % 4 ? 0.704 : 0.594),
      p(0.766),
      r * (i % 4 ? 0.016 : 0.034),
      0.006,
    )
  }
  const q = (u: number, h: number, a = phase): V => [
    x + Math.sin(a) * r * u,
    y + Math.cos(a) * r * u,
    z + h,
  ]
  g.beam(m.accent, q(-0.198, 0.094), q(0.721, 0.094), r * 0.044, 0.023)
  g.beam(m.signal, q(-0.149, 0.088, phase - 0.58), q(0.499, 0.088, phase - 0.58), r * 0.034, 0.013)
  g.band(gild, c, 0.074, 0.128, r * 0.122, 0, 0.005, 9, front)
}

export function recorder(s: Site) {
  const { g, m, fine } = s
  g.box(iron, [0, 1.195, -4.118], [1.37, 2.092, 0.24], fine ? 0.039 : 0)
  g.box(m.panel, [0, 1.217, -3.987], [1.314, 1.944, 0.116], fine ? 0.036 : 0)
  g.box(m.frame, [0, 1.617, -3.907], [1.223, 1.03, 0.126], fine ? 0.057 : 0)
  g.box(iron, [0, 0.719, -3.884], [1.231, 0.734, 0.182], fine ? 0.034 : 0)
  dial(s, -0.164, 1.609, -3.842, 0.388, -0.621)
  for (const j of sides) dial(s, 0.385, 1.615 + j * 0.19, -3.849, 0.171, j * 1.118)
  g.box(cedar, [0, 0.423, -3.816], [1.306, 0.079, 0.447], fine ? 0.021 : 0)
  for (const d of sides)
    g.pipe(zinc, [d * 0.508, 0.482, -3.723], [d * 0.508, 1.011, -3.723], 0.086, fine ? 14 : 7)
  g.box(vellum, [0, 0.752, -3.69], [0.957, 0.48, 0.106])
  g.box(blue, [0, 1.053, -3.769], [1.232, 0.151, 0.158], fine ? 0.025 : 0)
  label(s, 'T3', [0, 1.057, -3.69], 0.086, m.glow)
  const n = fine ? 42 : 8
  for (const d of sides) {
    const p = (i: number): V => {
      const t = i / n
      return [
        t * 0.866 - 0.433,
        0.75 + d * 0.083 + 0.063 * Math.sin(13 * t + d) + 0.024 * Math.cos(31 * t * d + 2),
        -3.635,
      ]
    }
    for (let i = 1; i <= n; i++)
      g.beam(d === 1 ? clay : blue, p(i - 1), p(i), 0.008, 0.006 + i * 0.00001)
  }
  if (!fine) return
  for (const d of sides) {
    g.pipe(brass, [d * 0.508, 0.945, -3.723], [d * 0.508, 1.023, -3.723], 0.092, 14)
    for (const t of sides) screw(s, [d * 0.557, 1.607 + t * 0.438, -3.844], 0.021)
    for (let i = 0; i < 4; i++)
      g.box(gild, [d * (0.27 + i * 0.061), 1.054, -3.69], [0.036, 0.037, 0.016])
    g.pipe(m.trim, [d * 0.488, 1.027, -3.719], [d * 0.324, 0.734 + d * 0.053, -3.601], 0.023, 8)
    g.pipe(
      m.frame,
      [d * 0.324, 0.735 + d * 0.053, -3.584],
      [d * 0.324, 0.735 + d * 0.053, -3.652],
      0.019,
      8,
    )
  }
  for (let i = 0; i < 27; i++) g.box(ash, [i * 0.034 - 0.442, 0.752, -3.638], [0.002, 0.421, 0.004])
  for (let j = 0; j < 13; j++) g.box(ash, [0, 0.744 + (j - 6) * 0.035, -3.637], [0.894, 0.002, 0.004])
}
