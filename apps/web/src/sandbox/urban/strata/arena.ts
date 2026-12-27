import { type V, Y, Z } from '../../vessel/geometry'
import { surface } from '../terminal/profiles'
import { tile } from '../../port/kit'
import { type District, down, mix, signs, stainless } from './station'
import { course } from './frame'

// The stepped track sits below a level parapet and service roof.
const points = [
  [-62, 27, 51, -48, 15],
  [62, 27, 51, 48, 15],
  [91, 13, 51, 68, 8],
  [91, -10, 51, 68, 2],
  [64, -24, 51, 49, -5],
  [-64, -24, 51, -49, -5],
  [-91, -10, 51, -68, 2],
  [-91, 13, 51, -68, 8],
]

function seating(b: District, i: number) {
  const { g, t, p, mid, ice, dry, fine, plinth } = b
  const j = (i + 1) % points.length
  const lip = (k: number): V => [points[k][0], points[k][2], points[k][1]]
  const toe = (k: number): V => [points[k][3], plinth + 0.898, points[k][4]]
  const at = (k: number, q: number, off = 0): V => {
    const v = mix(toe(k), lip(k), q)
    return [v[0], v[1] + off, v[2]]
  }
  const a = lip(i),
    c = lip(j),
    u = toe(i),
    v = toe(j)
  const normal: V = [a[2] - c[2], 0, c[0] - a[0]]
  const exterior = (k: number, r: number): V => {
    const [x, y, z] = lip(k)
    return [x, plinth + r * (y - plinth), z]
  }
  const wall = [a, c, exterior(j, 0), exterior(i, 0)]
  if (!mid) {
    g.sheet(tile.transit, 0xd9d8d2, wall, normal)
    surface(g, b.bearing, u, v, c, a, Y)
    t.face([u, v, [v[0], plinth, v[2]], [u[0], plinth, u[2]]], p.frame, [-normal[0], 0, -normal[2]])
    return
  }
  const inward: V = [-normal[0], 0, -normal[2]]
  t.face([u, v, [v[0], plinth, v[2]], [u[0], plinth, u[2]]], p.frame, inward)
  const n = fine ? 14 : 5
  for (let k = 0; k < n; k++) {
    const q = k / n,
      r = (k + 1) / n
    const delta = (x: number) => (points[x][2] - plinth - 0.898) / n
    const A = at(i, r, -delta(i)),
      B = at(j, r, -delta(j))
    surface(g, k % 3 === 1 ? b.accent : b.walk, at(i, q), at(j, q), B, A, Y)
    surface(g, k % 3 !== 1 ? p.rib : b.band, A, B, at(j, r), at(i, r), inward)
    if (fine && i !== 4 && k > 0) {
      for (let d = 0; d < 3; d++) {
        const x = mix(A, B, (d + 0.043) / 3),
          y = mix(A, B, (d + 0.931) / 3)
        const first = mix(x, mix(at(i, r), at(j, r), (d + 0.043) / 3), 0.301)
        const last = mix(y, mix(at(i, r), at(j, r), (d + 0.931) / 3), 0.301)
        t.beam(k % 3 ? b.accent : p.flank, first, last, 0.296, 0.411)
      }
    }
  }
  for (const [l, h, m] of [
    [0, 0.193, p.frame],
    [0.816, 1, b.concrete],
  ] as const) {
    t.face([exterior(i, h), exterior(j, h), exterior(j, l), exterior(i, l)], m, normal)
  }
  g.sheet(
    tile.glazing,
    0xe9ecde,
    [exterior(i, 0.816), exterior(j, 0.816), exterior(j, 0.193), exterior(i, 0.193)],
    normal,
  )
  if (i === 4) return
  const nposts = i === 0 ? 12 : 4
  for (let j0 = 0; j0 < nposts; j0++) {
    const q = (j0 + 0.5) / nposts
    const foot = mix(exterior(i, 0), exterior(j, 0), q)
    const crown = mix(a, c, q)
    t.beam(ice ? b.concrete : p.rib, foot, crown, 1.34, 0.867)
  }
  if (i !== 0 && i !== 2 && i !== 6) return
  // A level weather canopy on paired supports covers the outer rows.
  const eave = (k: number, level: number): V => {
    const [x, , z] = at(k, 0.677)
    return [x, 55.013 + level, z]
  }
  const ridge = (k: number, level: number): V => at(k, 1, 4.013 + level)
  const material = ice ? p.shell : dry ? p.trim : p.flank
  surface(g, material, ridge(i, 0), ridge(j, 0), eave(j, 0), eave(i, 0), Y)
  surface(g, b.iron, ridge(i, -0.65), ridge(j, -0.65), eave(j, -0.65), eave(i, -0.65), down)
  surface(g, p.frame, ridge(i, -0.65), ridge(j, -0.65), ridge(j, 0), ridge(i, 0), normal)
  surface(g, p.trim, eave(i, -0.65), eave(j, -0.65), eave(j, 0), eave(i, 0), inward)
  for (const k of [i, j]) {
    const q = k === i ? -1 : 1
    const hint: V = [q * (c[0] - a[0]), 0, q * (c[2] - a[2])]
    t.face([ridge(k, -0.65), eave(k, -0.65), eave(k, 0), ridge(k, 0)], p.rib, hint)
  }
  for (let k = 0; k < nposts; k += 2) {
    const q = (k + 0.5) / nposts
    const base = mix(a, c, q)
    t.beam(p.frame, base, mix(ridge(i, -0.23), ridge(j, -0.23), q), 0.442, 0.553)
    t.beam(b.concrete, base, mix(eave(i, -0.398), eave(j, -0.398), q), 0.412, 0.461)
    if (fine)
      t.beam(
        stainless,
        mix(eave(i, -0.684), eave(j, -0.684), q),
        mix(ridge(i, -0.686), ridge(j, -0.686), q),
        0.127,
        0.167,
      )
  }
}

