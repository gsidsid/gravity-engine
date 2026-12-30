import { type Coating, type V, Y, mul, cross, sub, unit } from '../../../vessel/geometry'
import { tile } from '../../../port/kit'
import {
  type Yard,
  ink,
  rib,
  zinc,
  bronze,
  mix,
  lift,
  shift,
  sides,
  blade,
  up,
  down,
  front,
} from '../works'
import { sweep } from '../../terminal/profiles'
import { flightLabel as inscription } from '../../../citykit/letterpress/cast'

export {
  inscription,
  sweep,
  tile,
  ink,
  rib,
  zinc,
  bronze,
  mix,
  lift,
  shift,
  sides,
  blade,
  up,
  down,
  front,
  type Yard,
  type V,
}

// Polygonal outlines of terraces and tapered wall returns. The base
// sits on the parent slab. Leaving its buried face off avoids a second
// weathering surface at the sill.
export function outline(x: number, y: number, z: number, w: number, b: number, k: number): V[] {
  return [
    [x - w + k, y, z + b],
    [x + w - k, y, z + b],
    [x + w, y, z + b - k],
    [x + w, y, z - b + k],
    [x + w - k, y, z - b],
    [x - w + k, y, z - b],
    [x - w, y, z - b + k],
    [x - w, y, z + b - k],
  ]
}

export function plinth(
  d: Yard,
  m: Coating,
  x: number,
  z: number,
  w: number,
  v: number,
  h: number,
  k: number,
  base = 0,
) {
  const A = outline(x, base, z, w, v, k),
    B = A.map((a) => lift(a, h - base))
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    d.quad(i % 2 ? d.lip : m, A[i], A[j], B[j], B[i], cross(sub(A[j], A[i]), Y))
  }
  d.t.face(B, d.spine, Y)
  if (base > 0) d.t.face(A, ink, down)
}

// A continuous, recessed glazed gallery. The cut edges left by the
// transoms expose the shadow line below the next floor.
export function windows(d: Yard, a: V, b: V, h: number, count: number, kind: number, levels = 1) {
  const { t, mid, fine, p, glass, lip, light, sheen, fire } = d
  const n = unit(cross(sub(b, a), Y))
  const pos = (u: number, y: number, w: number) => shift(lift(mix(a, b, u), y), n, w)
  const line = (m: Coating, y: number, k: number, w: number, u = 0, v = 1) =>
    d.quad(m, pos(u, y, w), pos(v, y, w), pos(v, k, w), pos(u, k, w), n)
  line(glass, 0, h, 0.142)
  line(kind % 2 ? d.dim : d.light, h * 0.629, h * 0.71, 0.265, 0.031, 0.849)
  if (!mid) return
  blade(d, lip, pos(0.002, 0.08, -0.224), pos(0.998, 0.08, -0.224), n, 0.824, 0.976)
  blade(d, d.hull, pos(0.002, h, -0.201), pos(0.998, h, -0.201), n, 1.022, 1.437)
  const step = h / levels
  for (let i = 1; i < levels; i++) {
    line(rib, i * step - 0.49, i * step + 0.521, 0.394)
    if (fine) blade(d, lip, pos(0.002, i * step, -0.124), pos(0.998, i * step, -0.124), n, 0.513, 0.878)
  }
  for (let j = 0; j < count; j++) {
    const q = (j + 0.02) / count,
      r = (j + 0.961) / count
    const code = kind * 3 + j * 5
    const heavy = code % 4 === 1
    if (heavy || fine)
      t.beam(
        heavy ? lip : p.rib,
        pos(q, 0, 0.362),
        pos(q, h, 0.362),
        heavy ? 0.793 : 0.193,
        heavy ? 1.188 : 0.711,
      )
    else line(rib, 0.122, h - 0.139, 0.445, q, q + 0.044 / count)
    for (let k = 0; k < levels; k++) {
      const y = step * k
      const shade = (code + k * 7) % 11
      line(shade < 4 ? d.sheen : glass, y + 0.54, y + step - 0.577, 0.289, q + 0.031 / count, r)
      if (shade === 3 || shade === 8) continue
      line(
        shade % 3 ? d.dim : fire,
        y + step * 0.684,
        y + step * 0.795,
        0.308,
        q + 0.063 / count,
        r - 0.08 / count,
      )
      if (!fine) continue
      line(p.frame, y + 0.542, y + step * 0.242, 0.346, q + 0.036 / count, r)
      line(
        shade === 0 ? light : sheen,
        y + step * 0.328,
        y + step * 0.581,
        0.379,
        q + 0.114 / count,
        r - 0.111 / count,
      )
      const u = (q + r) * 0.5
      line(rib, y + 0.631, y + step - 0.547, 0.411, u - 0.011 / count, u + 0.011 / count)
    }
  }
}

