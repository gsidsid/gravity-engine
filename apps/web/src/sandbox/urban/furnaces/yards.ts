import { tile } from '../../port/kit'
import { type Site, both, hall, ribbon } from '../valley/frame'
import { intake } from '../valley/inlets'
import { cast, feed, girder, lookout, panes, stage } from './casting'
import { receiving } from './door'
import { office } from './offices'
import { chiller, manifold } from './works'
import { concourse } from './quays'

// A double-ended freight stop. The left tower lifts bogies into the
// maintenance bay. The lower head on the right carries the signal room.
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
    b.zinc, 'rail',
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
    p.rib, 'rail',
  )
  receiving(b, 'WAYFREIGHT', -84, 30, 42, 14.63, 9.86, -1)
  if (mid) concourse(b)
  // Two lift towers carry the overhead plateway. Its front truss
  // crosses the full clear span so a freight consist can run through.
  const reach = ice ? 23 : dry ? 29 : 26
  for (const s of both) {
    const x = s < 0 ? -77 : 75
    const head = s < 0 ? 78 : 68
    cast(b, [p.flank, b.brick, panes(p.frame, tile.offices), p.rib], [
      [36, x - 11, x + 11, -30, 14, 2.4],
      [48, x - 11, x + 11, -30, 14, 2.4],
      [head - 11, x - 11, x + 11, -30, 14, 2.4],
      [head - 4, x - 10, x + 10, -28, 13, 2.32],
      [head, x - 10, x + 10, -28, 13, 2.32],
    ], b.zinc, 'hoist')
    for (const step of both) {
      const u = x + 8.15 * step
      t.box(p.frame, [u, 46.4, 16], [3.45, 43, 11.6], mid ? 0.39 : 0)
      if (!mid) continue
      t.box(p.dark, [u, 47.84, 21.56], [1.84, 35, 1.13])
      t.box(b.rail, [u, 48.51, 22.14], [0.58, 31.21, 0.51])
      for (const y of [34, 44.64, 58.73]) {
        t.box(p.trim, [u, y, 21.93], [2.73, 1.37, 2.11], fine ? 0.18 : 0)
        if (fine) {
          t.box(b.signal, [u, y, 23.01], [1.83, 0.21, 0.25])
          for (const i of both) t.pipe(b.rail, [u + i, y + 0.19, 22.85], [u + i, y + 0.19, 23.19], 0.17, 8)
        }
      }
    }
    lookout(b, x - 6.07, x + 6.07, head - 10.81, 14, 5.57)
    if (fine) stage(b, x - 6.19, x + 6.19, head - 11.61, 13.89)
  }
  const front = reach - 5, rear = -reach - 5
  for (const z of [front, rear]) {
    girder(b, [-71, 38.69, z], [69, 38.69, z], 13.97, 1.87, 10, b.brick)
    if (!mid) continue
    t.box(p.rib, [-1, 51.49, z], [139, 2.3, 2.71])
    t.box(p.dark, [-1, 40.11, z], [138, 1.15, 2.18])
    if (fine) {
      for (const x of [-58, -30, -2, 26, 54]) {
        t.box(b.zinc, [x, 52.11, z], [6.61, 3.27, 3.31], 0.47)
        t.box(b.lamp, [x, 52.84, z + 1.67], [5.21, 0.43, 0.19])
      }
    }
  }
  // Each roof cartridge stands on top of the chords. Alpine opens the
  // long central smoke slot, Frost seals it, Copper shades the louvres.
  for (const a of both) {
    const gap = ice ? 1.31 : dry ? 2.34 : 4.3
    const z = -5 + a * (reach + gap) * 0.5
    const half = (reach - gap) * 0.5
    t.box(ice ? p.rib : b.zinc, [0, 53.97, z], [135.47, 2.04, 2 * half + 1.73], mid ? 0.22 : 0)
    if (!mid) continue
    t.box(p.frame, [0.32, 55.36, -5 + a * (gap + 0.54)], [131.71, 1.34, 2.11], 0.26)
    for (let i = -3; i <= 3; i++) {
      const x = i * 18.28
      t.box(p.flank, [x, 55.07, z], [16.91, 0.61, half * 1.44], 0.22)
      if (ice) {
        t.box(p.shell, [x, 55.38, z], [15.61, 0.52, half * 1.31], 0.19)
        t.box(b.fire, [x, 55.29, z + half * 0.69], [13.91, 0.24, 0.22])
      } else if (dry) {
        for (let j = -2; j <= 2; j++)
          t.box(b.zinc, [x + 3.17 * j, 55.81, z], [2.26, 1.31, half * 1.24], fine ? 0.25 : 0)
      } else {
        t.box(p.dark, [x, 55.32, z], [15.21, 0.35, half * 1.21], 0.13)
        t.box(p.glass, [x, 55.51, z], [14.64, 0.28, half * 1.09])
        if (fine) for (let j = -2; j <= 2; j++)
          t.box(p.frame, [x + 2.51 * j, 55.64, z], [0.23, 0.24, half * 1.14])
      }
    }
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * 14
    t.box(p.frame, [x, 52.34, -5], [1.45, 2.24, reach * 2 + 0.64])
    if (!mid) continue
    t.box(b.zinc, [x, 51.21, -5], [1.83, 0.56, 2 * reach - 3.49])
    if (fine) for (const z of [-18, 8]) {
      t.box(p.dark, [x, 50.91, z], [1.14, 0.77, 11.62])
      t.box(b.lamp, [x, 50.53, z], [0.68, 0.25, 10.06])
    }
  }
  hall(
    b,
    [b.zinc, b.retaining],
    [
      [-56, 0, 3.61, -35, 35],
      [64, 0, 3.61, -35, 35],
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

// Vacuum quenching line. The plate chamber is flanked by a pair of
// lower halls for condensate recovery and electric induction heating.
export function cascade(b: Site) {
  const { t, p, mid, fine, ice, dry } = b
  cast(
    b,
    [b.retaining, p.frame, panes(p.flank), b.brick],
    [
      [0, -132, 132, -59, 44, 5],
      [11, -132, 132, -59, 44, 5],
      [21, -126, 128, -55, 44, 4],
      [29, -126, 128, -55, 44, 4],
      [34, -115, 123, -53, 40, 4],
    ],
    p.dark, 'quench',
  )
  // Three independent process cells stand on the same foundation. Only
  // the equalisation duct and a maintenance gallery bridge the two gaps.
  const coat = ice ? b.zinc : dry ? p.flank : p.rib
  cast(b, [p.flank, p.frame, b.brick, panes(p.trim, tile.offices), p.frame], [
    [27, -32, 49, -51, 31, 4.56],
    [54, -32, 49, -51, 31, 4.56],
    [91, -29, 46, -49, 28, 3.41],
    [131, -29, 46, -49, 28, 3.41],
    [140, -29, 46, -49, 28, 3.41],
    [153, -23, 41, -45, 21, 3.27],
  ], b.zinc, 'quench')
  cast(b, [b.brick, p.flank, p.frame, panes(p.frame)], [
    [28, -122, -61, -44, 29, 4],
    [46, -122, -61, -44, 29, 4],
    [77, -118, -65, -41, 26, 3.1],
    [91, -118, -65, -41, 26, 3.1],
    [101, -118, -65, -41, 26, 3.1],
  ], coat, 'rail')
  cast(b, [b.retaining, b.brick, p.frame, p.trim], [
    [28, 68, 122, -39, 28, 4],
    [53, 68, 122, -39, 28, 4],
    [76, 72, 118, -35, 24, 3],
    [105, 72, 118, -35, 24, 3],
    [113, 75, 115, -33, 21, 3],
  ], b.zinc, 'stove')
  for (const [a,c,h] of [[-94, 9, 75], [11, 99, 89]]) {
    // A jacketed flue well behind the gallery, seated on paired pin beds.
    t.box(p.flank, [(a+c)/2, h, -28], [c-a, 15.14, 18.6], mid ? 2.1 : 0)
    girder(b, [a, h-16, -3], [c, h-16, -3], 8.17, 1.14, 10, b.brick)
    t.box(coat, [(a+c)/2, h-8.52, -3], [c-a-0.27, 1.99, 11.04])
    if (mid) {
      t.box(p.rib, [(a+c)/2, h-4.79, -5], [c-a-0.81, 7.61, 5.27], 0.48)
      ribbon(b, tile.ribbon, [a, h-6.41, -2.36], [c, h-6.41, -2.36], 4.23, 1.16)
    }
  }
  // Stacks on the recovery tower are square cooling shafts with a
  // protected air space between the open cells. No change to room plan.
  for (const i of [-1,0,1]) {
    const x = 9 + i * 19
    t.box(coat, [x, 158.69, -11], [16.26, 16.84, 50], mid ? 1.18 : 0)
    for (const s of both) {
      t.box(b.brick, [x + s*7.89, 166.5, -11], [1.88, 3, 51.6], mid ? 0.45 : 0)
      t.box(p.frame, [x, 166.29, -11 + s*24.69], [14.73, 3.11, 1.79], mid ? 0.38 : 0)
    }
    if (!mid) continue
    t.box(p.dark, [x, 167.05, -11], [14.3, 0.39, 48.8])
    for (let j=-4; j<=4; j++)
      t.box(b.zinc, [x, 167.51, -11+j*5.17], [14.26, 0.63, ice ? 4.64 : dry ? 3.1 : 1.34])
    for (const s of both) {
      t.box(p.frame, [x + s * 6, 160.13, 14.36], [2.11, 12.5, 2.46], fine ? 0.33 : 0)
      if (fine) t.box(b.fire, [x + s * 6, 160.18, 15.61], [0.74, 8.1, 0.19])
    }
    intake(b, x, 154.88, 14, 9.12, 8.04)
  }
  for (const x of [-105,-78]) {
    t.box(p.frame, [x, 106.56, -6], [19.21, 14.09, 51.67], mid ? 0.76 : 0)
    if (mid) intake(b, x, 102.76, 19.835, 16.91, 8.25)
  }
  for (const x of [-18, -5, 8, 21, 34]) {
    t.box(p.frame, [x, 92.63, 29.12], [7.14, 78.64, 7.48], mid ? 0.86 : 0)
    if (!mid) continue
    t.box(p.dark, [x, 91.66, 32.63], [5.11, 71.48, 1.24])
    feed(b, [[x, 47, 29],[x, 47, 39],[x, 125, 39],[x, 125, 25]],
      ice ? 2.54 : 2.1, 4.55, ice ? p.trim : b.rail)
    for (const y of [60, 91, 119]) {
      t.box(coat, [x, y, 36], [7.94, 4.41, 13.34], fine ? 0.44 : 0)
      t.box(p.dark, [x, y, 42.41], [5.61, 2.36, 1.16])
      if (fine) {
        t.box(x === 8 ? b.fire : b.signal, [x, y + 0.37, 42.96], [4.36, 0.45, 0.31])
        for (const s of both) t.pipe(b.rail, [x+s*3.14, y, 42.36], [x+s*3.14, y, 43.23], 0.28, 8)
      }
    }
  }
  receiving(b, 'QUENCH', 80, 44, 59, 29, 12.9, -1)
  if (!mid) return
  office(b, 'TREATMENT', 12, 47, 44)
  manifold(b, -96, 4, 9.02, 44)
  chiller(b, -112, 44)
  chiller(b, 112, 44)
  ribbon(b, tile.vent, [102, 8.44, 44], [119, 8.44, 44], 3.36, 1.06, 8.43)
  lookout(b, -112, -70, 80.42, 26, 6.12)
  lookout(b, 76, 114, 69.51, 24, 5.41)
  for (const x of [-104, -80]) intake(b, x, 50.13, 26, 18.64, 17.61)
  lookout(b, -96, 16, 12.41, 44, 6.44)
  for (const x of [-83, -57, -31, -5]) intake(b, x, 2.01, 44, 18.72, 5.62)
  ribbon(b, tile.vent, [62, 23, -55], [-92, 23, -55], 4.56, 1.86, 9.27)
  if (!fine) return
  stage(b, -95, 14, 11.17, 44)
  stage(b, -113, -68, 79.32, 26)
  stage(b, 75, 115, 68.72, 24)
  for (const x of [-106, -91, -76])
    feed(b, [[x, 51, -38], [x, 51, -48], [x, 94, -48], [x, 94, -37]], 2.18, 4.7, p.trim)
}
