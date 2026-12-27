import { metal } from '../../../port/metalwork'
import { type V, Y, Z } from '../../../vessel/geometry'
import { type Hall, back, down, walk, street, zinc, warm, dark, lift, mix } from './setting'

// Both long eaves have the same connection at each end. The slot left
// between them is open to the street. Its shape follows the activity
// below: narrow vault, scalloped light wells or staggered market awnings.
const frost = metal.optic(0x556064)
const diffuser = metal.optic(0x655848)
type Rib = [x: number, walkEdge: number, walkHeight: number, shopEdge: number, shopHeight: number]
const left: Rib = [-32, -3.897, -0.931, 4.553, -1.481]
const right: Rib = [32, -3.897, -0.931, 4.553, -1.481]
const cuts: Rib[][] = [
  [
    left,
    [-23, -1.13, -0.623, 1.14, -0.781],
    [-7.46, 0.252, -0.192, 1.847, -0.506],
    [7.557, -2.106, -1.04, 1.184, -0.389],
    [21.47, -1.02, -0.352, 1.221, -0.731],
    right,
  ],
  [
    left,
    [-19.31, -4.16, -1.347, 5.181, -1.02],
    [-8.47, -2.838, -0.437, 4.567, -0.789],
    [4.14, -4.014, -1.187, 5.413, -1.18],
    [14.71, -1.796, -0.563, 3.411, -0.461],
    right,
  ],
  [
    left,
    [-24.51, -2.481, -0.831, 2.351, -0.667],
    [-11.17, -3.412, -1.017, 1.224, -0.497],
    [2.179, -0.363, -0.304, 2.39, -1.151],
    [19.71, -3.643, -1.136, 1.367, -0.48],
    right,
  ],
]

function eave(d: Hall, k: Rib[], front: boolean) {
  const { t, p, quad, mid, fine, ice, dry } = d
  const wall = front ? -8 : 8
  const outside = front ? Z : back
  const paint = front ? d.roof : d.accent
  const cut = (r: Rib, f: number): V => {
    const h = front ? r[2] : r[4]
    const v = front ? r[1] : r[3]
    const y = front ? -1.33 : -1.775
    return [r[0], y + (h - y) * f, wall + (v - wall) * f]
  }
  const toe = ice ? 0.264 : dry ? 0.177 : 0.206
  for (let j = 1; j < k.length; j++) {
    const a = k[j - 1],
      b = k[j]
    const at = (u: number, f: number, h = 0) => lift(mix(cut(a, f), cut(b, f), u), h)
    const A = cut(a, 0),
      B = cut(b, 0),
      C = cut(b, 1),
      E = cut(a, 1)
    if (fine) {
      const l = 0.376,
        r = 0.608
      for (const [v, w, m] of [
        [0, l, p.frame],
        [l, r, ice ? diffuser : frost],
        [r, 1, p.frame],
      ] as const)
        quad(
          m,
          lift(cut(a, v), -toe),
          lift(cut(b, v), -toe),
          lift(cut(b, w), -toe),
          lift(cut(a, w), -toe),
          down,
        )
    } else quad(p.frame, lift(A, -toe), lift(B, -toe), lift(C, -toe), lift(E, -toe), down)
    quad(paint, E, C, lift(C, -toe), lift(E, -toe), outside)
    if (!mid) {
      quad((j + d.kind) % 3 === 1 ? d.glass : paint, A, B, C, E, Y)
      continue
    }
    const f = front ? 0.171 : 0.222,
      g = front ? 0.774 : 0.822
    for (const [l, r, m] of [
      [0, f, d.roof],
      [f, g, d.glass],
      [g, 1, paint],
    ] as const)
      quad(m, cut(a, l), cut(b, l), cut(b, r), cut(a, r), Y)
    const length = b[0] - a[0],
      n = Math.ceil(length / (fine ? 2.68 : 8.42))
    // Creased ribs touch each glass facet along both edges.
    for (let i = 0; i < n; i++) {
      const q = (i + 0.5) / n,
        w = (ice ? 0.153 : 0.093) / length
      for (const s of [-1, 1])
        quad(
          s < 0 ? p.frame : p.rib,
          at(q + s * w, 0.063, -0.019),
          at(q + s * w, 0.932, -0.019),
          at(q, 0.932, 0.091),
          at(q, 0.063, 0.091),
          Y,
        )
      if (!fine) continue
      const l = at(q, 0.057, -toe),
        r = at(q, 0.987, -toe)
      t.beam(p.flank, l, r, 0.092, 0.117)
      if (i % 2 === (front ? 0 : 1)) {
        const y = front ? 0.239 : 0.82
        t.beam(
          d.light,
          lift(mix(l, r, y - 0.082), -0.052),
          lift(mix(l, r, y + 0.081), -0.052),
          0.057,
          0.136,
        )
      }
    }
    if (!fine) continue
    for (const q of [f, g]) {
      const x = at(0.012, q),
        y = at(0.988, q)
      t.beam(zinc, x, y, 0.077, 0.12)
    }
    const a0 = at(0.012, 0.923, -toe),
      b0 = at(0.988, 0.923, -toe)
    t.beam(p.dark, a0, b0, 0.141, 0.261)
    t.beam(front ? d.light : warm, lift(a0, -0.074), lift(b0, -0.074), 0.037, 0.101)
    if (dry)
      for (let i = 0; i < 3; i++) {
        const q = 0.301 + i * 0.163
        t.beam(d.trim, at(0.023, q, 0.063), at(0.977, q, 0.063), 0.129, 0.228)
      }
  }
}

