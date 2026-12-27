import { tile } from '../../port/kit'
import { type V, X, Y, Z, tilt } from '../../vessel/geometry'
import { type Site, both, hall, ribbon } from '../valley/frame'
import { intake } from '../valley/inlets'
import { cast, feed, girder, lookout, panes, stage } from './casting'
import { receiving } from './door'
import { transfer } from './quays'
import { office } from './offices'
import { chiller, manifold } from './works'

// Tandem crane railway. The cold end is an entrance block, the hot
// end is a double-sided lift. Between them is a full height loading void.
// The return tracks go through a lower diaphragm behind the clearance.
export function gantry(b: Site) {
  const { t, p, ice, mid, fine } = b
  cast(
    b,
    [b.retaining, b.brick, p.frame, panes(p.flank), p.trim],
    [
      [0, -128, -71, -45, 32, 5],
      [24, -128, -71, -45, 32, 5],
      [31, -119, -77, -42, 26, 3],
      [54, -119, -77, -42, 26, 3],
      [65, -119, -77, -42, 26, 3],
      [73, -108, -81, -39, 23, 3],
    ],
    b.zinc,
  )
  cast(
    b,
    [b.retaining, p.frame, p.flank, b.brick, p.trim],
    [
      [0, 58, 128, -41, 29, 5],
      [14, 61, 128, -41, 29, 5],
      [46, 80, 116, -32, 17, 4],
      [82, 90, 119, -29, 12, 4],
      [97, 86, 124, -31, 15, 5],
      [104, 86, 124, -31, 15, 5],
    ],
    p.dark,
  )
  // Both shells taper towards the free ends. The main girders pass into
  // full-height bearing seats beyond the edges of the loading void.
  hall(
    b,
    [b.zinc, b.brick, p.rib],
    [
      [-111, 51, 67, -36, 23],
      [-45, 48, 61, -26, 18],
      [52, 48, 61, -26, 18],
      [104, 60, 72, -30, 22],
    ],
    true,
    2.64,
  )
  hall(
    b,
    [p.rib, p.frame, p.trim],
    [
      [-120, 65, 79, -27, 16],
      [-58, 83, 92, -24, 13],
      [57, 85, 95, -24, 13],
      [112, 83, 96, -27, 16],
    ],
    true,
    2.18,
  )
  for (const z of [-21, 11])
    for (const [a, y, c, h] of [
      [-92, 62, -63, 86],
      [-63, 86, -41, 56],
      [-41, 56, -14, 87],
      [-14, 87, 7, 57],
      [7, 57, 31, 87],
      [31, 87, 51, 58],
      [51, 58, 76, 88],
      [76, 88, 95, 66],
    ])
      t.beam(ice ? p.trim : b.zinc, [a, y, z], [c, h, z], 3.22, y < h ? 3.76 : 3.09)
  receiving(b, 'OVERPASS', -100, 32, 45, 18.8, 13)
  if (!mid) return
  transfer(b)
  for (const u of [-41, 7, 51]) {
    t.pipe(p.frame, [u, 60, -25], [u, 60, 15], 3.26, fine ? 18 : 9)
    t.pipe(p.trim, [u, 60, 14], [u, 60, 16], 2.44, fine ? 18 : 9)
  }
  ribbon(b, tile.ribbon, [-44, 52.51, 18], [49, 52.51, 18], 5.17, 1.11)
  girder(b, [-42, 87, 13.32], [54, 88, 13.32], 4.86, 0.699, 14, p.flank)
  for (const z of [-19, 11]) {
    t.box(p.frame, [1, 47.65, z], [99, 2.84, 2.41])
    t.box(b.rail, [1, 46.51, z], [99.52, 1.12, 4.16])
    t.box(p.trim, [-19, 44, z], [14.6, 4.57, 7.4], fine ? 0.74 : 0)
    for (const s of both) t.pipe(b.rail, [-19 + s * 4, 43, z], [-19 + s * 4, 20, z], 0.218, 7)
  }
  t.box(p.dark, [-19, 43, -4], [10.7, 4.48, 37])
  t.box(b.lamp, [-19, 41, -4], [7.3, 0.52, 23])
  t.loft(
    p.flank,
    [
      [-19, 7.18, 2.83, 0.62],
      [-13, 8.1, 2.37, 0.56],
      [13, 8.1, 2.37, 0.56],
      [19, 7.18, 2.83, 0.62],
    ],
    [-19, 20, -4],
    [Z, X, Y],
  )
  t.box(b.brick, [-19, 19.82, 15], [12.67, 3.33, 1.62])
  t.box(b.signal, [-19, 20.11, 15.84], [10.93, 0.296, 0.173])
  ribbon(b, tile.vent, [114, 5, -41], [72, 5, -41], 6.81, 1.46)
  lookout(b, 67, 120, 4, 29, 6.98)
  for (const x of [-108, -88]) intake(b, x, 35, 26, 11.3, 10.64)
  ribbon(b, tile.glazing, [-119, 37, -35], [-119, 37, 18], 9.17, 1.12)
  for (const z of [-21, -4, 10]) {
    t.beam(p.trim, [91, 24, z], [111, 94, z], 3.82, 4.85)
    t.beam(b.zinc, [113, 32, z], [122, 89, z], 1.32, 2.08)
  }
  if (!fine) return
  stage(b, 68, 117, 2.61, 29)
  stage(b, -116, -81, 49, 26)
  stage(b, -42, 47, 51.37, 18)
  for (const x of [-108, -86])
    feed(
      b,
      [
        [x, 24, 21],
        [x, 24, 34],
        [x, 47, 34],
        [x, 47, 21],
      ],
      1.33,
      4.27,
    )
  for (const z of [-19, 11])
    for (const s of both) {
      const x = -19 + s * 4
      t.pipe(b.zinc, [x - 1.5, 44.63, z], [x + 1.5, 44.63, z], 2.27, 16)
      t.pipe(b.retaining, [x, 40, z], [x, 42.61, z], 0.493, 9)
      t.pipe(p.frame, [x, 21, z], [x, 24, z], 0.698, 9)
    }
  for (const x of [-66, -39, -12, 16, 44, 72]) {
    t.beam(p.dark, [x, 86, -20], [x, 86, 13.29], 2.11, 1.97)
    t.box(b.signal, [x, 84.95, -5], [0.47, 0.55, 24])
  }
}

