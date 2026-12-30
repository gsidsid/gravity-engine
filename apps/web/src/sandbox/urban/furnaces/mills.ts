import { pressDeck } from '../../citykit/fitout/rainDeck'
import { tile } from '../../port/kit'
import { type Site, both, ribbon, serviceBay } from '../valley/frame'
import { intake } from '../valley/inlets'
import { cast, feed, girder, lookout, panes, stage } from './casting'
import { receiving } from './door'
import { office } from './offices'
import { scrubber, shoe } from './toolroom'
import { chiller, manifold } from './works'

// Lamination line. Independent press frames carry the transfer deck,
// the pulpit over the deep draw press and the outfeed exchanger.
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
  // Each head has a paired set of guides, an undercut behind the
  // crown beam, and a clear lift path for the removable tool cassette.
  const bays = [
    [-81.46, -36.8, 39.8, 15],
    [-35, 19.8, 53.4, 18],
    [21.3, 77.28, 44.3, 15],
  ]
  for (const [l, r, h, z] of bays) {
    const centre = (l + r) / 2, span = r - l
    const pulpit = h > 50
    const filterX = pulpit ? centre : centre + (l < 0 ? -6 : 9)
    const filterZ = pulpit ? 5.61 : -18.73
    cast(
      b,
      [p.rib, ice ? p.flank : dry ? b.brick : b.zinc, pulpit ? panes(p.frame, tile.offices) : p.frame, p.rib],
      [
        [22.37, l, r, -31.86, z, 3.73],
        [30.4, l, r, -31.86, z, 3.73],
        [h - 6.37, l + 2.18, r - 2.18, -29.15, z - 1.83, 2.72],
        [h - 1.42, l + 1.23, r - 1.23, -30.63, z + 0.61, 3.17],
        [h, l + 1.23, r - 1.23, -30.63, z + 0.61, 3.17],
      ],
      p.dark,
      'workshop',
      false,
      rim => pressDeck(b, rim, filterX, filterZ, !pulpit && l < 0 ? 1 : -1),
    )
    for (const x of [l + 7.08, r - 7.08]) {
      shoe(b, p.frame, x, z + 0.69, 22.69, h + 0.67, 5.43, 5.96, 1.24)
      shoe(b, ice ? b.zinc : b.brick, x, z + 0.74, h - 3.27, h - 0.58, 6.52, 7.19, 1.43)
      if (!mid) continue
      t.box(p.dark, [x, (h + 20.9) / 2, z + 3.68], [2.78, h - 26.28, 0.64])
      t.box(b.rail, [x, (h + 21.2) / 2, z + 4.18], [1.56, h - 26.13, 0.69], 0.21)
      if (!fine) continue
      for (const u of both) {
        t.pipe(b.rail, [x + 1.41 * u, h - 1.96, z + 4.19], [x + 1.41 * u, h - 1.96, z + 4.65], 0.43, 10)
        t.box(p.trim, [x + 1.44 * u, 27.26, z + 3.63], [0.44, 3.21, 0.38])
      }
    }
    scrubber(b, filterX, h, filterZ)
    if (pulpit) {
      if (fine) stage(b, l + 10, r - 10, h - 6.13, z - 1.09)
    } else {
      cast(
        b,
        [p.rib, panes(b.rail, tile.glazing), p.frame],
        [
          [h - 0.24, l + 8, r - 8, -6, 6, 1.52],
          [h + 1.17, l + 8, r - 8, -6, 6, 1.52],
          [h + 4.61, l + 7.43, r - 7.43, -6.73, 6.93, 1.89],
          [h + 5.44, l + 7.43, r - 7.43, -6.73, 6.93, 1.89],
        ],
        b.zinc,
        'air',
        true,
      )
    }
    if (!mid) continue
    ribbon(b, tile.vent, [l + 10.42, 24.21, z], [r - 10.42, 24.21, z], 4.21, 1.21, 8)
    t.box(p.frame, [centre, 29.1, z + 0.71], [span - 16.61, 1.46, 3.13], 0.21)
    t.box(p.trim, [centre, 28.96, z + 2.28], [span - 20.76, 0.33, 0.22])
    if (fine)
      for (const depth of [-24, -8, 9])
        t.box(b.rail, [l + 0.81, (h + 23) / 2, depth], [2.57, h - 23.42, 1.48], 0.26)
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
    'stove',
    true,
  )
  // The scrap elevator is the end bearing for an enclosed return
  // conveyor. The undercroft remains open above the line of dock doors.
  cast(
    b,
    [b.retaining, b.brick, p.frame],
    [
      [0, 67.84, 86, 10.28, 30, 2.11],
      [7.92, 67.84, 86, 10.28, 30, 2.11],
      [16.53, 68.46, 85.42, 11.15, 29.48, 1.77],
      [21.38, 68.46, 85.42, 11.15, 29.48, 1.77],
    ],
    b.zinc,
    'rail',
    true,
  )
  cast(
    b,
    [p.frame, dry ? p.rib : b.zinc, p.flank],
    [
      [13.27, 38, 71.36, 15.71, 28.16, 1.36],
      [14.52, 38, 71.36, 15.71, 28.16, 1.36],
      [19.39, 38, 71.36, 15.71, 28.16, 1.36],
      [20.24, 38, 71.36, 15.71, 28.16, 1.36],
    ],
    p.frame,
    'rail',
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
  t.box(p.frame, [-3.5, 59, -13.91], [12.5, 1.27, 5.22])
  t.box(b.fire, [-3.5, 59, -11.27], [10.5, 0.38, 0.237])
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
  ribbon(b, tile.offices, [69.94, 9.13, 30], [83.84, 9.13, 30], 3.41, 1)
  ribbon(b, tile.vent, [73, 14, -33], [-77, 14, -33], 3.14, 0.92, 10.3)
  girder(b, [-67, 17.85, -33.58], [68, 17.85, -33.58], 3.99, 1.22, 14)
  if (!fine) return
  stage(b, -11, 27, 10.6, 23)
  for (const x of [47, 54, 61]) {
    t.box(p.frame, [x, 9.74, 23.81], [3.34, 8.16, 5.22], 0.65)
    t.box(b.signal, [x, 10.14, 26.45], [0.24, 5.51, 0.29])
  }
}

