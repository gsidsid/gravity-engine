import { tile } from '../../port/kit'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Site, both, hall, ribbon, down, back, left } from '../valley/frame'
import { intake } from '../valley/inlets'
import { cast, feed, girder, lookout, panes, stage } from './casting'
import { receiving } from './door'
import { office } from './offices'
import { chiller, manifold } from './works'
import { concourse } from './quays'

// The tensioned station roof drains to the two long sides. Its centre
// rib and both valances share a sampled catenary. Freight loading takes
// place under the canopy, on a lower apron between two signal houses.
export function interchange(b: Site) {
  const { t, p, dry, ice, mid, fine } = b
  cast(
    b,
    [b.retaining, p.frame, panes(b.brick, tile.offices), p.trim],
    [
      [0, -112, -53, -42, 30, 3],
      [18, -112, -53, -42, 30, 3],
      [34, -101, -57, -38, 26, 4],
      [43, -101, -57, -38, 26, 4],
      [47, -99, -61, -36, 25, 3],
    ],
    b.zinc,
  )
  cast(
    b,
    [b.retaining, b.brick, panes(p.frame), p.flank],
    [
      [0, 61, 112, -35, 29, 4],
      [13, 61, 112, -35, 29, 4],
      [31, 55, 96, -33, 20, 3],
      [39, 55, 96, -33, 20, 3],
      [48, 62, 91, -33, 17, 3],
    ],
    p.rib,
  )
  receiving(b, 'WAYFREIGHT', -84, 30, 42, 14.63, 9.86, -1)
  if (mid) concourse(b)
  // Masts lean away from the load. The suspension lines terminate in
  // anchored capstones at both ends, even in the silhouette drawing.
  for (const s of both) {
    const x = 70 * s
    t.loft(
      p.flank,
      [
        [34, 6, 6, 0],
        [54, 5, 5, 0, 3 * s],
        [78, 3.51, 3.66, 0, 12 * s],
      ],
      [x, 0, -5],
      [Y, X, Z],
    )
    for (const a of both) {
      if (!fine) t.beam(b.zinc, [x + 12 * s, 75, -5], [s * 42, 42, -5 + a * 22], 1, 1)
      if (mid) t.pipe(b.rail, [x + 12 * s, 73, -5], [s * 106, 14, -5 + a * 21], 0.47, fine ? 10 : 6)
    }
    if (mid) {
      t.box(p.trim, [x + s * 12, 74, -5], [9.34, 5.46, 9.39], fine ? 0.64 : 0)
      t.box(b.lamp, [x + s * 12, 75, -0.28], [4.62, 0.47, 0.31])
    }
  }
  const n = fine ? 28 : mid ? 14 : 6
  const at = (k: number, z: number, rise = 0): V => {
    const a = (k * 2) / n - 1
    return [a * 72, 36 + 14 * (Math.cosh(a * 1.64) - 1) + rise, z - 5]
  }
  const reach = ice ? 24 : dry ? 29 : 26
  for (let j = 0; j < n; j++) {
    const rib = (k: number): V[] => [at(k, -reach), at(k, reach), at(k, reach, -3), at(k, -reach, -3)]
    const a = rib(j),
      c = rib(j + 1)
    if (!j) t.face(a, p.frame, left)
    if (j === n - 1) t.face(c, p.frame, X)
    t.face([a[0], a[1], c[1], c[0]], ice ? p.rib : b.zinc, Y)
    t.face([a[1], a[2], c[2], c[1]], p.trim, Z)
    t.face([a[2], a[3], c[3], c[2]], p.frame, down)
    t.face([a[3], a[0], c[0], c[3]], b.brick, back)
    if (!mid) continue
    t.beam(p.frame, at(j, -reach - 1, 0.17), at(j, reach + 1, 0.17), 1.14, 1.68)
    if (j % 2 === 0) t.beam(b.signal, at(j, -reach + 2, -3.17), at(j, reach - 2, -3.17), 0.51, 0.58)
  }
  if (fine)
    for (const z of [-16, -4, 12, 20])
      hall(
        b,
        [b.rail, b.rail],
        Array.from({ length: n + 1 }, (_, j) => {
          const [x, y, u] = at(j, z)
          return [x + (j === 0 ? -0.23 : j === n ? 0.23 : 0), y - 0.08, y + 0.64, u - 0.41, u + 0.41]
        }),
      )
  hall(
    b,
    [b.zinc, b.retaining],
    [
      [-56, 0, 3.61, -35, 35],
      [39, 0, 3.61, -35, 35],
      [66, 0, 4.86, -17, 19],
    ],
  )
  // A covered through track and a lower docked shuttle. The row folds
  // around the windscreen. The end-bogie wells sit above real rails.
  hall(
    b,
    [p.rib, p.frame, p.trim],
    [
      [-46, 5, 8, 7, 13],
      [-38, 5, 12, 4, 16],
      [-29, 5, 14, 4, 16],
      [26, 5, 14, 4, 16],
      [36, 5, 12, 4, 16],
      [42, 5, 7, 6, 14],
    ],
    false,
    1.21,
  )
  if (mid) {
    for (const z of [6, 14]) {
      t.box(b.rail, [2, 4.11, z], [115.64, 1.44, 1.25])
      for (const x of [-32, 26]) t.box(p.dark, [x, 5.08, z], [9.61, 1.62, 2.76], fine ? 0.29 : 0)
    }
  } else t.box(p.frame, [0, 4.52, 10], [66, 2.01, 9])
  if (!mid) return
  girder(b, [-67, 21, -25], [71, 21, -25], 8.46, 1.63, 11, b.brick)
  t.box(b.zinc, [0, 19.13, -25], [131, 2.94, 15.72])
  ribbon(b, tile.ribbon, [-28, 8.47, 16], [24, 8.47, 16], 3.36, 0.73, 8.22)
  t.box(p.frame, [-78, 24.9, 28], [31, 7.4, 4.36])
  ribbon(b, tile.vent, [-92, 22, 30.18], [-64, 22, 30.18], 5.87, 1.04)
  lookout(b, 69, 105, 4.1, 29, 6.73)
  t.box(p.frame, [73, 24.44, 24.1], [27.7, 8.34, 6.07])
  intake(b, 73, 21, 27.135, 24.72, 6.61)
  if (!fine) return
  for (const s of both)
    for (const a of both) {
      const x = 70 * s
      const end: V = [s * 42, 42, -5 + a * 22]
      t.box(p.frame, end, [5.18, 4.37, 7.62], 0.56)
      t.pipe(b.rail, [x + 12 * s, 75, -5], end, 0.87, 10)
      t.pipe(b.rail, [x + 12 * s, 75, -5], [s * 23, 37, -5 + a * 20], 0.32, 9)
    }
  stage(b, 69, 105, 2.55, 29)
  for (const x of [-24, -8, 8, 24]) {
    t.box(p.dark, [x, 8.84, 16.33], [3.46, 7.21, 1.02], 0.23)
    t.box(p.trim, [x, 8.96, 16.77], [2.83, 6.64, 0.73], 0.18)
    t.box(p.glass, [x, 10.06, 17.14], [2.46, 2.17, 0.19], 0.073)
    t.box(b.lamp, [x, 11.89, 17.19], [2.25, 0.12, 0.15])
  }
  for (const s of both)
    feed(
      b,
      [
        [s * 89, 23, -24],
        [s * 89, 23, -40.21],
        [s * 89, 38, -40.21],
        [s * 89, 38, -22],
      ],
      1.16,
      3.94,
    )
}