// The annular stator is a load-bearing vessel. Field windings and their
// split retaining bands are fixed to the outside; nothing spans its bore.
export function stator(b: Site) {
  const { p, t, dry, ice, mid, fine } = b
  cast(
    b,
    [b.retaining, p.frame, panes(b.zinc), p.rib],
    [
      [0, -100, 92, -56, 41, 5],
      [9, -100, 92, -56, 41, 5],
      [17, -92, 88, -49, 41, 4],
      [24, -92, 88, -49, 41, 4],
      [28, -86, 83, -46, 38, 3],
    ],
    b.zinc,
  )
  cast(
    b,
    [b.brick, p.frame, p.trim],
    [
      [22, 30, 95, -47, 32, 5],
      [39, 35, 100, -44, 35, 4],
      [61, 60, 97, -39, 28, 4],
      [66, 59, 94, -40, 26, 3],
    ],
    p.rib,
  )
  cast(
    b,
    [p.frame, p.flank],
    [
      [13, -99, -69, -38, 30, 4],
      [31, -92, -58, -30, 20, 3],
      [69, -78, -58, -24, 12, 3],
    ],
    p.dark,
  )
  const centre: V = [-16, 67, -6]
  const n = fine ? 80 : mid ? 36 : 12
  t.turn(
    dry ? b.brick : p.flank,
    centre,
    mid
      ? [
          [-21, 32],
          [-21, 42],
          [-16, 48],
          [16, 48],
          [21, 42],
          [21, 32],
          [17, 29],
          [-17, 29],
          [-21, 32],
        ]
      : [
          [-20, 30],
          [-20, 48],
          [20, 48],
          [20, 30],
          [-20, 30],
        ],
    n,
    [Z, X, Y],
  )
  receiving(b, 'FLUX', 29, 41, 56, 22.8, 10.78, 1)
  if (!mid) return
  office(b, 'FIELD LAB', -13, 8, 41)
  chiller(b, 64, 41)
  manifold(b, 60, 84, 8.47, 41)
  for (const x of [74, 80.13]) {
    t.loft(
      p.frame,
      [
        [0, 2.77, 2.22, 0.41],
        [1.03, 2.63, 1.88, 0.39],
        [7.03, 2.55, 1.71, 0.27],
      ],
      [x, 0, 41.52],
      [Y, X, Z],
    )
    ribbon(b, tile.rib, [x - 1.93, 1.62, 43.23], [x + 1.93, 1.62, 43.23], 4.74, 0.42)
    t.box(b.signal, [x, 5.46, 43.59], [2.87, 0.19, 0.27])
  }
  for (const s of both) {
    const z = s * 21
    t.turn(
      p.frame,
      centre,
      [
        [z - 1, 33],
        [z - 1, 41],
        [z + 1, 41],
        [z + 1, 33],
        [z - 1, 33],
      ],
      n,
      [Z, X, Y],
    )
    const inner = s < 0 ? 34 : 35,
      outer = s < 0 ? 35 : 34
    t.turn(
      ice ? b.fire : b.signal,
      centre,
      [
        [z + s * 0.74, inner],
        [z + s * 1.3, inner],
        [z + s * 1.3, outer],
        [z + s * 0.74, outer],
      ],
      n,
      [Z, X, Y],
    )
    const base = s < 0 ? -11 : 8
    t.turn(
      b.rail,
      centre,
      [
        [base, 28.28],
        [base, 29.17],
        [base + 3, 29.17],
        [base + 3, 28.28],
        [base, 28.28],
      ],
      n,
      [Z, X, Y],
    )
  }
  const coils = ice ? 14 : dry ? 10 : 12
  for (let i = 0; i < coils; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / coils
    const at = (rad: number, z: number): V => [-16 + Math.cos(a) * rad, 67 + Math.sin(a) * rad, z]
    t.box(i % 3 === 0 ? p.trim : p.rib, at(38, 16.4), [7.97, 5.86, 2.13], fine ? 0.47 : 0, tilt(a))
    if (!fine) continue
    t.box(p.dark, at(38, 17.27), [4.51, 3.02, 1.71], 0.23, tilt(a))
    const v = at(38, 18)
    t.pipe(b.zinc, v, at(38, 18.36), 1.064, 16)
    t.pipe(b.rail, at(38, 18.21), at(38, 18.57), 0.68, 8)
    t.pipe(b.signal, at(38, 18.48), at(38, 18.62), 0.31, 10)
  }
  for (const u of [-59, 27]) {
    const v = u < 0 ? -37 : 5
    t.beam(p.frame, [u, 19, 27], [v, 42, 10], 7.45, 9.86)
    t.beam(ice ? p.trim : b.retaining, [u, 20, 31], [v, 42, 13], 2.91, 3.44)
    t.box(b.zinc, [u, 24, 24], [13.58, 11.32, 21.21])
  }
  lookout(b, -79, -16, 3.42, 41, 6.17)
  ribbon(b, tile.vent, [68, 49, 31.75], [89, 49, 31.75], 6.21, 1.47)
  ribbon(b, tile.offices, [78, 18, -49], [-81, 18, -49], 4.43, 1.22)
  for (const x of [68, 81]) {
    feed(
      b,
      [
        [x, 28, 21],
        [x, 28, 39],
        [x, 56, 39],
        [x, 56, 21],
      ],
      2.04,
      6.56,
    )
    t.box(p.trim, [x, 42, 34], [7.72, 5.11, 15.71])
  }
  if (!fine) return
  stage(b, -79, -16, 2.71, 41)
  for (const s of both) {
    const x = -16 + 32 * s
    feed(
      b,
      [
        [x, 27, 19],
        [x, 27, 31],
        [x, 55, 31],
        [x, 55, 13],
      ],
      1.71,
      5.8,
      b.rail,
    )
    t.box(b.brick, [x, 27, 25], [7.76, 5.28, 13.62], 0.6)
    t.box(p.frame, [x, 55, 18], [8.62, 8.25, 13.45], 0.82)
  }
  girder(b, [-73, 12, 41.41], [-8, 12, 41.41], 3.51, 0.884, 8, b.zinc)
}
