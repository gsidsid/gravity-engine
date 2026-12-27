import { tile } from '../../port/kit'
import { Y, X, Z } from '../../vessel/geometry'
import { label, legend } from '../../port/legends'
import { both, hall, battered, ribbon, type Site } from './frame'
import { stage, lettering, lock, riser } from './rigging'
import { intake } from './inlets'

// Refractory works. The recuperator climbs up the battered west wall.
// Its wide flat exhaust head is offset over the thermal core. The eastern
// firing line and reject conveyor descend to a cold dispatch yard.
export function kiln(b: Site) {
  const { t, p, mid, fine } = b
  battered(
    b,
    [b.retaining, b.brick, p.frame, p.flank, p.dark],
    [
      [0, -91, 22, -54, 38],
      [27, -80, 11, -47, 25],
      [71, -58, -4, -39, 13],
      [89, -51, -9, -37, 10],
      [95, -55, -7, -41, 15],
      [mid ? 104.8 : 106, -55, -7, -41, 15],
    ],
  )
  hall(
    b,
    [b.zinc, p.frame, p.trim],
    [
      [-24, 0, 41, -46, 22],
      [14, 0, 48, -50, 33],
      [44, 0, 36, -42, 33],
      [91, 0, 17, -14, 23],
    ],
    true,
    2.43,
  )
  hall(
    b,
    [p.rib, b.retaining],
    [
      [-67, 0, 14, 15, 54],
      [-1, 0, 14, 13, 53],
      [9, 0, 21, 13, 40],
    ],
  )
  hall(
    b,
    [p.flank, b.brick],
    [
      [29, 28, 35, 13, 28],
      [68, 10, 16, 11, 38],
      [82, 0, 7, 13, 45],
    ],
  )
  if (!mid) return
  // The return pipes land in collar boxes. Their lower feet enter the
  // dispatch wing, leaving full-height circulation beneath them.
  for (const x of [-49, -24]) {
    t.box(p.frame, [x, 73, 14], [14.6, 17.18, 8.5])
    t.box(p.trim, [x, 17, 30.52], [13, 9.04, 9.37])
    riser(b, x, 17, 16, 74, 4.5, 16)
  }
  ribbon(b, tile.vent, [-54, 97, 15], [-8, 97, 15], 6.6, 1.82, 8.76)
  ribbon(b, tile.ribbon, [13.98, 23, 33], [43, 23, 33], 6.3, 1.82)
  for (const x of [21, 36]) intake(b, x, 32, 33, 12.27, 5.33)
  ribbon(b, tile.vent, [51, 9.18, 31.51], [86, 9.18, 24.06], 7.31, 0.84)
  lock(b, 22, 33, 12.76, 11)
  t.box(p.trim, [-31, 104.21, 15.17], [45, 0.96, 1.22])
  t.box(b.fire, [-31, 104.13, 15.77], [43, 0.28, 0.26])
  for (const x of [-49, -35, -21]) {
    t.box(p.frame, [x, 105.13, -14], [8.26, 1.01, 49])
    if (fine)
      for (let k = 0; k < 13; k++) t.box(b.zinc, [x, 105.69, -36 + k * 3.68], [8.11, 0.62, 1.68])
    else t.box(b.zinc, [x, 105.69, -14], [7.81, 0.62, 46])
  }
  if (!fine) return
  stage(b, -54, -8, 96, 15)
  t.box(p.frame, [-35, 8, 53.27], [42, 8.42, 1.41], 0.37)
  lettering(b, 'VULCAN', -35, 8, 53.97, 36, 5.4)
  for (const x of [-49, -24]) {
    for (const s of both) {
      const l = x + s * 5.41
      // The upper load bracket goes into the collar, the intermediate
      // frame goes back through the refractory brick.
      t.beam(b.zinc, [l, 26, 20], [l, 44, 33], 0.91, 1.23)
      t.beam(b.zinc, [l, 67, 14], [l, 44, 33], 0.91, 1.23)
      t.box(b.rail, [l, 44, 33], [1.92, 2.58, 2.87], 0.25)
      t.box(p.frame, [l, 43.87, 26], [1.34, 2.87, 17.65])
      t.box(b.lamp, [l, 44, 34.7], [0.92, 0.22, 0.31])
    }
    t.pipe(p.frame, [x, 43.11, 33], [x, 45.43, 33], 5.37, 24)
    t.pipe(p.trim, [x, 43.71, 33], [x, 44.75, 33], 5.53, 24)
    t.box(p.frame, [x, 19.24, 33], [14.78, 2.67, 11.7], 0.45)
    legend(t, label.pressure, [x, 19.27, 38.89], 8.43, 2.12, 0.81)
  }
  // Clear brick between the two banks exposes the hot throat.
  for (const x of [-40, -36.5, -33]) {
    t.beam(p.dark, [x, 29, 24.2], [x, 82, 10.97], 3.1, 2.27)
    t.beam(b.fire, [x, 31, 24.89], [x, 81.6, 12.25], 1.28, 1.13)
  }
  for (let i = 0; i < 8; i++) {
    const x = 35 + i * 5.7,
      y = x < 68 ? 35 - ((x - 29) * 19) / 39 : 16 - ((x - 68) * 9) / 14
    const z = x < 68 ? 28 + ((x - 29) * 10) / 39 : 38 + (x - 68) * 0.5
    t.box(p.frame, [x, y - 3, z], [1.04, 6.42, 1.48], 0.15)
    t.box(p.trim, [x, y - 4, z + 0.55], [1.32, 0.79, 0.57])
    t.box(b.lamp, [x, y - 4, z + 0.82], [0.81, 0.29, 0.19])
  }
  stage(b, 14, 43, 21.6, 33)
}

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
