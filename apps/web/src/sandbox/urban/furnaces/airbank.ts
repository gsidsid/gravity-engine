import { tile } from '../../port/kit'
import { type V } from '../../vessel/geometry'
import { both, type Site, ribbon } from '../valley/frame'
import { cast, feed, stage } from './casting'

// A vertical train of replaceable filter cassettes, serviced from the
// front. The wind passes between the guide rails, through two rows of
// folded blades, then through the plenums recessed into the concrete.
export function filterBank(b: Site, s: number) {
  const { t, p, dry, ice, mid, fine } = b
  const range = (a: number, c: number): [number, number] => (s > 0 ? [a, c] : [-c, -a])
  const x = 50 * s
  const crown = s > 0 ? 136 : ice ? 129 : dry ? 111 : 119
  const cap = ice ? p.flank : dry ? p.rib : b.zinc
  cast(
    b,
    [b.retaining, p.frame, cap, b.brick, p.trim],
    [
      [27, ...range(24, 76), -46, 24, 4],
      [43, ...range(24, 76), -46, 24, 4],
      [crown - 23, ...range(25, 75), -44, 22, 3],
      [crown - 12, ...range(25, 75), -44, 22, 3],
      [crown - 5, ...range(28, 72), -42, 19, 3],
      [crown, ...range(30, 70), -40, 17, 3],
    ],
    p.dark,
    'air',
    true,
  )
  // Outboard return duct on an independent footing. The risers above
  // the seal run unbroken to an insulated saddle below the collector.
  cast(
    b,
    [b.retaining, p.flank, b.zinc],
    [
      [0, ...range(69, 90), -52, 15, 3],
      [16, ...range(69, 90), -52, 15, 3],
      [28, ...range(70, 87), -49, 12, 3],
      [42, ...range(72, 85), -47, 10, 3],
    ],
    p.frame,
    'quench',
  )
  for (const z of dry ? [-36, -18, 0] : [-31, -6]) {
    const u = 81 * s
    const h = crown - 27
    t.box(p.frame, [u, h, z], [14.68, 7.73, 11.19], 1.16)
    t.pipe(ice ? p.shell : b.zinc, [u, 41, z], [u, h, z], dry ? 3.22 : 4.72, fine ? 24 : 12)
    if (!mid) continue
    for (const y of [45, 69, h - 5]) {
      t.pipe(p.rib, [u, y - 1, z], [u, y + 1, z], dry ? 3.61 : 5.21, fine ? 24 : 12)
      t.box(p.frame, [76 * s, y, z], [8.66, 2.77, 5.71], 0.53)
      if (fine)
        t.pipe(b.rail, [u, y - 0.18, z], [u, y + 0.18, z], dry ? 3.82 : 5.47, 24)
    }
    if (fine) {
      t.pipe(b.rail, [83 * s, 41, z + 4.2], [83 * s, h, z + 4.2], 0.47, 12)
      t.box(b.signal, [88.29 * s, h - 1, z], [0.27, 0.46, 6.26])
    }
  }

  const high = crown - 17
  const height = high - 42
  const y = high - height * 0.5
  for (const d of both) {
    const u = x + d * 18.6
    t.box(b.retaining, [u, y, 25], [5.63, height + 7.67, 10.42], 1.29)
    t.box(cap, [u, y, 30.38], [3.82, height + 1.93, 2.75], 0.54)
    if (mid) {
      t.pipe(p.frame, [u, 41, 31.93], [u, high + 1, 31.93], 1.09, fine ? 16 : 8)
      if (fine)
        for (const h of [45, y, high - 4]) {
          t.box(p.rib, [u, h, 32], [4.23, 2.28, 2.85], 0.39)
          t.pipe(b.rail, [u, h, 33.24], [u, h, 33.6], 0.82, 10)
          t.pipe(b.signal, [u, h, 33.55], [u, h, 33.69], 0.36, 8)
        }
    }
  }
  t.box(b.brick, [x, 41, 27], [40.43, 6.61, 12.03], 1.41)
  t.box(p.frame, [x, high, 27], [40.78, 5.16, 11.64], 0.74)

  if (dry) {
    // Grit falls off the vertical screens into three separate lock bins.
    for (const d of [-11, 0, 11]) {
      t.box(p.trim, [x + d, 39, 32], [9.81, 5.78, 9.47], 1.23)
      if (mid) {
        t.box(p.frame, [x + d, 38.2, 36.6], [6.26, 2.08, 0.79])
        t.box(b.lamp, [x + d, 38.2, 36.9], [3.81, 0.38, 0.39])
      }
    }
    for (let i = -3; i <= 3; i++) {
      const u = x + 4.5 * i
      t.box(i === 0 ? b.brick : cap, [u, y, 26], [1.59, height, 8.86], 0.49)
      if (fine) t.box(b.rail, [u, y, 30.42], [0.48, height - 4.71, 0.34])
    }
  } else if (ice) {
    // A continuous closed weather hood over the snow doors and a second
    // heated nose at half height. Two short seals meet on each centre rail.
    t.box(p.shell, [x, y, 26], [2.43, height, 8.78], 0.52)
    for (const h of [high + 1, y]) {
      t.box(p.flank, [x, h, 28], [43.63, 4.61, 15.57], 1.47)
      t.box(b.fire, [x, h - 1, 35.41], [29.67, 0.43, 0.93])
      if (fine) stage(b, x - 14, x + 14, h + 2.38, 34.32)
    }
  } else {
    // Open rain baffles, with downpipes from the head gutter to the sump.
    for (const d of both)
      feed(b, [[x + d * 13, high, 29], [x + d * 13, high, 35],
        [x + d * 13, 39, 35], [x + d * 13, 39, 29]], 0.89, 3.47)
    t.box(p.trim, [x, high + 1, 31], [41.18, 2.38, 10.64], 0.56)
    t.box(b.zinc, [x, 39, 33], [31.27, 4.31, 7.82], 0.73)
  }
  if (!mid) return
  const count = dry ? 4 : ice ? 8 : 10
  for (let j = 0; j < count; j++) {
    const h = 44 + ((j + 0.5) * (height - 5)) / count
    const reach = dry ? 7.21 : ice ? 9.36 : 11.71
    t.box(dry ? p.frame : cap, [x, h, 22 + reach / 2], [33.61, ice ? 2.94 : 1.68, reach], 0.52)
    if (fine) {
      t.box(p.dark, [x, h, 22 + reach], [30.74, 0.66, 0.39])
      for (const d of both)
        t.box(b.rail, [x + d * 14.42, h, 22 + reach + 0.13], [1.24, 0.34, 0.32])
    }
  }
  const [a, c] = range(33, 67)
  ribbon(b, tile.vent, [a, crown - 10.91, 22], [c, crown - 10.91, 22], 4.96, 1.71, 8)
  ribbon(b, tile.ribbon, [c, crown - 11.21, -44], [a, crown - 11.21, -44], 5.38, 1.44)
  if (fine) {
    stage(b, a, c, crown - 11.46, 22)
    const at = (d: number, h: number, z: number): V => [x + s * d, h, z]
    for (const d of [-9, 9])
      feed(b, [at(d, 40, -40), at(d, 40, -51), at(d, high, -51), at(d, high, -39)], 1.69, 4.02)
  }
}
