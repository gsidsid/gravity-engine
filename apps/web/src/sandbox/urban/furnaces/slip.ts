import { tile } from '../../port/kit'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Site, both, hall, ribbon } from '../valley/frame'
import { intake } from '../valley/inlets'
import { cast, feed, girder, lookout, panes, stage } from './casting'
import { receiving } from './door'
import { rigging, shear } from './quays'

// One-sided ship lift. The box jib is built around two independent rails
// and the cable returns pass through a single shear head. The opposite
// end carries the winch house. The keel remains clear of the street.
export function slip(b: Site) {
  const { t, p, mid, fine, ice, dry } = b
  cast(
    b,
    [b.retaining, p.rib, panes(p.frame), b.brick],
    [
      [0, -137, -12, -67, 49, 5],
      [12, -137, -12, -67, 49, 5],
      [25, -133, -19, -59, 49, 4],
      [34, -133, -19, -59, 49, 4],
      [39, -118, -28, -53, 34, 4],
    ],
    p.frame,
  )
  // An inclined mast rises through the winches. The two feet of the
  // mast and the two lines of stays are separate in plan as in elevation.
  for (const z of [-34, 13]) {
    cast(
      b,
      [p.frame, b.brick, p.flank, p.trim],
      [
        [26, -98, -35, z - 12, z + 12, 4],
        [44, -94, -34, z - 11, z + 11, 3],
        [84, -70, -39, z - 8, z + 8, 3],
        [108, -56, -41, z - 6, z + 6, 2],
        [118, -53, -42, z - 6, z + 6, 2],
      ],
      p.dark,
    )
    t.beam(dry ? p.trim : b.zinc, [-117, 68, z], [-48, 113, z], 2.11, 1.93)
    t.beam(p.flank, [-48, 113, z], [104, 90, z], 2.11, 1.72)
  }
  hall(
    b,
    [p.dark, p.frame, p.trim],
    [
      [-132, 54, 74, -47, 23],
      [-105, 52, 74, -51, 25],
      [-66, 59, 71, -48, 23],
      [-9, 67, 80, -43, 22],
      [103, 78, 92, -41, 20],
      [137, 81, 89, -31, 10],
    ],
    true,
    3.01,
  )
  // Paired skids cradle a tapered hull. The service trench between the
  // skids is open, with structural cradles at the actual frame positions.
  for (const z of [-32, 17]) {
    hall(
      b,
      [b.zinc, b.retaining, p.trim],
      [
        [-22, 0, 14, z - 15, z + 14],
        [29, 0, 15, z - 13, z + 10],
        [103, 0, 13, z - 12, z + 12],
        [130, 0, 6, z - 8, z + 9],
      ],
      false,
      1.43,
    )
  }
  t.loft(
    b.zinc,
    [
      [-9, 8, 17, 3],
      [15, 11, 24, 5],
      [67, 13, 26, 7],
      [98, 9, 17, 6],
      [119, 3, 7, 2],
    ],
    [0, 24, -7],
  )
  receiving(b, 'DRYDOCK', -86, 49, 67, 27, 15, 1)
  if (!mid) return
  rigging(b)
  for (const z of [-34, 13]) {
    girder(b, [-16, 65, z], [116, 78, z], 6.47, 1.41, 12, p.rib)
    const q = z + 3.47
    t.beam(p.trim, [-12, 63.18, q], [109, 76.11, q], 1.26, 2.42)
    for (const x of [67, 83]) {
      t.pipe(p.dark, [x, 73, q], [x, 47, q], 0.47, fine ? 10 : 6)
      t.pipe(b.rail, [x, 73, q + 1.32], [x, 47, q + 1.32], 0.22, fine ? 9 : 6)
    }
    t.box(b.brick, [75, 74, q], [28, 8.18, 7.76], fine ? 0.63 : 0)
    t.box(b.zinc, [75, 47, q], [25, 4.15, 6.16], fine ? 0.45 : 0)
    for (const x of [11, 42, 79]) {
      t.box(p.frame, [x, 15, z], [8.26, 8.36, 18.64])
      t.beam(p.trim, [x, 14, z], [x, 25, z + (z > 0 ? -5.21 : 6.43)], 5.48, 5.64)
      t.box(b.lamp, [x, 14.66, z + 9.31], [5.37, 0.31, 0.27])
    }
  }
  t.box(p.frame, [75, 46, -6], [26, 4.22, 55], fine ? 0.78 : 0)
  for (const u of [67, 83]) {
    t.pipe(b.zinc, [u, 45, -6], [u, 34, -6], 0.68, 10)
    t.box(b.retaining, [u, 37, -6], [7, 3.67, 24], fine ? 0.49 : 0)
  }
  ribbon(b, tile.vent, [-129, 59, 23.31], [-109, 59, 24.71], 8.53, 1.83)
  for (const x of [-115, -50, -34]) intake(b, x, 4, 49, 13.22, 8.33)
  lookout(b, -121, -33, 20, 49, 4.3)
  for (const x of [-102, -73, -44])
    feed(
      b,
      [
        [x, 28, -48],
        [x, 28, -61],
        [x, 65, -61],
        [x, 65, -40],
      ],
      2.71,
      7.61,
    )
  // The rail rises continuously. Each of its three control rooms bears on
  // a separate level sill, looking out over the ship rather than into the jib.
  for (const [l, r, y] of [[-5, 23, 72], [25, 53, 75.1], [55, 90, 78.08]]) {
    const z = 22 - (r + 9) / 56
    ribbon(b, tile.offices, [l, y, z], [r, y, z], 5.45, 1.46)
  }
  if (!fine) return
  stage(b, -121, -33, 18.51, 49)
  for (const z of [-34, 13]) {
    const centre: V = [-48, 112, z]
    t.turn(
      p.dark,
      centre,
      [
        [-7, 0],
        [-7, 4.83],
        [7, 4.83],
        [7, 0],
      ],
      20,
      [Z, X, Y],
    )
    for (const s of both) {
      t.pipe(p.trim, [-48, 112, z + s * 6.73], [-48, 112, z + s * 7.48], 3.29, 16)
      t.pipe(b.rail, [-48, 112, z + s * 7.32], [-48, 112, z + s * 7.85], 1.19, 8)
    }
    for (const dy of [-2.14, 1.64]) {
      t.pipe(b.rail, [-119, 68 + dy, z + 2], [-48, 112 + dy, z + 2], 0.296, 8)
      t.pipe(b.rail, [-48, 112 + dy, z + 2], [107, 89 + dy, z + 2], 0.296, 8)
    }
  }
  for (let i = 0; i < 8; i++) {
    const x = 8 + 11 * i
    t.loft(
      i === 1 || i === 6 ? p.trim : p.frame,
      [
        [-0.58, 12.86, 25.31, 6],
        [0.58, 12.86, 25.31, 6],
      ],
      [x, 24, -7],
    )
    t.box(b.zinc, [x, 23, 18], [2.02, 6.01, 2.57], 0.37)
  }
  t.box(ice ? p.trim : b.signal, [75, 46.31, 21.27], [16, 0.52, 0.872])
}

