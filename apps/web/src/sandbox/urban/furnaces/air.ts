import { tile } from '../../port/kit'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Site, both, ribbon, serviceBay } from '../valley/frame'
import { intake } from '../valley/inlets'
import { cast, feed, girder, lookout, panes, stage } from './casting'
import { filterBank, purge } from './airbank'
import { receiving } from './door'
import { office } from './offices'
import { chiller, manifold } from './works'

// Two full-height filter trains straddle an open inspection bridge.
// Both stand directly over the common plenum and outboard return ducts.
export function throat(b: Site) {
  const { t, p, mid, fine } = b
  cast(
    b,
    [b.retaining, b.brick, p.frame, panes(b.zinc, tile.glazing)],
    [
      [0, -82, 82, -60, 44, 4],
      [8, -82, 82, -60, 44, 4],
      [21, -76, 76, -54, 44, 3],
      [29, -68, 68, -49, 38, 5],
      [36, -68, 68, -49, 38, 5],
    ],
    p.dark,
    'air',
  )
  for (const s of both) filterBank(b, s)
  for (const z of [-4, 6]) girder(b, [-31, 70, z], [31, 70, z], 7.75, 1.59, 8, b.brick)
  t.box(b.zinc, [0, 71, 1], [59, 1.05, 12.31])
  t.box(p.frame, [-2.6, 75.1, 3.3], [14.02, 8.45, 9.77], mid ? 0.71 : 0)
  receiving(b, 'MISTRAL', 0, 44, 60, 19.31, 12.67, -1)
  if (!mid) return
  // The projection beside the loading door is a filter sampling room.
  office(b, 'FILTERS', 16.48, 29.09, 51)
  cast(
    b,
    [b.zinc, p.frame],
    [
      [0, 15.81, 29.29, 41.14, 51, 0.84],
      [6.47, 15.81, 29.29, 41.14, 51, 0.84],
      [7.47, 16.17, 28.84, 41.14, 50.61, 0.84],
    ],
    p.trim,
    'air',
  )
  chiller(b, -70.21, 44)
  manifold(b, -61, -25, 1.56, 44)
  manifold(b, 38, 64, 1.56, 44)
  serviceBay(b, 'filter', [65, 1.17, 44], [76, 1.17, 44], 5.27, 1.38)
  for (const s of both) {
    for (const x of [36, 54]) intake(b, x * s, 4, 44, 12.47, 7.57)
    const [a, c] = s > 0 ? [29, 69] : [-69, -29]
    lookout(b, a, c, 14.68, 44, 4.2)
    if (fine) stage(b, a, c, 13.24, 44)
  }
  for (const z of [-1.64, 3.22]) {
    t.pipe(b.rail, [-27, 68, z], [27, 68, z], 1.64, fine ? 18 : 10)
    for (const x of [-19, -5, 9, 23])
      t.box(p.frame, [x, 69, z], [1.78, 5.57, 4.38], 0.43)
  }
  ribbon(b, tile.offices, [-8.63, 74.3, 8.185], [3.63, 74.3, 8.185], 2.82, 0.46)
  if (!fine) return
  stage(b, -9, 3, 73.35, 8.185)
  for (const s of both)
    for (const x of [32, 55]) {
      feed(
        b,
        [
          [s * x, 12, -44],
          [s * x, 12, -58],
          [s * x, 48, -58],
          [s * x, 48, -33],
        ],
        1.17,
        4.5,
      )
      t.box(b.zinc, [x * s, 36, -54], [5.26, 3.18, 10.74])
    }
}