export function arena(b: District) {
  const { g, t, p, plinth, mid, fine } = b
  const pitch = points.map((row): V => [row[3], plinth + 0.143, row[4]])
  t.face(pitch, b.ice ? b.concrete : b.dry ? b.bearing : b.accent, Y)
  for (let k = 0; k < points.length; k++) seating(b, k)
  course(b, 'home', 22, 84, -78, 78, -27, -5.2)
  course(b, 'home', 84, 108, -75, 75, -25, -7.2)
  course(b, 'glass', 108, 136, -67, 67, -23.5, -8.7, true)
  course(b, 'lobby', 22, 74, -63, 63, -5.3, 1.3)
  if (!mid) return
  for (let i = -2; i <= 2; i++)
    t.beam(p.rib, [-45, plinth + 0.16, 5 + 4 * i], [43, plinth + 0.16, 5 + 4 * i], 0.051, 0.131)
  for (const s of signs) {
    t.beam(p.shell, [37 * s, plinth + 0.177, -3.027], [37 * s, plinth + 0.177, 13.027], 0.074, 0.164)
    t.box(p.frame, [s * 63, plinth + 3.115, 5], [0.816, 6.23, 4.764])
    t.box(b.iron, [s * 63, plinth + 5.33, 5], [1.311, 4.148, 8.83])
    t.box(b.glow, [s * 62.315, plinth + 6.774, 5], [0.149, 0.334, 7.82])
  }
  if (!fine) return
  for (let i = 0; i < 6; i++) {
    const x = -64 + i * 16.032
    const z = 1.365
    const level = 58
    t.box(p.frame, [x + 5.5, level + 5.5, z - 1.641], [11.382, 11.39, 3.414])
    g.sheet(
      tile.vent,
      0xb5afa6,
      [
        [x, level + 11, z + 0.074],
        [x + 11, level + 11, z + 0.074],
        [x + 11, level, z + 0.074],
        [x, level, z + 0.074],
      ],
      Z,
    )
  }
}
