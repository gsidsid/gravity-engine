import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { both, hall, battered, ribbon, serviceBay, type Site } from './frame'
import { crane, stage, lettering, lock, bridge } from './rigging'
import { intake } from './inlets'

// Hot plate enters from the west. A long cambered roof carries the crane
// ways and drops on the east straightener. The outgoing plate is handled
// outside under the travelling beam, clear of the short dispatch shed.
export function mill(b: Site) {
  const { p, t, mid, fine } = b
  const ribs = hall(
    b,
    [p.shell, b.brick, p.rib],
    [
      [-124, 0, 27, -37, 6],
      [-102, 0, 51, -57, 19],
      [-47, 0, 74, -64, 19],
      [29, 0, 53, -64, 19],
      [84, 0, 34, -45, 19],
      [112, 0, 28, -29, -3],
    ],
    true,
    3.6,
  )
  const face = mid ? 57 : 64
  hall(
    b,
    [b.zinc, b.retaining, p.trim],
    [
      [-111, 0, 17, 8, 42],
      [-91, 0, 24, 5, face],
      [-36, 0, 24, 4, face],
      [-8, 0, 31, 0, 47],
      [99, 0, 17, -9, 47],
      [124, 0, 15, -12, 16],
    ],
    false,
    2.24,
  )
  for (const x of [-2, 93])
    battered(
      b,
      [p.frame, p.flank],
      [
        [0, x - 8, x + 8, 37, 61],
        [36, x - 4, x + 4, 41, 56],
      ],
    )
  if (!mid) return
  crane(b, -6, 97, 34, 53, 6.2, 58, 9)
  ribbon(b, tile.ribbon, [-99, 34, 19], [34, 34, 19], 6.5, 1.43)
  ribbon(b, tile.vent, [39, 28, 19], [84, 28, 19], 4.6, 1.23)
  ribbon(b, tile.offices, [-105, 11.2, 46.5], [-93, 11.2, 55.5], 6.1, 0.92)
  ribbon(b, tile.windows, [-33, 11, 55.93], [-12, 11, 48.43], 6.54, 1)
  ribbon(b, tile.vent, [-121, 10, 7.77], [-104, 10, 17.82], 8, 0.95)
  hall(
    b,
    [p.rib, p.frame, p.trim],
    [
      [-95, 9, 13, 52, 59],
      [-90, 11, 13, 52, 64],
      [-41, 11, 13, 53, 64],
      [-34, 9, 13, 53, 59],
    ],
    false,
    0.46,
  )
  for (const x of [-83, -64, -45]) intake(b, x, 14.5, 57, 13.47, 6.41)
  if (fine) {
    for (const x of [-84, -70, -56, -42]) {
      t.loft(
        p.frame,
        [
          [0, 1.39, 1.71, 0.28, 0, -3.4],
          [8, 0.71, 0.84, 0.22, 0, -1.24],
          [11.6, 1.16, 1.42, 0.26],
        ],
        [x, 0, 62],
        [Y, X, Z],
      )
      t.box(p.trim, [x, 1.45, 58.73], [3.2, 2.84, 3.81], 0.29)
    }
    for (const x of [-77, -63, -49]) {
      lock(b, x, 57, 9.4, 6.2, 2.2)
      t.box(b.lamp, [x, 11, 62], [9.5, 0.21, 0.44])
    }
  }
  for (const x of [18, 43, 68]) lock(b, x, 47, 16, 10.3, 3.4)
  // Rolled light trap along the entire camber.
  for (let i = 2; i < ribs.length; i++) {
    const a = ribs[i - 1],
      d = ribs[i]
    const at = (q: number[], z: number): V => [q[0], q[2] - 0.78, q[4] + z]
    t.beam(p.frame, at(a, 0.33), at(d, 0.33), 1.42, 1.91)
    if (fine) {
      t.beam(b.fire, at(a, 1.2), at(d, 1.2), 0.24, 0.43)
      t.beam(b.zinc, [a[0], a[2] - 0.28, a[3] + 1.8], [d[0], d[2] - 0.28, d[3] + 1.8], 0.52, 2.22)
    }
  }
  if (!fine) return
  stage(b, 7, 82, 13.5, 47)
  lettering(b, 'TANDEN STEEL', -34, 48, 19, 63, 7.3)
  for (let i = 6; i < ribs.length - 6; i += 2) {
    const [x, , h, a, c] = ribs[i]
    t.beam(p.rib, [x, h - 0.33, a + 0.8], [x, h - 0.33, c - 0.35], h === 74 ? 0.64 : 1.07, 0.87)
    if (h === 74) continue
    const left = x - 1.31,
      right = x + 1.31
    const y = h - 0.93
    battered(
      b,
      [p.dark, b.zinc],
      [
        [y, left, right, a + 6, c - 7],
        [y + 2.25, left + 0.76, right - 0.76, a + 7, c - 8],
      ],
    )
  }
  for (const x of [9, 34, 59, 81]) {
    t.box(p.frame, [x, 6.83, 47.62], [0.74, 13.62, 1.87], 0.18)
    t.box(p.trim, [x, 1.42, 47.81], [1.32, 2.81, 2.27], 0.21)
    legend(t, label.warning, [x, 1.83, 48.96], 0.97, 0.25, 0.42)
  }
}

