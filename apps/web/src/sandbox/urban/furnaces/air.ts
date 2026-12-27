import { tile } from '../../port/kit'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Site, both, hall, ribbon, serviceBay } from '../valley/frame'
import { intake } from '../valley/inlets'
import { cast, feed, girder, lookout, panes, stage } from './casting'
import { receiving } from './door'
import { office } from './offices'
import { chiller, manifold } from './works'

// The wind throat. Intake liners descend to a common plenum. The
// outboard ends sit above the inlet, leaving a high open vee. A paired
// transverse carrier supports the inspection walk and pressure taps.
export function throat(b: Site) {
  const { t, p, mid, fine, ice, dry } = b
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
  )
  const cap = ice ? p.flank : dry ? p.rib : b.zinc
  for (const s of both) {
    const range = (a: number, c: number): [number, number] => (s > 0 ? [a, c] : [-c, -a])
    const y = s > 0 ? 136 : 119
    const k = s > 0 ? 90 : 84
    cast(
      b,
      [b.retaining, p.frame, cap, b.brick, p.trim],
      [
        [25, ...range(5, 58), -42, 32, 4],
        [46, ...range(4, 54), -42, 29, 4],
        [y - 26, ...range(k - 40, k - 13), -49, 20, 3],
        [y - 12, ...range(k - 42, k), -52, 25, 5],
        [y - 5, ...range(k - 37, k), -52, 25, 5],
        [mid ? y - 1.38 : y, ...range(k - 35, k - 4), -47, 20, 4],
      ],
      p.dark,
    )
    // Feed duct comes up behind the intake instead of crossing it.
    hall(
      b,
      [p.rib, p.frame],
      s < 0
        ? [
            [-90, 0, 15, -52, -6],
            [-72, 0, 24, -56, 11],
            [-49, 0, 30, -55, 23],
          ]
        : [
            [49, 0, 33, -55, 23],
            [71, 0, 29, -54, 11],
            [87, 0, 18, -48, -8],
          ],
    )
    if (!mid) continue
    const row = (v: number, z: number): V => [s * (4 + (k - 44) * v), 46 + (y - 72) * v, z]
    const count = ice ? 8 : dry ? 12 : 10
    for (let j = 0; j < count; j++) {
      const u = (j + 0.5) / count
      const edge = 29 - 9 * u
      t.beam(j % 4 === 0 ? p.trim : b.zinc, row(u, -44), row(u, edge), 3.39, 4.78)
      if (fine) {
        const at = row(u, edge + 1)
        t.pipe(p.frame, row(u, edge - 2), at, 2.23, 14)
        t.pipe(b.rail, row(u, edge + 0.3), row(u, edge + 1.24), 1.11, 13)
        t.pipe(b.signal, row(u, edge + 1.17), row(u, edge + 1.44), 0.37, 9)
      }
    }
    for (const q of [12, 29, 45]) {
      const x = (u: number) => s * (q + ((q === 12 ? k - 33 : q === 29 ? k - 26 : k - 17) - q) * u)
      const low: V = [x(0), 46, 29],
        top: V = [x(1), y - 26, 20]
      t.beam(q === 29 ? b.brick : p.flank, low, top, 2.47, q === 29 ? 8.4 : 2.38)
      if (fine) {
        t.beam(q === 29 ? b.lamp : p.frame, [x(0), 46, 30.11], [x(1), y - 26, 21.11], 0.67, 1.38)
        for (const v of [0.16, 0.73]) {
          t.box(p.trim, [x(v), 46 + (y - 72) * v, 29 - 9 * v], [5.79, 3.36, 3.59], 0.42)
        }
      }
    }
    const [a, c] = range(k - 31, k - 6)
    ribbon(b, tile.vent, [a, y - 10.91, 25], [c, y - 10.91, 25], 5.06, 1.71, 8)
    ribbon(b, tile.ribbon, [c, y - 11.21, -52], [a, y - 11.21, -52], 5.38, 1.44)
    for (const z of [-31, -14, 3]) {
      const x = s * (k - 19)
      t.loft(
        p.frame,
        [
          [-12, 0.39, 2.31, 0.19],
          [-9, 0.88, 4.24, 0.34],
          [9, 0.88, 4.24, 0.34],
          [12, 0.39, 2.31, 0.19],
        ],
        [x, y - 0.88, z],
      )
      if (fine)
        for (const q of [-6, -4, -2, 0, 2, 4, 6]) {
          t.box(b.zinc, [x + q, y - 0.61, z + 4.23], [0.42, 1.05, 0.57])
        }
    }
  }
  girder(b, [-37, 73, 1], [38, 73, 1], 8.13, 2.83, 8, b.brick)
  receiving(b, 'MISTRAL', 0, 44, 60, 19.31, 12.67, -1)
  if (!mid) return
  // Sampling booths and twin blow-down taps match the opposing mouths
  // above. Both sides leave a straight path clear of hot equipment.
  office(b, 'FILTERS', 16.48, 29.09, 51)
  hall(
    b,
    [b.zinc, p.frame, p.trim],
    [
      [15.81, 0, 4.16, 41.14, 48],
      [16.74, 0, 7.47, 41.14, 51],
      [28.14, 0, 7.47, 41.14, 51],
      [29.29, 0, 4.63, 42.15, 47],
    ],
    false,
    0.66,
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
  t.box(b.zinc, [0.5, 72, 1], [74, 1.05, 7.36])
  t.box(p.frame, [-2.6, 75.1, 1], [14.02, 6.45, 9.77], fine ? 0.71 : 0)
  ribbon(b, tile.offices, [-8.63, 74.3, 5.885], [3.63, 74.3, 5.885], 2.82, 0.46)
  if (!fine) return
  stage(b, -9, 3, 73.35, 5.885)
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
  const sides = fine ? 36 : mid ? 20 : 8
  cast(
    b,
    [b.retaining, p.flank, panes(b.zinc), b.brick],
    [
      [0, -119, 106, -63, 47, 5],
      [9, -119, 106, -63, 47, 5],
      [21, -113, 99, -57, 47, 4],
      [28, -113, 99, -57, 47, 4],
      [32, -109, 92, -56, 42, 4],
    ],
    b.zinc,
  )
  cast(
    b,
    [p.frame, b.brick, p.rib, p.frame],
    [
      [28, 5, 100, -49, 32, 5],
      [45, 5, 119, -49, 32, 5],
      [75, 27, 111, -46, 26, 4],
      [89, 29, 87, -44, 26, 5],
      [95, 43, 84, -41, 22, 4],
    ],
    p.dark,
  )
  for (const x of [-75, -26]) {
    const centre: V = [x, 0, -12]
    const axes: [V, V, V] = [Y, Z, X]
    t.turn(
      ice ? p.flank : b.zinc,
      centre,
      mid
        ? [
            [29, 20],
            [39, 20],
            [47, 16.5],
            [119, 16.5],
            [128, 19],
            [133, 19],
            [137, 13],
            [137, 0],
          ]
        : [
            [30, 17],
            [133, 17],
            [137, 0],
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
  hall(
    b,
    [p.flank, b.brick, p.trim],
    [
      [-101, 128, 134, -31, 2],
      [-70, 130, 147, -26, 1],
      [-21, 130, 147, -26, 1],
      [5, 116, 128, -21, 3],
    ],
    false,
    2.49,
  )
  // Counterflow duct, attached at both ends even in the silhouette.
  hall(
    b,
    [b.zinc, p.frame],
    [
      [-22, 121, 126, -23, -7],
      [7, 101, 117, -21, -5],
      [47, 79, 94, -20, -4],
    ],
  )
  receiving(b, 'NITROGEN', 68, 47, 63, 24, 13.6, -1)
  if (!mid) return
  office(b, 'PURITY', 8, 35, 47)
  if (fine) manifold(b, -101, 2, 1.57, 47)
  else t.box(p.trim, [-49.5, 1.61, 47.57], [103, 0.83, 1.73])
  girder(b, [-88, 59, -10], [32, 59, -10], 12.4, 2.79, 11, p.trim)
  girder(b, [-88, 95, -11], [-14, 95, -11], 9.24, 2.07, 10)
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
