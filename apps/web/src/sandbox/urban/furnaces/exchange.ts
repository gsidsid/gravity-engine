import { tile } from '../../port/kit'
import { type V, X, Y, Z, tilt } from '../../vessel/geometry'
import { type Site, both, ribbon, serviceBay } from '../valley/frame'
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
  const { t, p, ice, dry, mid, fine } = b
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
    'rail',
  )
  cast(
    b,
    [b.retaining, p.frame, p.flank, b.brick, p.trim],
    [
      [0, 58, 128, -41, 29, 5],
      [14, 61, 128, -41, 29, 5],
      [46, 79, 122, -35, 22, 4],
      [82, 79, 122, -35, 22, 4],
      [97, 83, 118, -31, 18, 4],
      [104, 85, 116, -30, 16, 4],
    ],
    p.dark,
    'hoist',
    true,
  )
  // A pair of level box girders with aligned bearing seats. Web members
  // travel one panel horizontally for each panel they rise. A separate
  // west abutment connects the head track to the entrance building.
  cast(
    b,
    [b.brick, p.frame],
    [
      [69, -113, -83, -31, 19, 3],
      [83, -113, -83, -31, 19, 3],
      [94, -110, -85, -29, 17, 3],
    ],
    p.dark,
    'hoist',
  )
  cast(
    b,
    [p.frame, b.brick, p.rib],
    [
      [48, -93, 93, -26, 18, 2.5],
      [51, -93, 93, -26, 18, 2.5],
      [59, -93, 93, -26, 18, 2.5],
      [61, -93, 93, -26, 18, 2.5],
    ],
    b.zinc,
    'rail',
  )
  cast(
    b,
    [p.frame, p.rib, p.flank],
    [
      [84, -99, 98, -24, 13, 2.7],
      [87, -99, 98, -24, 13, 2.7],
      [93, -99, 98, -24, 13, 2.7],
      [95, -98, 97, -23, 12, 2.7],
    ],
    b.zinc,
    'rail',
    true,
  )
  for (const z of [-21, 11])
    for (let i = 0; i < 8; i++) {
      const x = -100 + 25 * i
      t.beam(ice ? p.trim : b.zinc, [x, i % 2 ? 85 : 60, z], [x + 25, i % 2 ? 60 : 85, z],
        3.22, i % 2 ? 3.09 : 3.76, mid ? 0.39 : 0)
      if (mid && i % 2) {
        t.box(p.frame, [x, 84, z], [8.63, 4.65, 5.21], 0.67)
        t.pipe(b.rail, [x, 84, z - 3.37], [x, 84, z + 3.37], 1.57, fine ? 16 : 8)
      }
    }
  // The suspended load spreader stays visible in the long approach view.
  for (const z of [-19, 11]) {
    t.box(p.frame, [1, 47.65, z], [151, 2.84, 2.41])
    t.box(b.rail, [1, 46.51, z], [151.52, 1.12, 4.16])
    t.box(p.trim, [-19, 44, z], [14.6, 4.57, 7.4], mid ? 0.74 : 0)
    for (const s of both)
      t.pipe(b.rail, [-19 + s * 4, 43, z], [-19 + s * 4, 20, z], mid ? 0.218 : 0.48, 8)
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
  // The east lift runs on continuous guides. Each district protects its
  // drum and sheaves differently without projecting into the rail span.
  for (const x of [86, 114]) {
    t.box(p.frame, [x, 71, 22], [5.37, 55.23, 8.64], 1.21)
    t.box(b.rail, [x, 70, 26.31], [1.84, 51.41, 1.46], 0.39)
    if (fine)
      for (const y of [51, 68, 85]) {
        t.box(b.zinc, [x, y, 26], [6.42, 2.74, 3.57], 0.36)
        t.box(b.lamp, [x, y, 27.76], [2.96, 0.37, 0.47])
      }
  }
  if (ice) {
    t.box(p.shell, [100, 92, 24], [36.87, 12.53, 18.89], 1.63)
    t.box(b.fire, [100, 88, 33.19], [29.87, 0.42, 0.84])
    if (mid) ribbon(b, tile.shutter, [89, 89, 33.4], [111, 89, 33.4], 6.27, 0.83)
  } else {
    t.pipe(p.rib, [84, 91, 25], [116, 91, 25], 5.73, fine ? 40 : 20)
    if (dry) t.box(p.trim, [100, 98, 25], [39.6, 3.54, 22.43], 1.07)
    if (mid) {
      for (const x of [89, 100, 111]) {
        t.pipe(b.zinc, [x - 0.83, 91, 25], [x + 0.83, 91, 25], 6.37, fine ? 40 : 20)
        if (dry) t.box(b.brick, [x, 92, 31], [2.36, 11.74, 4.57], 0.72)
      }
      if (fine)
        for (const x of [91, 93, 95, 97, 103, 105, 107, 109])
          t.pipe(b.rail, [x, 91, 25], [x + 0.79, 91, 25], 5.91, 32)
    }
  }
  receiving(b, 'OVERPASS', -100, 32, 45, 18.8, 13)
  if (!mid) return
  transfer(b)
  for (const u of [-50, 0, 50]) {
    t.pipe(p.frame, [u, 60, -25], [u, 60, 15], 3.26, fine ? 20 : 12)
    t.pipe(p.trim, [u, 60, 14], [u, 60, 16], 2.44, fine ? 20 : 12)
  }
  ribbon(b, tile.ribbon, [-44, 52.51, 18], [49, 52.51, 18], 5.17, 1.11)
  girder(b, [-42, 87, 13.32], [54, 87, 13.32], 4.86, 0.699, 14, p.flank)
  ribbon(b, tile.vent, [114, 5, -41], [72, 5, -41], 6.81, 1.46)
  lookout(b, 67, 120, 4, 29, 6.98)
  for (const x of [-108, -88]) intake(b, x, 35, 26, 11.3, 10.64)
  ribbon(b, tile.glazing, [-119, 37, -35], [-119, 37, 18], 9.17, 1.12)
  serviceBay(b, 'rigging', [75, 16, 29], [103, 16, 29], 8.65, 1.64)
  for (const x of [94, 106]) {
    t.pipe(p.frame, [x, 44, 29.92], [x, 91, 29.92], 0.54, 8)
    t.box(b.zinc, [x, 44.7, 29], [3.2, 2.34, 4.81], 0.46)
  }
  t.box(b.brick, [100, 64, 27], [27.63, 7.21, 10.88], 1.07)
  ribbon(b, tile.glazing, [90, 62, 32.43], [110, 62, 32.43], 4.17, 1.16)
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
    t.beam(p.dark, [x, 84.58, -20], [x, 84.58, 13.29], 2.11, 1.97)
    t.box(b.signal, [x, 83.51, -5], [0.47, 0.55, 24])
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
      [0, -100, 100, -56, 41, 5],
      [9, -100, 100, -56, 41, 5],
      [17, -98, 98, -49, 41, 4],
      [24, -98, 98, -49, 41, 4],
      [28, -86, 83, -46, 38, 3],
    ],
    b.zinc,
    'quench',
  )
  cast(
    b,
    [b.brick, p.frame, p.trim],
    [
      [22, 30, 97, -47, 33, 5],
      [39, 32, 95, -44, 31.75, 4],
      [61, 36, 91, -39, 28, 4],
      [66, 39, 89, -37, 26, 3],
    ],
    p.rib,
    'quench',
    true,
  )
  cast(
    b,
    [p.frame, p.flank, p.rib],
    [
      [13, -96, -56, -38, 30, 4],
      [31, -93, -58, -30, 20, 3],
      [62, -90, -58, -28, 17, 3],
      [69, -87, -60, -24, 12, 3],
    ],
    p.dark,
    'air',
    true,
  )
  // The winding rests on two aligned bearing shoes cast into the plinth.
  // Keep both the feed trench and the 56 m clear bore open front to back.
  for (const s of both) {
    const x = -16 + s * 34
    t.box(b.retaining, [x, 31, 11], [17.59, 12.97, 42.36], 2.16)
    t.box(p.frame, [x, 40, 10], [13.48, 13.53, 28.14], 1.34)
    t.box(ice ? p.shell : b.zinc, [x, 46, 15], [11.65, 5.31, 15.23], 0.92)
    if (mid) {
      for (const d of both) {
        const u = x + 4.56 * d
        t.pipe(p.rib, [u, 31, 24], [u, 43, 24], 1.61, fine ? 20 : 10)
        t.box(b.brick, [u, 43, 23.2], [4.12, 3.78, 7.56], 0.64)
        if (fine) {
          t.pipe(b.rail, [u, 43, 26.91], [u, 43, 27.63], 1.32, 12)
          t.pipe(p.trim, [u, 43, 27.38], [u, 43, 27.84], 0.76, 8)
        }
      }
      t.box(p.rib, [x, 32, 32], [9.58, 4.6, 1.39], 0.32)
      t.box(b.signal, [x, 32.7, 32.54], [7.1, 0.47, 0.63])
    }
  }
  // The rectifier faces the loading side. A desert grid shakes grit
  // out through vertical slots. Ice keeps the buses inside a heated
  // cabinet, while the wet site drains open-faced porcelain insulators.
  if (ice) {
    t.box(p.shell, [48, 51, 32], [21.48, 25.4, 9.16], 1.49)
    t.box(b.brick, [48, 63, 33], [24.12, 4.57, 11.26], 0.73)
    t.box(b.fire, [48, 61.9, 38.51], [17.79, 0.46, 0.73])
    if (mid) serviceBay(b, 'relay', [39, 41, 36.58], [57, 41, 36.58], 18.2, 1.61)
  } else if (dry) {
    for (const x of [39, 44, 49, 54, 59])
      t.box(b.brick, [x, 49, 34], [2.84, 25.67, 10.48], 0.8)
    t.box(p.trim, [49, 59, 36], [25.67, 2.76, 13.51], 0.86)
    if (mid) stage(b, 38, 60, 36.67, 38.24)
  } else {
    t.box(p.frame, [49, 55, 34], [26.74, 3.9, 10.16], 0.68)
    for (const x of [40, 49, 58]) {
      t.pipe(b.rail, [x, 31, 37], [x, 59, 37], 1.68, fine ? 20 : 12)
      t.box(b.zinc, [x, 33, 35], [5.87, 6.94, 9.55], 0.73)
      if (mid)
        for (const y of [40, 43, 46, 49, 52]) t.pipe(p.flank, [x, y, 37], [x, y + 0.83, 37], 2.63, 12)
    }
  }
  const centre: V = [-16, 67, -6]
  const n = fine ? 96 : mid ? 64 : 32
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
  lookout(b, -79, -16, 3.42, 41, 6.17)
  serviceBay(b, 'relay', [-93, 2.37, 41], [-82, 2.37, 41], 9.43, 1.84)
  ribbon(b, tile.vent, [-86, 39, 20], [-66, 39, 20], 16.81, 1.69)
  if (fine) stage(b, -87, -65, 38.51, 20)
  ribbon(b, tile.vent, [68, 47.1, 31.75], [89, 47.1, 31.75], 6.21, 1.47)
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
