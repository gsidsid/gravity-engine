import { metal } from '../../../../port/metalwork'
import { type Axes, type Coating, type V, X, Y, Z } from '../../../../vessel/geometry'
import { type District, down, left, level, seal, signs, zinc, bronze } from '../../../commons/district'
import { cuttings } from './foliage'

export const teak = metal.grit(0x906143)
export const kelp = metal.grit(0x2a5248)
export const rye = metal.grit(0xb3b172)
export const canvas = metal.grit(0xdbc19f)
export const coal = metal.grit(0x322829)
export const warmWhite = metal.optic(0xffdcb1)
export const chartreuse = metal.enamel(0xb59734)
export const oxblood = metal.enamel(0x923e34)
export const pond = metal.glass(0x2c6266)
export const vertical: Axes = [Y, Z, X]
export const radial = (x: number, z: number, r: number, t: number, h: number): V => [
  x + Math.sin(t) * r,
  h,
  z - Math.cos(t) * r,
]

// Form a constant cross-section along X. Sections run from the wall
// toward the parapet, over the exposed skin then down the front return.
type Step = [depth: number, rise: number]
export function fold(
  d: District,
  a: number,
  c: number,
  section: Step[],
  finish: Coating[],
  edge: Coating,
  soffit?: Coating,
) {
  const point = (x: number) => section.map(([z, y]): V => [x, y, z])
  const l = point(a),
    r = point(c)
  d.t.face(l, edge, left)
  d.t.face(r, edge, X)
  const n = section.length - 1
  if (soffit) d.t.face([l[n], r[n], r[0], l[0]], soffit, down)
  for (let i = 0; i < n; i++) {
    const [z, y] = section[i],
      [v, h] = section[i + 1]
    d.t.face([l[i], r[i], r[i + 1], l[i + 1]], finish[i], [0, v - z, y - h])
  }
}

// Six-sided dry landing. A single chamfer signals the public approach,
// while the rear edge terminates square below the tall screens.
export function landing(
  d: District,
  m: Coating,
  l: number,
  r: number,
  b: number,
  f: number,
  cut: number,
) {
  const outline = [
    [l, b],
    [r, b],
    [r, f - cut],
    [r - cut, f],
    [l + cut * 0.53, f],
    [l, f - cut * 0.53],
  ]
  const top = outline.map(([x, z]): V => [x, 0.039, z])
  d.t.face(top, m, Y)
  if (!d.mid) return
  for (let i = 0; i < top.length; i++) {
    const p = top[i],
      q = top[(i + 1) % top.length]
    d.t.face([p, q, [q[0], -0.006, q[2]], [p[0], -0.006, p[2]]], d.iron, [q[2] - p[2], 0, p[0] - q[0]])
  }
}

// Recessed strip with anodised cheeks. Only the glass throws light.
export function task(d: District, x: number, y: number, z: number, w: number) {
  const { box, t, fine } = d
  box(d.iron, x, y - 0.045, z, w, 0.119, 0.234)
  const l = x - 0.5 * w + 0.069,
    r = x + 0.5 * w - 0.069
  const glow = d.dry ? d.signal : warmWhite
  t.face(level(l, r, y - 0.142, z - 0.058, z + 0.058), glow, down)
  for (const k of signs) {
    const a = z + k * 0.058,
      b = z + k * 0.086
    t.face(
      [
        [l, y - 0.142, a],
        [r, y - 0.142, a],
        [r, y - 0.102, b],
        [l, y - 0.102, b],
      ],
      glow,
      [0, -1, k],
    )
  }
  if (!fine) return
  for (const s of signs) {
    box(zinc, x, y - 0.073, z + s * 0.109, w + 0.043, 0.094, 0.046)
    box(seal, x + s * (w * 0.5 - 0.034), y - 0.069, z, 0.093, 0.151, 0.261, 0.014)
  }
}