// A vacuum quench station for spent drive plates. The broad pressure
// shell wraps a real open air-return slot. Its inlet duct sweeps from
// the floor to the lip of the top chamber. Independent exhaust flutes
// turn to the rear and do not cover the intake or the service apron.
export function cascade(b: Site) {
  const { t, p, mid, fine, ice, dry } = b
  cast(
    b,
    [b.retaining, p.frame, panes(p.flank), b.brick],
    [
      [0, -132, 128, -59, 44, 5],
      [11, -132, 128, -59, 44, 5],
      [21, -126, 128, -55, 44, 4],
      [29, -126, 128, -55, 44, 4],
      [34, -115, 123, -53, 40, 4],
    ],
    p.dark,
  )
  cast(
    b,
    [p.flank, p.frame, b.brick, b.retaining, p.trim],
    [
      [23, -46, 105, -50, 30, 5],
      [46, -35, 88, -48, 27, 4],
      [86, -8, 69, -44, 11, 4],
      [108, 7, 52, -46, 9, 4],
      [132, 12, 45, -43, 7, 4],
      [162, 26, 48, -39, 2, 4],
    ],
    p.frame,
  )
  const cap = dry ? p.flank : ice ? b.zinc : p.rib
  hall(
    b,
    [cap, p.frame, p.trim],
    [
      [-125, 26, 47, -27, 14],
      [-98, 27, 83, -37, 23],
      [-62, 63, 121, -44, 30],
      [-13, 112, 150, -51, 34],
      [29, 132, 168, -51, 27],
      [69, 124, 163, -47, 19],
      [103, 105, 129, -39, 6],
      [132, 87, 106, -33, 2],
    ],
    true,
    6.68,
  )
  // This vane is the floor of a plenum, not a support. Its upper and
  // lower surfaces meet two separate points on the pressure vessel.
  hall(
    b,
    [p.rib, b.brick, p.flank],
    [
      [-104, 30, 42, -33, 28],
      [-75, 47, 58, -29, 33],
      [-16, 71, 88, -29, 33],
      [37, 74, 97, -19, 28],
      [54, 63, 78, -23, 22],
    ],
    true,
    3.43,
  )
  cast(
    b,
    [b.retaining, b.brick, p.frame, p.trim],
    [
      [28, 68, 122, -39, 28, 4],
      [53, 73, 109, -33, 22, 4],
      [76, 85, 112, -31, 10, 3],
      [105, 109, 126, -25, 4, 3],
      [111, 111, 125, -23, 1, 3],
    ],
    b.zinc,
  )
  receiving(b, 'QUENCH', 80, 44, 59, 29, 12.9, -1)
  if (!mid) return
  office(b, 'TREATMENT', 12, 47, 44)
  manifold(b, -96, 4, 9.02, 44)
  chiller(b, -112, 44)
  chiller(b, 112, 44)
  ribbon(b, tile.vent, [102, 8.44, 44], [119, 8.44, 44], 3.36, 1.06, 8.43)
  for (const i of [-3, -2, -1, 0, 1, 2, 3]) {
    const x = 12 + i * 7
    t.beam(p.frame, [x - 24, 81, 27], [x + 3, 137, 15], 4.54, 5.61)
    t.beam(i === 0 ? b.fire : b.zinc, [x - 24, 84, 30.37], [x + 3, 141, 18.58], 2.61, 1.91)
  }
  for (const x of [-20, 1, 22]) {
    feed(
      b,
      [
        [x, 84, 13],
        [x, 84, 40],
        [x, 132, 40],
        [x, 132, 21],
      ],
      2.42,
      8.17,
      ice ? p.trim : b.rail,
    )
    t.box(p.frame, [x, 102, 29.81], [9.56, 6.88, 25.74])
    t.box(b.lamp, [x, 103.22, 42.64], [7.27, 0.46, 0.58])
  }
  // Quench control rooms follow the pressure duct in plan. Independent
  // level survey lines keep each floor horizontal along the rising duct.
  for (const [x, y] of [[-96, 64], [-87, 72], [-78, 80]]) {
    const at = (a: number): V => [a, y, 23 + ((a + 98) * 7) / 36]
    ribbon(b, tile.offices, at(x), at(x + 7), 8.11, 1.22)
  }
  lookout(b, -96, 16, 12.41, 44, 6.44)
  for (const x of [-83, -57, -31, -5]) intake(b, x, 2.01, 44, 18.72, 5.62)
  girder(b, [-12, 114, -29], [64, 132, -36], 9.4, 1.47, 8, p.trim)
  ribbon(b, tile.vent, [62, 23, -55], [-92, 23, -55], 4.56, 1.86, 9.27)
  if (!fine) return
  stage(b, -95, 14, 11.17, 44)
  for (const x of [-89, -75, -61, -47]) {
    const y = 88 + (x + 89) * 0.818
    t.box(p.frame, [x, y, 25.2], [4.54, 13.2, 12.13], 0.56)
    t.box(p.trim, [x, y + 1.32, 31.2], [3.17, 7.71, 2.27], 0.37)
    t.box(b.signal, [x, y + 1.19, 32.34], [0.84, 5.8, 0.33])
  }
  for (const x of [18, 28, 38, 48]) {
    t.beam(p.rib, [x - 5, 117, -39], [x + 6, 148, -51], 4.42, 4.46, 0.33)
    t.box(b.brick, [x - 5, 117, -41], [7.56, 6.96, 8.33], 0.61)
  }
}