export function roofs(d: Hall) {
  const { t, g, p, fine, mid, box, quad } = d
  const ribs = cuts[d.kind]
  eave(d, ribs, true)
  eave(d, ribs, false)
  // Suspended cross girders carry the sign rails and both inner gutters.
  // The only upright along the clear walk is outside its reserved width.
  for (let j = 1; j < ribs.length - 1; j++) {
    const [x, f, h, v, k] = ribs[j]
    const a: V = [x, h - 0.137, f - 0.145],
      b: V = [x, k - 0.144, v + 0.156]
    if (!mid) {
      if (j === 2 || j === 4)
        quad(
          p.rib,
          [x - 0.161, a[1] + 0.117, a[2]],
          [x + 0.161, a[1] + 0.117, a[2]],
          [x + 0.161, b[1] + 0.117, b[2]],
          [x - 0.161, b[1] + 0.117, b[2]],
          Y,
        )
      continue
    }
    t.beam(p.rib, a, b, 0.27, 0.271)
    const stair = Math.abs(d.x - x) < d.width * 0.5
    if (!stair) {
      const high = h + (-1.33 - h) * ((-4.789 - f) / (-8 - f))
      box(p.frame, x, (walk + high - 0.106) / 2, -4.807, 0.246, high - walk - 0.106, 0.253)
      if (fine) {
        box(d.stone, x, walk + 0.407, -4.807, 0.34, 0.806, 0.384)
        box(d.accent, x, walk + 0.902, -4.807, 0.357, 0.22, 0.394)
        t.beam(d.trim, [x, high - 1.016, -4.807], a, 0.184, 0.211)
        t.beam(p.flank, [x, high - 0.841, -4.807], [x, -1.511, -7.812], 0.171, 0.166)
      }
    }
    if (!fine) continue
    const foot: V = [x, street + 0.013, 5.892]
    const high = k + (-1.775 - k) * ((5.892 - v) / (8 - v))
    const top: V = [x, high - 0.17, 5.892]
    t.beam(p.frame, foot, top, 0.223, 0.247)
    t.beam(p.rib, lift(top, -1.251), b, 0.173, 0.217)
    const c = lift(mix(a, b, 0.493), -0.64)
    t.beam(p.flank, a, c, 0.128, 0.141)
    t.beam(p.flank, b, c, 0.117, 0.119)
    const l = lift(mix(a, c, 0.864), -0.231),
      r = lift(mix(b, c, 0.86), -0.231)
    t.beam(dark, l, c, 0.071, 0.078)
    t.beam(dark, r, c, 0.076, 0.063)
    t.beam(zinc, l, r, 0.157, 0.171)
    t.beam(warm, lift(l, -0.079), lift(r, -0.079), 0.061, 0.121)
    g.lamp(lift(c, -0.277), d.light[0], 1.68, -1)
  }
}
