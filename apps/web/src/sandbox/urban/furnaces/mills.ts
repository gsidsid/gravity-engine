import { tile } from '../../port/kit'
import { type V, Y } from '../../vessel/geometry'
import { type Site, hall, both, ribbon, serviceBay } from '../valley/frame'
import { intake } from '../valley/inlets'
import { cast, feed, girder, lookout, stage } from './casting'
import { receiving } from './door'
import { office } from './offices'
import { chiller, manifold } from './works'

// Lamination line. The thickness of the daylight catchers follows three
// separate press beds; the short upright face of each is the northlight.
// A raised scrap conveyor lets the service vehicles cross below.
export function pressline(b: Site) {
  const { t, p, dry, ice, mid, fine } = b
  cast(
    b,
    [b.retaining, p.frame, b.brick],
    [
      [0, -86, 80, -37, 23, 5],
      [7, -86, 80, -37, 23, 5],
      [13, -82, 77, -33, 23, 3],
      [23, -82, 77, -33, 23, 3],
    ],
    p.dark,
  )
  const bays = [
    [-81.46, -44, -27, 43, 15],
    [-35, 11, 29, 57, 18],
    [21, 59, 78, 48, 15],
  ]
  for (const [l, x, r, h, z] of bays) {
    // Glass faces the short steep shoulder. The long face is backed by
    // deep folded aluminium or angled sand shields in the dry district.
    hall(
      b,
      [ice ? p.flank : dry ? p.rib : b.zinc, p.frame, p.trim],
      [
        [l, 22, 26, -32, z],
        [x - 7, 21, h - 1, -30, z],
        [x, 21, h, -29, z],
        [r, 22, 25, -27, z],
      ],
      false,
      1.46,
    )
    if (!mid) continue
    ribbon(b, tile.vent, [l + 3, 23, z], [x - 4, 23, z], 4.21, 1.21, 8)
    for (const c of [-26, -5, z - 3]) {
      t.beam(p.rib, [x - 0.13, h - 0.47, c], [r - 0.39, 25, c], 1.52, 1.25)
      t.beam(b.zinc, [l + 1, 26, c], [x - 7, h - 1, c], 1.13, 0.97)
    }
    for (const s of [0, 1]) {
      const a = x + 1,
        slope = (h - 25) / (r - x)
      const q = r - 1.83
      const at = (xx: number, d: number): V => [xx, h - (xx - x) * slope + 0.63, d]
      const back = s ? -4 : -25,
        front = s ? z - 4 : -7
      t.face([at(a, back), at(a, front), at(q, front), at(q, back)], p.glass, Y)
      for (const depth of [back, front]) t.beam(p.frame, at(a, depth), at(q, depth), 1.73, 1.21)
      if (fine) {
        for (let i = 1; i < 6; i++) {
          const v = a + ((q - a) * i) / 6
          t.beam(ice ? p.trim : b.rail, at(v, back), at(v, front), 0.28, 0.53)
        }
      }
    }
  }
  // Ventilation stacks share a throat with the tallest roof. The
  // atmospheric flue is side-fed; the upper lip stays exactly 63m.
  cast(
    b,
    [p.dark, b.brick, p.frame],
    [
      [34, -13, 5, -31, -14, 1],
      [54, -10, 4, -29, -15, 2],
      [61, -12, 5, -30, -13, 1],
      [63, -12, 5, -30, -13, 1],
    ],
    b.zinc,
  )
  hall(
    b,
    [b.zinc, b.brick, p.frame],
    [
      [38, 17, 25, 9, 25],
      [68, 12, 19, 11, 30],
      [86, 0, 12, 10, 30],
    ],
    false,
    1.84,
  )
  receiving(b, 'STRIPWORKS', -39, 23, 37, 16.8, 9.8)
  if (!mid) return
  // Blank stock arrives on the right. The offcuts are returned below
  // the elevated belt, with a smaller cleared door for maintenance.
  office(b, 'RECLAIM', -79, -55.5, 23, true)
  chiller(b, 34.5, 23)
  manifold(b, -13, 25, 1.09, 23)
  ribbon(b, tile.service, [43, 0.34, 23], [65, 0.34, 23], 4.37, 1.06, 7.48)
  t.box(b.brick, [54, 5.41, 24.61], [23.66, 1.17, 4.04])
  t.box(b.lamp, [54, 4.96, 26.61], [17.26, 0.25, 0.29])
  lookout(b, -11, 27.21, 12.5, 23, 6.45)
  for (const u of [-2, 14]) intake(b, u, 2.2, 23, 11.63, 6.9)
  const rim: V = [-3.5, 59, -12.88]
  t.box(p.frame, rim, [12.5, 1.27, 2.82])
  t.box(b.fire, [-3.5, 59, -11.43], [10.5, 0.38, 0.237])
  for (const x of [-69, 32]) {
    feed(
      b,
      [
        [x, 15, 18],
        [x, 15, 29],
        [x, 29, 29],
        [x, 29, 13],
      ],
      1.16,
      3.64,
    )
    t.box(p.frame, [x, 15, 24.1], [5.46, 5.22, 4.84])
    t.box(p.frame, [x, 29, 14.61], [5.36, 5.78, 4.92])
  }
  ribbon(b, tile.offices, [69, 10, 30], [83, 5, 30], 3.41, 1)
  ribbon(b, tile.vent, [73, 14, -33], [-77, 14, -33], 3.14, 0.92, 10.3)
  girder(b, [-67, 17.85, -33.58], [68, 17.85, -33.58], 3.99, 1.22, 14)
  if (!fine) return
  stage(b, -11, 27, 10.6, 23)
  for (const [l, x, , h, z] of bays) {
    const n = Math.ceil((x - 7 - l) / 4.3)
    for (let k = 1; k < n; k++) {
      const a = l + ((x - 7 - l) * k) / n,
        y = 26 + ((h - 27) * k) / n
      t.beam(b.zinc, [a, y - 0.14, -28], [a, y - 0.14, z + 0.32], 0.684, 0.581)
      if (dry) t.beam(p.frame, [a, y + 0.11, -28.09], [a, y + 0.11, z + 0.49], 0.811, 0.32)
      t.beam(k === 1 ? p.trim : p.flank, [a, 24, z + 0.16], [a, y, z], 0.67, 1.44)
    }
  }
  for (const x of [47, 54, 61]) {
    t.box(p.frame, [x, 9.44, 23.81], [3.34, 15.66, 5.22], 0.65)
    t.box(b.signal, [x, 10.14, 26.45], [0.24, 10.01, 0.29])
  }
}