// The pressure line has a real stepped die and a through bore around a
// mandrel. Narrow ribbons of incandescent product run out over rollers.
export function rolls(b: Site) {
  const { t, p, dry, ice, mid, fine } = b
  cast(
    b,
    [b.retaining, b.brick, panes(p.rib, tile.ribbon), p.frame],
    [
      [0, -141, 8, -51, 39, 5],
      [9, -141, 8, -51, 39, 5],
      [22, -135, -9, -44, 39, 4],
      [28, -135, -9, -44, 39, 4],
      [34, -129, -16, -42, 33, 4],
    ],
    p.dark,
  )
  cast(
    b,
    [b.retaining, p.frame, p.flank],
    [
      [0, -132, -86, -42, 31, 4],
      [31, -127, -77, -39, 29, 4],
      [71, -113, -83, -33, 23, 4],
      [82, -103, -79, -31, 19, 4],
    ],
    b.brick,
  )
  t.turn(
    dry ? p.flank : b.zinc,
    [-27, 49, -6],
    mid
      ? [
          [-67, 0],
          [-67, 19],
          [-54, 23],
          [-42, 23],
          [-38, 19],
          [9, 19],
          [17, 24],
          [26, 24],
          [36, 13],
          [36, 7],
          [21, 7],
        ]
      : [
          [-67, 18],
          [12, 18],
          [23, 24],
          [36, 13],
          [36, 6],
        ],
    fine ? 40 : mid ? 20 : 8,
  )
  for (const z of [-23, 11]) {
    hall(
      b,
      [b.zinc, b.retaining, p.trim],
      [
        [-11, 0, 31, z - 13, z + 11],
        [25, 0, 29, z - 10, z + 10],
        [97, 0, 28, z - 9, z + 9],
        [139, 0, 17, z - 6, z + 7],
      ],
      false,
      2.78,
    )
  }
  // Compression leaves the die along the axis of the roller train.
  hall(
    b,
    [p.dark, b.brick, p.rib],
    [
      [1, 43, 55, -14, 2],
      [23, 43, 55, -14, 2],
      [108, 42, 54, -14, 2],
      [141, 30, 48, -12, 0],
    ],
    false,
    2.22,
  )
  // In the distance the bearings and the first roller form one silhouette.
  for (const x of [20, 76, 116])
    t.box(p.frame, [x, x > 100 ? 32.5 : 35, -6], [5.3, x > 100 ? 24 : 19, 44])
  receiving(b, 'ALLOY', -58, 39, 51, 17.43, 11)
  if (!mid) return
  shear(b)
  for (const x of [-67, -26, -7.74]) {
    t.turn(
      ice ? p.trim : b.brick,
      [x, 49, -6],
      [
        [-3, 17],
        [-3, 22],
        [-2, 25],
        [2, 25],
        [3, 22],
        [3, 17],
      ],
      fine ? 36 : 16,
    )
    for (const z of [-27, 15]) {
      t.box(p.frame, [x, 37, z], [11.18, 20.15, 10.82], fine ? 0.71 : 0)
      t.pipe(b.rail, [x, 44, z], [x, 53, z], 4.07, fine ? 18 : 9)
    }
  }
  for (const z of [-23, 11]) {
    girder(b, [18, 30, z], [119, 30, z], 8, 1.13, 10)
    for (let j = 0; j < 7; j++) t.box(p.trim, [18 + j * 16, 30, z], [3.09, 10.56, 5.16])
  }
  t.beam(b.fire, [11, 50, 2.17], [108, 49, 2.17], 1.71, 0.52)
  for (const x of [29, 46, 61, 88, 102]) {
    t.pipe(b.rail, [x, 39, -27], [x, 39, 15], 4.17, fine ? 18 : 9)
    t.pipe(b.brick, [x, 39, 14.74], [x, 39, 16.96], 2.64, fine ? 18 : 9)
    t.pipe(b.signal, [x, 39, 16.82], [x, 39, 17.2], 1.12, fine ? 12 : 7)
  }
  lookout(b, -122, -19, 16.46, 39, 4.74)
  for (const x of [-113, -91, -29]) intake(b, x, 3.14, 39, 12.37, 7.12)
  for (const x of [-104, -94]) {
    feed(
      b,
      [
        [x, 39, -26],
        [x, 39, -45],
        [x, 69, -45],
        [x, 69, -25],
      ],
      2.28,
      6.13,
    )
    t.box(b.brick, [x, 55, -41], [7.88, 7.41, 13.45])
  }
  if (!fine) return
  stage(b, -121, -21, 15.71, 39)
  for (const z of [-26, 14])
    for (const h of [42, 56]) {
      t.pipe(p.frame, [-83, h, z], [-11, h, z], 0.714, 11)
      for (const x of [-69, -34, -17]) t.pipe(b.zinc, [x, h, z], [x + 2, h, z], 1.19, 11)
    }
  for (let j = 0; j < 6; j++) {
    const x = 27 + j * 14
    const y = 43 - (x - 23) / 85
    t.beam(b.rail, [x, y, -15], [x, y, 3], 0.674, 0.93)
  }
}