function track(b: Site, x: number) {
  const { t, p, fine } = b
  // Both running rails leave the building. The ribbed beds abut the site
  // boundary and disappear inside the opposite apron.
  hall(
    b,
    [b.retaining, p.frame],
    [
      [x - 8, 0, 0.42, -72, 72],
      [x + 8, 0, 0.42, -72, 72],
    ],
  )
  for (const s of both) {
    const q = x + s * 2.08
    t.box(p.frame, [q, 0.54, 0], [0.81, 0.27, 144])
    if (fine) {
      t.box(b.rail, [q, 0.72, 0], [0.42, 0.14, 144])
      t.box(p.trim, [x + s * 7.62, 0.416, 0], [0.19, 0.09, 144])
    }
  }
  if (fine) for (let i = -27; i <= 27; i++) t.box(b.zinc, [x, 0.45, i * 2.58], [6.73, 0.16, 0.41])
}

// Open cutting for two freight tracks. One support is also the transfer
// platform. The upper station folds down to its own service yard at right.
export function sluice(b: Site) {
  const { p, t, mid, fine } = b
  hall(
    b,
    [p.rib, b.retaining],
    [
      [-112, 0, 21, -35, 12],
      [-78, 0, 37, -72, 44],
      [-47, 0, 37, -72, 44],
    ],
  )
  hall(
    b,
    [p.frame, b.brick],
    [
      [-12, 0, 28, -72, 64],
      [10, 0, 28, -72, 64],
    ],
  )
  const end = mid ? 64 : 72
  hall(
    b,
    [b.zinc, p.flank, p.trim],
    [
      [43, 0, 31, -51, end],
      [79, 0, 31, -51, end],
      [112, 0, 17, -21, 30],
    ],
    false,
    2.32,
  )
  hall(
    b,
    [p.shell, p.frame, p.rib],
    [
      [-86, 32, 38, -49, 30],
      [-43, 20, 52, -67, 48],
      [8, 24, 62, -61, 57],
      [50, 20, 41, -49, 53],
      [91, 21, 29, -29, 16],
    ],
    true,
    4.8,
  )
  bridge(b, -59, 58, 15, 59, 4, 8.3)
  hall(
    b,
    [p.frame, p.frame],
    [
      [-58, 0, 16, 42, 62],
      [-52, 0, 16, 42, 62],
    ],
  )
  if (!mid) return
  for (const x of [-29, 26]) {
    track(b, x)
    // Raised inspection ways join the island without crossing the rail.
    const a = x < 0 ? -16.5 : 14
    t.box(b.retaining, [a, 0.16, -5], [11, 0.32, 100])
    t.box(p.trim, [x < 0 ? -19 : 16, 0.31, -5], [0.28, 0.09, 97])
    for (const s of both) {
      const a = x + s * 12
      t.box(p.frame, [a, 13.6, 58.7], [1.64, 3.18, 7])
      t.box(b.signal, [a, 13.96, 62.19], [0.78, 0.79, 0.19])
    }
  }
  for (const x of [-54, -5, 48]) t.box(p.trim, [x, 23, 49], [2.37, 15.8, 14.2])
  ribbon(b, tile.glazing, [-7, 6.4, 64], [5, 6.4, 64], 5.24, 0.96)
  ribbon(b, tile.vent, [80, 18, 62.97], [103, 18, 39.27], 6, 1)
  ribbon(b, tile.offices, [-77, 19, 44], [-49, 19, 44], 9, 2.3)
  for (const x of [53, 69]) {
    intake(b, x, 22, 64, 11, 6.31)
    lock(b, x, 64, 11.28, 12.75, 4.78)
  }
  hall(
    b,
    [p.shell, p.frame, p.trim],
    [
      [44, 17, 18, 62, 68],
      [62, 15, 19, 62, 72],
      [78, 17, 18, 62, 68],
    ],
    false,
    0.62,
  )
  lock(b, -68, 44, 14.16, 12)
  // Wall equipment fits between the 12 m frame centres on both tracks.
  // Put the signal boxes at opposite ends for the two running directions.
  for (const s of both) {
    const x = s < 0 ? -47 : 43
    for (const z of [-25, -13, -1, 11, 23]) {
      const watch = z === 24 * s - 1 || z === -1
      serviceBay(b, watch ? 'signal' : 'relay', [x, 5, z - 5.34 * s], [x, 5, z + 5.34 * s], 7, 0.9)
    }
  }
  if (!fine) return
  lettering(b, 'FREIGHT', -4, 26, 64, 13.83, 2.41)
  for (const s of both) {
    const x = s < 0 ? -47 : 43
    for (const z of [-43, -31, -19, -7, 5, 17, 29, 41]) {
      const c = x - s * 1.7
      t.box(p.frame, [c, 8.56, z], [4.37, 17.1, 1.08], 0.18)
      t.beam(b.zinc, [c, 12, z], [c - s * 7.2, 23.6, z], 1.45, 0.83)
      t.box(b.lamp, [c - s * 2.1, 11, z], [0.44, 2, 0.54])
    }
    for (const z of [-33, -12, 9, 30]) {
      const x = s < 0 ? -11.8 : 9.8
      t.box(p.trim, [x, 6.01, z], [0.83, 12, 1.18], 0.11)
      t.box(b.lamp, [x + s * 0.4, 8.27, z], [0.22, 4.63, 0.58])
    }
  }
  for (const x of [-29, 26]) {
    const at = (y: number, z: number): V => [x, y, z]
    t.box(p.dark, at(18, 63.37), [13.8, 3.28, 1.6], 0.17)
    legend(t, label.transit, at(18, 64.2), 12.6, 3.06, 0.84)
  }
}