// The two rectification columns share one set of cold-box dimensions.
// Their lighter central return feeds the train on the right. The full
// liquid loop and every interstage ring use the same axis as the liner.
export function fractionator(b: Site) {
  const { t, p, mid, fine, dry, ice } = b
  const sides = fine ? 64 : mid ? 40 : 24
  cast(
    b,
    [b.retaining, p.flank, panes(b.zinc), b.brick],
    [
      [0, -119, 119, -63, 47, 5],
      [9, -119, 119, -63, 47, 5],
      [21, -113, 116, -57, 47, 4],
      [28, -113, 116, -57, 47, 4],
      [32, -109, 92, -56, 42, 4],
    ],
    b.zinc,
    'quench',
  )
  cast(
    b,
    [p.frame, b.brick, p.rib, p.frame],
    [
      [28, 5, 115, -49, 32, 5],
      [45, 5, 115, -49, 32, 5],
      [75, 14, 107, -46, 26, 4],
      [89, 18, 98, -44, 24, 5],
      [95, 20, 95, -41, 22, 4],
    ],
    p.dark,
    'quench',
    true,
  )
  purge(b)
  for (const x of [-75, -26]) {
    const centre: V = [x, 0, -12]
    const axes: [V, V, V] = [Y, Z, X]
    t.turn(
      ice ? p.flank : b.zinc,
      centre,
      [
        [29, 20],
        [40, 20],
        [43.5, 16.5],
        [120, 16.5],
        [122.5, 19],
        [133, 19],
        [136, 16],
        [136, 0],
      ],
      sides,
      axes,
    )
    if (!mid) continue
    for (const y of [52, 83, 113]) {
      t.turn(
        b.brick,
        centre,
        [
          [y - 2.1, 16.28],
          [y - 1.57, 17.36],
          [y + 1.57, 17.36],
          [y + 2.1, 16.28],
        ],
        sides,
        axes,
      )
      // The keeper on the interstage wrap is narrower than the two
      // middle-distance pixels of the gasket at the same radius.
      if (!fine) continue
      t.turn(
        p.frame,
        centre,
        [
          [y - 0.23, 17.2],
          [y - 0.23, 17.63],
          [y + 0.21, 17.63],
          [y + 0.21, 17.2],
        ],
        sides,
        axes,
      )
    }
    for (const s of both) {
      const q = x + s * 10
      t.beam(p.frame, [q, 36, 4], [q, 132, 4], 2.24, 1.81)
      for (const y of [52, 83, 113]) t.box(b.retaining, [q, y, 3], [4.44, 4.17, 6.46])
      t.pipe(dry ? b.rail : p.trim, [q, 35, 5.77], [q, 127, 5.77], 1.12, fine ? 16 : 7)
    }
    feed(
      b,
      [
        [x, 39, 1],
        [x, 39, 16],
        [x, 120, 16],
        [x, 120, 1],
      ],
      2.47,
      9.05,
    )
    for (const y of [54, 86, 109]) {
      t.box(p.frame, [x, y, 10.46], [6.6, 3.64, 15.73], fine ? 0.35 : 0)
      t.box(b.signal, [x, y, 18.21], [4.51, 0.47, 0.43])
    }
    if (!fine) continue
    t.turn(
      b.rail,
      centre,
      [
        [124, 17],
        [124, 20],
        [124.53, 20],
        [124.53, 17],
      ],
      32,
      axes,
    )
    for (let j = 0; j < 18; j++) {
      const a = (2 * Math.PI * j) / 18,
        u = x + 19.5 * Math.cos(a),
        v = -12 + 19.5 * Math.sin(a)
      // Each end is sunk in the continuous hoop.
      t.turn(
        b.rail,
        [u, 0, v],
        [
          [124.23, 0.117],
          [125.7, 0.117],
        ],
        6,
        axes,
      )
    }
    t.turn(
      p.trim,
      centre,
      [
        [125.56, 19.31],
        [125.56, 19.73],
        [125.77, 19.73],
        [125.77, 19.31],
      ],
      36,
      axes,
    )
  }
  // One horizontal head gallery sits across both pressure vessels.
  // The east plenum carries the return line down to the condenser.
  cast(
    b,
    [p.rib, p.flank, p.frame],
    [
      [130, -98, 0, -29, 1, 2.8],
      [135, -98, 0, -29, 1, 2.8],
      [144, -96, -2, -28, 0, 2.6],
      [147, -94, -4, -26, -2, 2.3],
    ],
    p.dark,
    'hoist',
    true,
  )
  t.box(b.zinc, [11, 124, -12], [63.14, 13.29, 16.73], 1.91)
  t.box(p.frame, [34, 106, -12], [16.36, 27.47, 17.81], 1.18)
  t.box(ice ? p.shell : b.brick, [34, 96, -12], [19.38, 5.74, 21.23], 1.42)
  for (const z of [-19, -5]) {
    t.box(p.rib, [20.5, 106, z], [3.72, 27.18, 4.21], 0.56)
    t.box(p.trim, [20.5, 94.5, z], [6.53, 6.21, 6.85], 0.77)
  }
  receiving(b, 'NITROGEN', 68, 47, 63, 24, 13.6, -1)
  if (!mid) return
  office(b, 'PURITY', 8, 35, 47)
  if (fine) manifold(b, -101, 2, 1.57, 47)
  else t.box(p.trim, [-49.5, 1.61, 47.57], [103, 0.83, 1.73])
  girder(b, [-88, 59, -10], [32, 59, -10], 12.4, 2.79, 11, p.trim)
  girder(b, [-88, 95, -11], [-14, 95, -11], 9.24, 2.07, 10)
  for (const x of [-2, 10, 20.5, 34]) {
    t.box(p.frame, [x, 124, -12], [2.43, 15.01, 18.53], 1.17)
    t.box(b.rail, [x, 124, -2.89], [1.29, 8.26, 0.77])
  }
  for (const d of both) {
    const z = -12 + d * 13.6
    feed(b, [[-23, 112, z], [20.5, 112, z], [20.5, 84, z], [30, 84, z]], 1.54, 5.8)
    t.box(b.zinc, [20.5, 100, z], [4.16, 4.13, 11.88], 0.63)
  }
  if (fine) stage(b, -78, -13, 135.36, 1)
  ribbon(b, tile.offices, [-69, 136, 1], [-23, 136, 1], 6.53, 1.57)
  ribbon(b, tile.vent, [31, 77, 26], [83, 77, 26], 7.36, 1.66)
  for (const x of [-88, -61, -34, -7]) intake(b, x, 4.2, 47, 21.47, 9.55)
  lookout(b, -102, 19, 15.3, 47, 4.81)
  for (const x of [49, 71, 90]) {
    feed(
      b,
      [
        [x, 31, 17],
        [x, 31, 39],
        [x, 68, 39],
        [x, 68, 17],
      ],
      2.22,
      7.34,
      b.rail,
    )
    t.box(b.brick, [x, 53, 35], [7.11, 4.84, 12.69])
  }
  if (!fine) return
  stage(b, -101, 18, 14.7, 47)
  stage(b, 32, 82, 76.8, 26)
  for (const z of [-42, -37]) {
    const y = z === -42 ? 67 : 73
    feed(
      b,
      [
        [-75, y, -19],
        [-75, y, z],
        [-26, y, z],
        [-26, y, -19],
      ],
      1.48,
      5.2,
    )
  }
}
