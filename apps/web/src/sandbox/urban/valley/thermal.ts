import { tile } from '../../port/kit'
import { Y, X, Z } from '../../vessel/geometry'
import { both, hall, ribbon, type Site } from './frame'
import { stage, lettering, lock } from './rigging'
import { intake } from './inlets'

export { kiln } from './retort'

// Three luminous northlight vaults carry daylight deep into the glass
// line. Different spans follow the batch house, hot bath and cooling bed.
// The cold half hugs the ground for headroom below the exit belt.
export function glass(b: Site) {
  const { p, t, mid, fine } = b
  const ribs = hall(
    b,
    [p.glass, p.frame, b.zinc],
    [
      [-102, 0, 18, -15, 11],
      [-74, 0, 45, -52, 23],
      [-51, 0, 27, -55, 23],
      [-12, 0, 55, -68, 39],
      [19, 0, 26, -68, 39],
      [43, 0, 39, -59, 36],
      [84, 0, 14, -31, 12],
    ],
    true,
    2.8,
  )
  const edge = mid ? 60 : 68
  hall(
    b,
    [p.shell, p.flank, p.trim],
    [
      [-93, 0, 9, 5, 31],
      [-74, 0, 14, 14, 54],
      [-38, 0, 19, 14, 54],
      [-21, 0, 13, 12, edge],
      [25, 0, 13, 14, edge],
      [37, 0, 15, 6, 46],
    ],
    false,
    2.31,
  )
  hall(
    b,
    [p.rib, b.brick],
    [
      [42, 0, 17, 12, 54],
      [78, 0, 17, -1, 54],
      [102, 0, 8, -12, 27],
    ],
  )
  if (!mid) return
  // Radial metal caps close all three vaults. The cold side roof has
  // closely spaced external snow deflectors, the dry one a deep sunshade.
  const depth = b.dry ? 2.28 : 1.43
  hall(
    b,
    [p.shell, p.shell],
    ribs.slice(1).map(([x, , h, , c]) => [x, h - 2.28, h - 0.24, c - 0.52, c + depth]),
  )
  if (fine)
    hall(
      b,
      [b.zinc, b.signal],
      ribs.slice(1).map(([x, , h, , c]) => [x, h - 1.68, h - 1.29, c + depth - 0.16, c + depth + 0.21]),
    )
  for (let i = 1; i < ribs.length; i++) {
    const [x, , h, a, c] = ribs[i]
    if (i > 1 && (fine || i % 2 === 0)) {
      t.beam(
        p.rib,
        [x, h - 0.47, a + 1.19],
        [x, h - 0.47, c + 0.18],
        h === 55 ? 0.86 : 1.16,
        b.ice ? 1.42 : 1.07,
      )
    }
  }
  ribbon(b, tile.ribbon, [-72, 6, 54], [-43, 6, 54], 5, 0.86)
  ribbon(b, tile.offices, [-11, 21, 39], [17, 21, 39], 4.41, 1.46)
  hall(
    b,
    [p.shell, b.brick, p.rib],
    [
      [-22, 4, 6, 58, 62],
      [-13, 5, 6.23, 58, 68],
      [14, 5, 6.23, 58, 68],
      [26, 4, 6, 58, 62],
    ],
    false,
    0.42,
  )
  ribbon(b, tile.glazing, [-19, 0.48, 60], [20, 0.48, 60], 3.44, 0.51)
  for (const x of [-13, 16]) intake(b, x, 6.93, 60, 11.45, 4.24)
  lock(b, 59, 54, 19, 10, 4.27)
  if (!fine) return
  for (const s of both) {
    const x = 1.35 + s * 9
    t.beam(p.frame, [x, 0.57, 65], [x - s * 1.1, 5.24, 65], 0.58, 0.53, 0.085)
    t.box(p.trim, [x, 0.51, 65], [1.31, 1.02, 1.35], 0.15)
    t.box(b.lamp, [x, 5, 66], [5, 0.21, 0.31])
  }
  lettering(b, 'OPAL', 1.2, 9, 60, 12.5, 3.47)
  lettering(b, 'OPAL GLASS', -59, 13.7, 54, 25, 2.7)
  stage(b, -11, 17, 20, 39)
  for (const f of [0.14, 0.4, 0.67, 0.87]) {
    hall(
      b,
      [b.zinc, p.frame],
      ribs.slice(1).map(([x, , h, a, c]) => {
        const z = a + (c - a) * f
        return [x, h - 0.32, h === 55 ? h - 0.01 : h + 0.13, z - 0.23, z + 0.23]
      }),
    )
  }
  for (let i = 2; i < ribs.length; i++) {
    const [x, , h, , c] = ribs[i]
    if (i % 3 === 0 && i < ribs.length - 1) {
      t.beam(p.frame, [x, 10, c], [x, h - 0.72, c], 2.36, 0.82)
      t.box(b.signal, [x, 13.81, c + 1.19], [0.43, 2.48, 0.37])
    }
  }
  for (const x of [-78, -45, 30]) {
    const z = x === 30 ? 54.16 : x === -78 ? 49.15 : 54
    t.loft(
      p.frame,
      [
        [0, 1.35, 2.18, 0.31],
        [7, 0.94, 1.2, 0.28],
        [11, 0.79, 0.88, 0.23],
      ],
      [x, 0, z],
      [Y, X, Z],
    )
    t.box(b.lamp, [x, 8, z + 1.07], [0.58, 2.44, 0.26])
  }
}
