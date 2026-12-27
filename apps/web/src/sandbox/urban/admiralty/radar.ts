import { metal } from '../../port/metalwork'
import { type V, type Axes, add, sub, unit, mul, cross, tau, Y, Z } from '../../vessel/geometry'
import { type Yard, sides, mix, ink, rib, zinc, ruby, shift, lift } from './works'
import { deck } from './decks'
const axis: Axes = [Y, Z, [1, 0, 0]]

// Red optical stack and physical obstruction light. The approach survey
// reads the same metre coordinates even on the longest-distance drawing.
export function lamp(d: Yard, base: V, h: number, r: number, phase = 1) {
  const { t, g, mid, fine, p } = d
  const n = fine ? 12 : mid ? 8 : 5
  const a = lift(base, h)
  t.pipe(p.frame, base, lift(a, -r * 1.24), r * 0.87, n, r * 0.57)
  t.pipe(ink, lift(a, -r * 1.78), lift(a, -r * 1.091), r * 0.903, n)
  t.pipe(ruby, lift(a, -r * 1.13), a, r, n, r * 0.906)
  t.pipe(ruby, lift(a, -0.046), lift(a, 0.074), r * 0.839, n, r * 0.494)
  g.lamp(lift(a, -r * 0.49), 0xff3721, Math.max(3, r * 5), phase)
  if (fine) {
    for (let i = 0; i < 5; i++) {
      const p = add(a, [r * 0.946 * Math.cos((tau * i) / 5), 0, r * 0.946 * Math.sin((tau * i) / 5)])
      t.pipe(zinc, lift(p, -r * 1.467), lift(p, 0.112), r * 0.049, 5)
    }
  }
}

// Slotted, steerable parabolic receiver. Front and back are separate
// skins. A three-point feed support meets the focus off the rim.
export function dish(d: Yard, base: V, r: number, angle: number) {
  const { t, mid, fine, quad, lip, spine, alum, service, feature } = d
  const aim = unit([Math.cos(angle), 0.573, Math.sin(angle)])
  const a = unit(cross(aim, Y)),
    b = cross(aim, a)
  const centre = lift(base, r * 1.19),
    focus = shift(centre, aim, r * 0.859)
  const at = (v: number, q: number, k = 0) =>
    add(
      shift(centre, aim, r * (v * v * 0.247 + k)),
      add(mul(a, r * v * Math.cos(q)), mul(b, r * v * Math.sin(q))),
    )
  const n = fine ? 28 : mid ? 17 : 8
  const rings = fine ? 4 : mid ? 2 : 1
  t.pipe(service, base, lift(centre, -r * 0.191), r * 0.343, n, r * 0.202)
  t.pipe(lip, shift(centre, a, -r * 0.34), shift(centre, a, r * 0.34), r * 0.257, n)
  t.pipe(feature, shift(focus, aim, -r * 0.127), shift(focus, aim, 0.049 * r), r * 0.089, n, r * 0.124)
  for (let i = 0; i < n; i++) {
    const q = (tau * i) / n,
      u = (tau * (i + 1)) / n
    for (const s of sides) {
      const h = s > 0 ? 0 : -0.054
      const normal = mul(aim, s)
      const m = s > 0 ? (i % 7 ? alum : spine) : service
      t.face([at(0, q, h), at(1 / rings, q, h), at(1 / rings, u, h)], m, normal)
      for (let j = 1; j < rings; j++) {
        const v = j / rings,
          l = (j + 1) / rings
        quad(m, at(v, q, h), at(l, q, h), at(l, u, h), at(v, u, h), normal)
      }
    }
    quad(ink, at(1, q), at(1, u), at(1, u, -0.054), at(1, q, -0.054), sub(at(1, q), centre))
    if (!mid) continue
    if (i % 2 === 0) {
      t.beam(lip, at(0.269, q, -0.089), at(0.987, q, -0.039), r * 0.032, r * 0.043)
      if (fine) t.beam(ink, at(0.667, q, -0.049), at(0.667, u, -0.049), r * 0.026)
    }
  }
  for (let k = 0; k < 3; k++) t.beam(lip, at(0.858, (k * tau) / 3), focus, r * 0.035)
}