// A pair of refractory banks face each other across an open pouring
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
  // The first bank is a continuous exhaust trunk. Alternate paired
  // flues leave three axial slots where the main runs turn into it.
  cast(
    b,
    [p.rib, b.brick, p.frame, b.retaining],
    [
      [22.42, -96, 93, -46, -14, 3.86],
      [42.3, -68, 62, -46, -14, 3.62],
      [67.38, -60, 39, -45.26, -15.17, 3.16],
      [74.21, -57, 37, -44.29, -15.93, 2.46],
      [78.32, -57, 37, -44.29, -15.93, 2.46],
    ],
    p.frame,
    'stove',
  )
  for (const x of [-43, -10, 23]) {
    const h = x === -10 ? 91 : 87.62
    cast(
      b,
      [b.ice ? p.flank : b.brick, p.rib, b.zinc],
      [
        [77.54, x - 11, x + 11, -41, -19, 2.36],
        [h - 4.34, x - 9, x + 9, -39, -21, 2.03],
        [h - 2.34, x - 10.36, x + 10.36, -40.36, -19.64, 2.54],
        [h, x - 10.36, x + 10.36, -40.36, -19.64, 2.54],
      ],
      p.dark,
      'air',
      true,
    )
    if (!mid) continue
    t.box(p.frame, [x, h - 3.39, -20.31], [13.19, 1.44, 1.74])
    t.box(b.fire, [x, h - 3.28, -19.47], [10.46, 0.27, 0.36])
  }
  // The crane rails run across the shoulders of the casting bank.
  // Operators sit above the refractory, outside the two travel lanes.
  cast(
    b,
    [b.retaining, b.brick, p.frame],
    [
      [22.67, -83, 97, 4, 32, 4.24],
      [39.34, -70, 71, 4, 32, 3.74],
      [50.66, -67, 68, 4.78, 31.21, 3.93],
      [53.37, -67, 68, 4.78, 31.21, 3.93],
    ],
    b.zinc,
    'stove',
  )
  cast(
    b,
    [p.frame, panes(b.zinc, tile.offices), p.rib],
    [
      [52.16, -32, 29.63, 7, 29, 2.84],
      [55, -32, 29.63, 7, 29, 2.84],
      [60.15, -32.85, 30.48, 6.12, 29.88, 3.14],
      [61, -32.85, 30.48, 6.12, 29.88, 3.14],
    ],
    p.frame,
    'workshop',
    true,
  )
  for (const x of [-54, 55]) scrubber(b, x, 53.37, 20.71)
  const front = [-69, -31, 5, 38, 70]
  for (const u of front) {
    t.beam(p.dark, [u, 21.7, -5], [u, 28, -5], 18.74, 12.7)
    t.beam(b.fire, [u, 27.9, -10], [u, 27.9, 0.2], 0.81, 8.88)
  }
  for (const c of [-43, 42]) {
    t.beam(p.trim, [c, 50, -23], [c, 50, 9.51], 3.27, 4.87)
    girder(b, [c, 50, -22], [c, 50, 10], 8.64, 1.42, 6, b.zinc)
    t.box(p.frame, [c, 54.62, 8.57], [7.68, 8.93, 5.91], 0.67)
    t.box(p.frame, [c, 54.42, -15.86], [7.81, 9.64, 6.83], 0.72)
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
    const y = 48
    shoe(b, b.retaining, x, 32.93, 22.38, y, 4.82, 5.16, 0.86)
    t.box(b.brick, [x, y, 33.26], [6.39, 5.76, 6.43], 0.72)
    t.box(b.fire, [x, y, 36.47], [2.32, 0.217, 0.26])
    if (fine) {
      t.beam(p.dark, [x, 23.3, 35.54], [x, y - 0.43, 35.54], 0.54, 1.84)
      t.pipe(b.rail, [x - 2.47, y - 1.14, 36.21], [x + 2.47, y - 1.14, 36.21], 0.82, 10)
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