// A splice rises through its boot before leaving the horizontal deck.
// Size the boot at the true vertical foot, independent of the raked arm.
export function shoe(d: District, x: number, z: number) {
  d.box(d.p.frame, x, 0.104, z, 0.336, 0.219, 0.313, d.fine ? 0.028 : 0)
  if (!d.fine) return
  d.box(zinc, x, 0.221, z, 0.217, 0.056, 0.229)
  for (const k of signs)
    d.t.pipe(
      seal,
      [x + 0.108 * k, 0.185, z - 0.094 * k],
      [x + 0.108 * k, 0.232, z - 0.094 * k],
      0.024,
      6,
    )
}

// The fired trough swells just below the rim. The inside return slopes
// down to the bedding line rather than exposing the sides of the soil.
export function herbs(d: District, x: number, z: number, width: number, rise = 0.53) {
  const { t, box, fine, ice } = d
  const a = width * 0.5
  function ring(y: number, u: number, v: number, k: number): V[] {
    if (!fine) return level(x - u, x + u, y, z - v, z + v)
    return [
      [x - u + k, y, z - v],
      [x + u - k, y, z - v],
      [x + u, y, z - v + k],
      [x + u, y, z + v - k],
      [x + u - k, y, z + v],
      [x - u + k, y, z + v],
      [x - u, y, z + v - k],
      [x - u, y, z - v + k],
    ]
  }
  let low = ring(0, a - 0.053, 0.291, 0.061)
  function rim(row: V[], top: boolean) {
    for (let i = 0; i < row.length; i++) {
      const j = (i + 1) % row.length
      const out: V = [low[i][0] + low[j][0] - 2 * x, 0, low[i][2] + low[j][2] - 2 * z]
      t.face([low[i], low[j], row[j], row[i]], d.clay, top ? Y : out)
    }
    low = row
  }
  if (fine) rim(ring(rise - 0.069, a, 0.355, 0.082), false)
  rim(ring(rise + 0.068, a - 0.007, 0.344, 0.071), false)
  if (fine) rim(ring(rise + 0.077, a - 0.043, 0.309, 0.056), true)
  rim(ring(rise + 0.034, a - 0.061, 0.284, 0.042), true)
  t.face(low, coal, Y)
  if (fine) {
    for (const s of signs) {
      box(d.trellis, x, rise - 0.096, z + s * 0.338, width + 0.018, 0.111, 0.088)
      box(d.iron, x + width * 0.365 * s, 0.078, z, 0.131, 0.172, 0.736, 0.018)
    }
    t.pipe(
      bronze,
      [x - width * 0.48, rise + 0.051, z - 0.214],
      [x + width * 0.48, rise + 0.051, z - 0.214],
      0.024,
      7,
    )
  }
  const count = Math.max(2, Math.ceil(width / (fine ? 0.492 : 1.014)))
  for (let i = 0; i < count; i++) {
    const u = x + (width - 0.595) * (i / (count - 1) - 0.5)
    const v = z + 0.041 * Math.sin(i * 4.23)
    const root: V = [u, rise + 0.024, v]
    const phase = i * 2.374 + 0.913 * d.role
    const h = (ice ? 0.294 : d.dry ? 0.414 : 0.322) + 0.085 * Math.cos(i * 1.72)
    cuttings(d, root, phase, h, fine ? 3 : 2)
  }
}

// Standing-height enamel cups on a draining board, with flared lip
// and rolled handle. A dark recessed opening stays visible from above.
export function cup(d: District, x: number, y: number, z: number, m: Coating) {
  const c: V = [x, y, z]
  d.t.turn(
    m,
    c,
    [
      [0, 0.042],
      [0.112, 0.057],
      [0.112, 0.049],
      [0.082, 0.048],
    ],
    9,
    vertical,
  )
  d.t.turn(
    tea,
    c,
    [
      [0.082, 0.048],
      [0.082, 0],
    ],
    9,
    vertical,
  )
  for (const k of signs)
    d.t.beam(m, [x + 0.043, y + 0.06 + 0.032 * k, z], [x + 0.087, y + 0.06 + 0.023 * k, z], 0.013)
  d.t.beam(m, [x + 0.087, y + 0.034, z], [x + 0.087, y + 0.086, z], 0.015)
}
const tea = metal.glass(0x634234)
