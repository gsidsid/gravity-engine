import { core, windows } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { type V, Y, add, mul, sub } from '../../vessel/geometry'
import { type District, sides, gasket, steel, zinc, brass, edge, beam, rail, strip, pane } from './shop'

// A deep plenum with mullion returns and light in the top reveal. Its
// two lips seat in the backing wall. Vertical ribs always start and end
// on the lintels, including the tall window runs on the leeward side.
export function loggia(
  b: District,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  s = 1,
  id = tile.offices,
  m = b.frame,
) {
  const { t, mid, close, shade } = b
  const f = z + s * shade,
    a = x - w * 0.5,
    c = x + w * 0.5
  pane(b, x, y, z + s * 0.081, w, h, id, s)
  for (const k of sides) {
    const H = y + k * h * 0.5,
      u = x + k * w * 0.5
    t.beam(m, [a - 0.6, H, (z + f) * 0.5], [c + 0.6, H, (z + f) * 0.5], 0.991, shade + 0.52)
    t.beam(m, [u, y - h * 0.5, (z + f) * 0.5], [u, y + h * 0.5, (z + f) * 0.5], shade + 0.49, 1.24)
  }
  strip(b, x, y + h * 0.5 - 0.16, f + s * 0.306, w - 0.97, 0.184, b.glow, s)
  if (!mid) return
  const rows = Math.ceil(h / 18.6),
    columns = Math.ceil(w / 11.63)
  for (let j = 1; j < rows; j++) {
    const yy = y - h * 0.5 + (h * j) / rows
    t.beam(steel, [a, yy, z], [c, yy, z], 0.637, 1.41)
    if (close) t.beam(edge, [a + 0.23, yy + 0.22, z + s * 0.76], [c - 0.23, yy + 0.22, z + s * 0.76], 0.164, 0.16)
  }
  for (let i = 1; i < columns; i++) {
    const u = a + (w * i) / columns
    t.beam(i % 3 ? m : b.rib, [u, y - h * 0.5, z + s * 0.396], [u, y + h * 0.5, z + s * 0.396], 0.96, 0.246)
    if (close) {
      t.beam(zinc, [u, y - h * 0.5 + .18, z + s * 0.918], [u, y + h * 0.5 - .18, z + s * 0.918], 0.137, 0.193)
      if (b.dry)
        for (let j = 1; j < rows; j++) {
          const y0 = y - h * 0.5 + (h * j) / rows
          t.beam(b.trim, [u, y0 + 0.04, z + s * 0.664], [u, y0 - 0.471, z + s * 2.74], 0.21, 0.34)
        }
    }
  }
}

// Floor-mounted air handlers. Intake, exhaust, return and inspection
// rails are all dimensioned to the same maintenance walk.
export function plant(b: District, x: number, y: number, z: number, count: number) {
  const { g, t, mid, close } = b
  const w = count * 6.71
  core(g, x, z, [
    [y, w, 7.9, 1.21, beam],
    [y + 1.31, w, 7.9, 1.21, steel],
    [y + 1.84, w - 0.77, 7.21, 0.91, b.rib],
    [y + 6.31, w - 0.77, 7.21, 0.91, windows(tile.vent, tile.vent, tile.vent, b.frame)],
    [y + 7.14, w - 0.21, 7.77, 1.29, beam],
  ])
  for (let j = 0; j < count; j++) {
    const u = x - w + 6.71 + 13.42 * j
    t.turn(
      b.frame,
      [u, y + 7.04, z],
      [
        [0, 4.64],
        [1.33, 4.64],
        [1.74, 4.11],
        [1.74, 3.72],
        [0.091, 3.72],
      ],
      mid ? 14 : 7,
      [Y, [1, 0, 0], [0, 0, -1]],
    )
    if (mid) {
      t.pipe(gasket, [u, y + 7.11, z], [u, y + 7.27, z], 3.82, 12)
      for (let i = -3; i <= 3; i++) {
        const r = Math.sqrt(14.64 - i * i)
        t.beam(zinc, [u - r, y + 8.29, z + i], [u + r, y + 8.29, z + i], 0.21, 0.35)
      }
      if (close) {
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI * 0.25
          t.pipe(
            steel,
            [u + 3.92 * Math.cos(a), y + 8.74, z + 3.92 * Math.sin(a)],
            [u + 3.92 * Math.cos(a), y + 8.88, z + 3.92 * Math.sin(a)],
            0.118,
            6,
          )
        }
      }
    }
  }
  if (!mid) return
  rail(b, [x - w + 1.4, y + 7.14, z + 6.58], [x + w - 1.4, y + 7.14, z + 6.58])
  t.pipe(brass, [x - w + 0.12, y + 1.12, z + 7.64], [x + w - 0.12, y + 1.12, z + 7.64], 0.56, 9)
}