// An array on a turntable. The spaces between the radiating bars remain
// clear, so the compass gantry has a fine, distinct silhouette at dusk.
function scanner(d: Yard, base: V, scale: number, q: number) {
  const { t, mid, fine, spine, feature, p } = d
  const r = scale,
    centre = lift(base, r * 0.436)
  const a: V = [Math.cos(q), 0, Math.sin(q)]
  const axis = unit(cross(Y, a))
  const at = (x: number, h: number, z = 0) =>
    add(shift(lift(centre, r * h), a, r * x), mul(axis, r * z))
  t.pipe(p.dark, base, centre, 0.169 * r, mid ? 10 : 5, 0.098 * r)
  t.pipe(feature, lift(centre, -0.137 * r), lift(centre, 0.017 * r), 0.132 * r, mid ? 10 : 5)
  t.beam(spine, at(-1, 0), at(1, 0), 0.071 * r, 0.119 * r)
  for (const s of sides) {
    t.beam(p.frame, at(0.052 * s, -0.096), at(0.64 * s, 0.017), 0.044 * r)
    t.beam(p.frame, at(s, 0.296), at(0.968 * s, 0), 0.054 * r)
  }
  t.beam(p.frame, at(-1, 0.303), at(1, 0.303), 0.057 * r, 0.088 * r)
  if (!mid) return
  const n = fine ? 28 : 11
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * 1.856) / n - 0.928
    t.beam(
      i % 5 === 0 ? feature : p.flank,
      at(x, 0.041, 0.019),
      at(x + 0.021, 0.284, -0.013),
      0.017 * r,
      0.027 * r,
    )
    if (fine) t.beam(zinc, at(x, 0.075, -0.038), at(x - 0.054, 0.241, -0.034), 0.01 * r)
  }
}

export function crown(d: Yard, x: number, z: number) {
  const { g, t, mid, fine, p, box, lip, feature, service, light, quad } = d
  const site: V = [x, 0, z]
  const at = (u: number, h: number, v: number): V => [x + u, h, z + v]
  const n = fine ? 30 : mid ? 16 : 9
  // The watch room straddles the main shaft. The lower edge and roof
  // overhang face the runway, leaving the rear clear for communications.
  const left = d.ice ? 62 : d.dry ? 78 : 41,
    right = d.ice ? 46 : d.dry ? 41 : 76
  deck(
    d,
    'operations',
    [
      [x - left, 853, z - 23, z + 24, 18],
      [x - 30, 848, z - 38, z + 41, 36],
      [x + 21, 848, z - 33, z + 41, 36],
      [x + right, 861, z - 16, z + 26, 17],
    ],
    63,
  )
  const tail = d.ice ? 33 : d.dry ? -52 : 49
  scanner(d, at(tail, 878, 6), 29, d.ice ? 0.43 : d.dry ? -0.352 : 0.137)
  for (const s of sides) lamp(d, at(s < 0 ? -left + 3 : right - 4, s < 0 ? 870 : 876, 0), 7.48, 1.136)
  const b = lift(site, 881)
  t.turn(
    p.frame,
    b,
    [
      [0, 0],
      [0, 19],
      [4, 18.67],
      [7, 14.29],
      [11, 13.86],
      [16, 8.46],
      [34, 6.17],
      [37, 4.19],
      [37, 0],
    ],
    n,
    axis,
  )
  for (const [h, k, r, m] of [
    [887, 1.13, 16.78, lip],
    [895, 2.34, 11.64, feature],
    [908, 1.017, 9.73, p.flank],
    [914, 1.64, 10.767, service],
    [918, 1.25, 7.418, lip],
  ] as const)
    t.pipe(m, at(0, h, 0), at(0, h + k, 0), r, n)
  t.pipe(p.dark, at(0, 918.4, 0), at(0, 926.61, 0), 4.693, n, 3.419)
  t.pipe(zinc, at(0, 923.97, 0), at(0, 925.62, 0), 4.17, n)
  t.turn(
    ruby,
    site,
    [
      [925.59, 0],
      [925.59, 4.06],
      [929.04, 4.06],
      [930, 3.798],
      [930, 0],
    ],
    n,
    axis,
  )
  g.lamp(at(0, 928, 0), 0xff392b, 13, 1)
  if (!mid) return
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    const p = (q: number, y: number, r: number) => at(r * Math.cos(q), y, r * Math.sin(q))
    t.beam(lip, p(a, 894.45, 10.6), p(a, 914.84, 8.856), 0.79, 1.03)
    t.beam(service, p(a, 915, 8.71), p(a, 906, 4.616), 0.521, 0.715)
    t.beam(ink, p(a, 924.76, 4.021), p(a, 929.1, 4.087), 0.146)
    const A = p(a, 896.34, 10),
      B = p(a + 0.611, 896.34, 10),
      C = p(a + 0.611, 905.349, 9),
      D = p(a, 905.349, 9)
    quad(i % 2 === 0 ? pale : lip, A, B, C, D, [Math.cos(a), 0, Math.sin(a)])
    t.beam(light, mix(A, D, 0.691), mix(B, C, 0.691), 0.147, 0.165)
    if (fine)
      for (let k = 0; k < 7; k++) {
        const j = (k + 0.61) / 7
        t.beam(zinc, mix(A, B, j), mix(D, C, j), 0.117, 0.146)
      }
  }
  for (let j = 0; j < 11; j++)
    box(j % 4 === 0 ? feature : rib, x - 6 + j, 891, z + 12.39, 0.587, 5.17, 1.52)
}
const pale = metal.ceramic(0xbac2c4)