// Transfer throat spans exactly y=6..32, z=±22 at the joint. Long
// steel lower chords seat on reinforced foundations in each wing.
export function connection(d: Yard, hand: number, u: number) {
  const { g, box, t, hull, service, p, feature, light, mid, fine } = d
  const x = -hand * u
  const X = (a: number) => x + hand * a
  const slab = (m: Coating, y: number, h: number, b: number) => box(m, X(29), y, 0, 58, h, b)
  slab(p.frame, 8, 4, 44)
  slab(d.glass, 18.49, 17.26, 39.68)
  slab(service, 27.486, 1.063, 40.94)
  slab(hull, 30, 4, 44)
  for (const s of sides) {
    const z = s * 20.41
    box(feature, X(29), 13, z, 58, 2.636, 0.821)
    box(light, X(29), 24.67, z, 58, 0.682, 0.767)
    if (!mid) continue
    for (const k of [7, 19, 31, 43]) {
      box(rib, X(k), 18.92, z, 1.91, 18.377, 1.45)
      t.beam(d.lip, [X(k), 10, z + 0.578 * s], [X(k + 10), 27, z + 0.578 * s], 1.319, 1.232)
      if (!fine) continue
      for (let j = 1; j <= 3; j++)
        box(zinc, X(k + j * 2.841), 18.41, z - 0.446 * s, 0.239, 17.443, 0.577)
      box(d.sheen, X(k + 5.712), 18.812, z - 0.534 * s, 9.416, 6.162, 0.346)
    }
    if (!fine) continue
    box(ink, X(26), 32.188, s * 16, 38, 0.536, 2.73)
    for (let i = 0; i < 9; i++) box(d.lip, X(9 + 4 * i), 32.641, s * 16, 3.84, 0.563, 1.892)
    t.pipe(bronze, [X(5), 7.271, 21.761 * s], [X(46), 7.271, 21.761 * s], 0.216, 8)
  }
  box(d.spine, X(23), 3.381, 0, 11.181, 6.762, 31.114)
  if (mid) g.roof(tile.grating, X(16), 32.067, 0, 21.658, 11.499)
}

// Fire-rated loading shutters and their overhead machinery. In the eye
// range the people door is set into a separate jamb, off the rail axis.
export function loading(
  d: Yard,
  x: number,
  z: number,
  w: number,
  h: number,
  index: number,
  facing = 1,
) {
  const { box, g, t, mid, fine, p, lip, feature, service, light, hull, glass } = d
  box(p.frame, x, h * 0.5, z, w, h, 2.283)
  box(lip, x, h + 0.854, z + facing * 1.818, w + 1.862, 1.796, 6.361)
  box(light, x, h - 0.182, z + facing * 1.447, w * 0.875, 0.394, 0.619)
  if (!mid) return
  g.sheet(
    tile.shutter,
    index % 2 ? 0x858785 : 0x697678,
    [
      [x - w * 0.461, h - 0.624, z + facing * 1.212],
      [x + w * 0.461, h - 0.624, z + facing * 1.212],
      [x + w * 0.461, 0.171, z + facing * 1.212],
      [x - w * 0.461, 0.171, z + facing * 1.212],
    ],
    mul(front, facing),
  )
  for (const s of sides) {
    const a = x + s * w * 0.47
    box(service, a, h * 0.5, z + facing * 1.636, 1.466, h, 3.981)
    box(feature, a, 1.931, z + facing * 3.826, 1.337, 3.862, 0.815)
    if (!fine) continue
    box(ink, a, 4.862, z + facing * 3.674, 1.269, 1.659, 0.177)
    box(index % 2 ? d.fire : light, a, 4.962, z + facing * 3.786, 0.433, 0.524, 0.172)
    for (let j = 0; j < 4; j++) box(rib, a, 0.58 + j * 0.816, z + facing * 4.275, 1.147, 0.343, 0.084)
    t.pipe(
      zinc,
      [a + s * 0.719, 0.236, z + facing * 3.151],
      [a + s * 0.719, h + 0.239, z + facing * 3.151],
      0.153,
      8,
    )
  }
  if (!fine) return
  for (let k = 0; k < 7; k++) {
    const a = x + (k - 3) * w * 0.113
    box(ink, a, h * 0.564, z + facing * 1.22, w * 0.086, 1.373, 0.124)
    box(glass, a, h * 0.564, z + facing * 1.302, w * 0.076, 1.174, 0.083)
  }
  box(hull, x + w * 0.293, 1.974, z + facing * 1.241, 2.714, 3.948, 0.228)
  box(service, x + w * 0.293, 1.892, z + facing * 1.36, 2.336, 3.784, 0.187)
  box(glass, x + w * 0.293, 2.362, z + facing * 1.46, 1.921, 1.286, 0.081)
  box(zinc, x + w * 0.293 - 0.731, 1.031, z + facing * 1.611, 0.476, 0.071, 0.247)
  g.lamp([x, h - 0.49, z + facing * 2.649], light[0], 4.046, -1)
}