// Continuous welded truss. Interior bracing lands at a node, never at
// an arbitrary point halfway along the opposite member.
export function lattice(b: District, a: V, c: V, rise: number, n: number, w: number, m = b.line) {
  const { t, mid, close } = b
  const p = (i: number, up: number) => add(add(a, mul(sub(c, a), i / n)), [0, rise * up, 0])
  for (const j of [0, 1]) t.beam(m, p(0, j), p(n, j), w, w * 1.31)
  for (let i = 0; i < n; i++) {
    // Opposite diagonal pairs have alternating lap plates at each node.
    t.beam(m, p(i, i & 1), p(i + 1, 1 - (i & 1)), w * 0.617, w * (i&1 ? .81 : .89))
    if (!mid) continue
    if (i > 0) t.beam(steel, p(i, 0), p(i, 1), w * 0.46, w * 0.563)
    const v = p(i, i & 1)
    t.box(b.frame, v, [w * 1.58, w * 1.53, w * 1.61], close ? w * 0.12 : 0)
    if (close)
      for (const k of sides)
        t.pipe(edge, add(v, [k * w * 0.47, 0, w * 0.74]), add(v, [k * w * 0.47, 0, w * 0.93]), w * 0.105, 6)
  }
  t.beam(m, p(0, 0), p(0, 1), w, w)
  t.beam(m, p(n, 0), p(n, 1), w, w)
}

// Secondary skin of a long vertical lift run. The tracks stay within
// their head and tail shoes. Each cage has a brake room below it.
export function lift(b: District, x: number, z: number, y: number, top: number, f: number, s = 1) {
  const { t, mid, close } = b
  const h = top - y,
    c = y + (h - 13) * f + 6.5
  strip(b, x, (top + y) * 0.5, z + s * 0.071, 14.71, h, gasket, s)
  for (const k of sides) {
    const u = x + k * 6.04
    t.beam(steel, [u, y, z + s * 0.82], [u, top, z + s * 0.82], 2.71, 1.91)
    strip(b, u, (top + y) * 0.5, z + s * 2.231, 0.299, h - 3, b.glow, s)
  }
  core(b.g, x, z + s * 1.72, [
    [c - 6.3, 4.8, 2.39, 0.68, beam],
    [c - 4.26, 5.53, 3.17, 1.14, b.line],
    [c - 3.01, 5.53, 3.17, 1.14, b.line],
    [c + 3.7, 5.53, 3.17, 1.14, windows(tile.glazing, tile.glazing, tile.glazing, b.shell)],
    [c + 4.71, 5.63, 3.31, 1.11, b.shell],
    [c + 6.29, 4.93, 2.71, 0.86, b.frame],
  ])
  if (!mid) return
  const count = Math.ceil(h / 12.2)
  for (let j = 0; j <= count; j++) {
    const H = y + (j * h) / count
    t.beam(beam, [x - 6.93, H, z + s * 0.31], [x + 6.93, H, z + s * 0.31], 0.429, 0.86)
  }
  for (const k of sides) {
    t.pipe(zinc, [x + k * 2.71, c + 5.9, z + s * 1.32], [x + k * 2.71, top, z + s * 1.32], 0.136, 7)
    t.beam(b.frame, [x + k * 3.97, top - 3.71, z], [x + k * 3.97, top - 3.71, z + s * 3.92], 3.91, 5.47)
    if (close) t.pipe(brass, [x + k * 6.09, y+.18, z + s * 2.32], [x + k * 6.09, top-.18, z + s * 2.32], 0.181, 9)
  }
}