// A pair of refractory banks turn their slopes toward an open pouring
// channel. Reversible cranes cross the trench; the roof is never drawn
// across the hot slot, even in the distant silhouette.
export function melt(b: Site) {
  const { p, t, mid, fine } = b
  cast(
    b,
    [b.retaining, b.brick, p.frame],
    [
      [0, -106, 101, -49, 37, 5],
      [9, -106, 101, -49, 37, 5],
      [17, -101, 106, -43, 37, 5],
      [23, -101, 106, -43, 37, 5],
    ],
    p.dark,
  )
  hall(
    b,
    [p.rib, b.brick, p.frame],
    [
      [-96, 22, 32, -39, -14],
      [-56, 21, 84, -46, -14],
      [-12, 21, 91, -46, -14],
      [32, 21, 78, -46, -14],
      [93, 22, 38, -41, -14],
    ],
    true,
    5.13,
  )
  hall(
    b,
    [b.zinc, p.frame, p.trim],
    [
      [-83, 22, 27, 4, 25],
      [-68, 21, 39, 4, 32],
      [-2, 21, 61, 4, 32],
      [59, 21, 58, 4, 32],
      [97, 22, 35, 4, 27],
    ],
    true,
    4.82,
  )
  const front = mid ? [-69, -31, 5, 38, 70] : [-47, 39]
  for (const u of front) {
    t.beam(p.dark, [u, 21.7, -5], [u, 28, -5], 18.74, 12.7)
    t.beam(b.fire, [u, 27.9, -10], [u, 27.9, 0.2], 0.81, 8.88)
  }
  for (const c of [-43, 42]) {
    t.beam(p.trim, [c, 50, -23], [c, 50, 9.51], 3.27, 4.87)
    if (mid) girder(b, [c, 50, -22], [c, 50, 10], 8.64, 1.42, 6, b.zinc)
  }
  receiving(b, 'MELT SIX', 45, 37, 49, 23, 11, -1)
  if (!mid) return
  office(b, 'ASSAY', -20.5, 14, 37)
  manifold(b, -85, -25, 1.56, 37)
  chiller(b, 72, 37)
  serviceBay(b, 'assay', [81, 1.44, 37], [94, 1.44, 37], 5.31, 1.46)
  manifold(b, 66, 94, 8.57, 37)
  const count = b.dry ? 7 : 5
  for (let j = 0; j < count; j++) {
    const x = -57 + j * (99 / (count - 1))
    const y = x < 0 ? 31 + (x + 57) * 0.31 : 48
    t.beam(b.retaining, [x, 22, 35], [x, y, 30], 3.46, 3.11)
    t.box(b.brick, [x, y, 32], [5.19, 5.76, 4.5])
    t.box(b.fire, [x, y, 34.21], [2.32, 0.217, 0.26])
    if (fine) {
      t.beam(p.dark, [x, 23, 36.63], [x, y, 31.91], 0.54, 1.84)
      t.pipe(b.rail, [x - 2.47, y - 1.14, 34.04], [x + 2.47, y - 1.14, 34.04], 0.82, 10)
    }
  }
  lookout(b, -86, 12, 14, 37, 5.4)
  for (const x of [-72, -52, -32]) intake(b, x, 3.1, 37, 15.38, 6.05)
  ribbon(b, tile.vent, [31, 30, -46], [-55, 30, -46], 6.82, 1.73, 9)
  for (const z of [-12.61, 2.61]) {
    t.pipe(p.trim, [-77, 34, z], [82, 34, z], 1.78, fine ? 16 : 7)
    t.pipe(b.zinc, [-74, 38, z], [79, 38, z], 1.73, fine ? 16 : 7)
    for (const u of [-51, -15, 29, 55]) {
      t.box(p.frame, [u, 35, z], [3.57, 10.11, 5.97])
      t.box(b.fire, [u, 35, z + (z < 0 ? 3 : -3)], [1.91, 3.71, 0.28])
    }
  }
  for (const x of [-47, -23, 2, 27])
    feed(
      b,
      [
        [x, 35, -21],
        [x, 35, -11],
        [x, 69, -11],
        [x, 69, -19],
      ],
      1.65,
      4.76,
      b.rail,
    )
  if (!fine) return
  stage(b, -87, 11, 12.4, 37)
  for (const x of [-48, -35, -22, -9, 4, 17, 30])
    t.beam(b.zinc, [x, 42, -46.13], [x, 65, -46.13], 1.31, 1.68, 0.12)
  for (const x of [-43, 42]) {
    t.box(p.frame, [x, 46.57, -5], [6.2, 4.23, 8.17], 0.41)
    for (const s of both) t.pipe(b.zinc, [x + s * 1.63, 45, -5], [x + s * 1.63, 36, -5], 0.19, 8)
    t.box(b.brick, [x, 36, -5], [5.82, 1.38, 3.44], 0.26)
    t.box(b.lamp, [x, 35.34, -5], [4.12, 0.24, 1.86])
  }
}
