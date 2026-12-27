// The pressure roof is a pair of swept spars with a saddle between them.
// Stations are shared by the deck glazing, skylight and the actual structure
// beneath, so all three follow the roof even as the tip rises and turns.
import { limbs, zinc } from '../../headhouses/section'
import type { V } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import {
  type Terminal,
  type Chord,
  type Riser,
  at,
  foil,
  spire,
  watch,
  beacon,
  surface,
  runwayLight,
} from './profiles'

function wing(p: Terminal) {
  const { g, role, detail, shell, trim, frame, flank, glass, dark, light, rib } = p
  const t = g.g
  const samples = [-233, -221, -197, -169, -136, -95, -48, 0, 48, 95, 136, 169, 197, 221, 233]
  const altitude = [
    [119, 97, 82, 76, 79, 95, 127, 145],
    [101, 89, 79, 76, 91, 109, 87, 79],
    [116, 107, 95, 84, 81, 88, 99, 104],
  ][role]
  const rows = samples.map((x, i): Chord => {
    const k = Math.abs(x / 233)
    return [
      x,
      altitude[7 - Math.abs(i - 7)],
      -91 + 19 * k * k,
      98 - 66 * k ** 3,
      25 - 21 * k ** 2,
      12 - 24 * k ** 2,
    ]
  })
  if (!detail) {
    foil(g, rows, shell, trim, rib, flank)
    // A second forward lip flares away from the shaded underside at
    // the ends. The two spars meet again inside the terminal hall.
    foil(
      g,
      rows.map(([x, y, , b, d]): Chord => {
        const k = Math.abs(x / 233)
        return [x * 0.961, y - 8.7 - 6 * k, b - 56, b + 2.73 - 2 * k, 10.5 - 8 * k, 5 - 12 * k]
      }),
      shell,
      trim,
      frame,
    )
  }
  for (let i = 2; i < rows.length - 1; i++) {
    const a = rows[i - 1],
      b = rows[i]
    const slot = (c: Chord, q: number): V => at(c, q, 0.466 + (q - 0.214) * (0.048 / 0.49) + 0.011)
    const wall = (c: Chord, front: boolean): V => at(c, front ? 0.847 : 0.129, -0.213)
    if (!detail) {
      surface(g, glass, slot(a, 0.267), slot(b, 0.267), slot(b, 0.405), slot(a, 0.405), [0, 1, 0])
      t.beam(trim, slot(a, 0.419), slot(b, 0.419), 0.914, 1.723)
      // The long skylight is divided by a double line of rafters.
      // A shallow folded return follows the sweep to the front edge.
      t.beam(flank, slot(a, 0.251), slot(b, 0.251), 1.473, 2.871)
      t.beam(shell, slot(a, 0.241), slot(a, 0.435), 1.75, 2.471)
      const brow = (c: Chord): V => at(c, 0.785, 0.434)
      t.beam(flank, brow(a), brow(b), 1.323, 2.899)
      if (i === rows.length - 2) t.beam(shell, slot(b, 0.241), slot(b, 0.435), 1.75, 2.471)
      for (const s of limbs) {
        const f = s > 0
        const top = wall(a, f),
          end = wall(b, f)
        const low = (v: V): V => [v[0], 54.7, v[2] * 0.921]
        surface(g, glass, low(top), low(end), end, top, [0, 0, s])
        t.beam(shell, low(top), top, 2.9, 2.3)
        t.beam(frame, top, end, 2.11, 2.85)
        const sill = (v: V): V => [v[0], 54.7 + (v[1] - 54.7) * 0.302, v[2] * 0.949]
        t.beam(flank, sill(top), sill(end), 1.916, 1.852)
        const mid = (v: V): V => [v[0], 54.7 + (v[1] - 54.7) * 0.665, v[2] * 0.979]
        t.beam(dark, mid(top), mid(end), 1.466, 1.775)
        if (i === rows.length - 2) t.beam(shell, low(end), end, 2.9, 2.3)
      }
    } else {
      // The dark reveal at each expansion joint wraps both slopes.
      t.beam(rib, at(a, 0.04, 0.265), at(a, 0.214, 0.466), 0.43, 0.923)
      t.beam(flank, at(a, 0.418, 0.486), at(a, 0.704, 0.517), 0.61, 0.618)
      t.beam(rib, at(a, 0.704, 0.517), at(a, 0.969, 0.268), 0.79, 0.72)
      t.beam(flank, at(a, 0.969, 0.268), at(a, 1, 0.111), 0.763, 0.827)
      for (const q of [0.267, 0.405, 0.616]) t.beam(zinc, slot(a, q), slot(b, q), 0.657, 0.884)
      for (const k of [0.25, 0.5, 0.75, 1]) {
        const c = a.map((v = 0, j) => v + ((b[j] ?? 0) - v) * k) as Chord
        t.beam(k === 1 ? flank : frame, slot(c, 0.261), slot(c, 0.411), 0.819, k === 1 ? 1.882 : 0.443)
        for (const s of limbs) {
          const top = wall(c, s > 0)
          const base: V = [top[0], 55.069, top[2] * 0.923]
          t.beam(k === 1 ? trim : zinc, base, top, 0.765, k === 1 ? 1.689 : 0.575)
          const q = s > 0 ? 0.848 : 0.128
          t.beam(frame, at(c, q, -0.336), at(c, s > 0 ? 0.971 : 0.031, -0.169), 0.815, 0.569)
          if (k === 0.5) {
            t.beam(
              rib,
              [base[0], 53.764, base[2] * 0.907],
              at(c, s > 0 ? 0.927 : 0.084, -0.249),
              2.08,
              1.653,
            )
          }
        }
      }
      for (const s of limbs) {
        const top = wall(a, s > 0),
          end = wall(b, s > 0)
        const atLevel = (v: V, f: number): V => [
          v[0],
          54.7 + (v[1] - 54.7) * f,
          v[2] * (0.921 + 0.079 * f) + s * 0.285,
        ]
        const floors = Math.max(1, Math.ceil((Math.min(top[1], end[1]) - 55) / 8.4))
        for (let j = 1; j < floors; j++) {
          const f = j / floors
          const start = atLevel(top, f),
            stop = atLevel(end, f)
          t.beam(frame, start, stop, 0.992, 0.797)
          if (j % 3 === 2) {
            t.beam(light, atLevel(top, f + 0.009), atLevel(end, f + 0.009), 0.252, 1.04)
          }
        }
        if (floors > 1)
          g.sheet(
            tile.ribbon,
            0xaabcba,
            [atLevel(top, 0.31), atLevel(end, 0.31), atLevel(end, 0.241), atLevel(top, 0.241)],
            [0, 0, s],
          )
      }
    }
  }
  for (const s of limbs) {
    const x = 221 * s,
      row = rows[s > 0 ? rows.length - 2 : 1]
    const rear = at(row, 0.129, -0.213),
      front = at(row, 0.847, -0.213)
    const edge = (f: number, k: number): V => [
      x,
      54.729 + (rear[1] - 54.729 + (front[1] - rear[1]) * f) * k,
      (rear[2] + f * (front[2] - rear[2])) * (0.921 + 0.079 * k),
    ]
    if (!detail) {
      for (const f of [0.22, 0.63]) {
        t.beam(rib, edge(f, 0), edge(f, 1), 3.442, 3.716)
        t.beam(trim, edge(f, 0.171), edge(f + 0.159, 0.877), 2.723, 2.372)
      }
      t.beam(shell, edge(0.015, 0.641), edge(0.984, 0.641), 1.74, 2.31)
    } else {
      for (const k of [0.17, 0.32, 0.47, 0.79, 0.914]) {
        t.beam(frame, edge(0.021, k), edge(0.979, k), 0.628, 1.466)
      }
      for (let j = 0; j < 7; j++) {
        t.beam(zinc, edge(0.107 + 0.13 * j, 0.021), edge(0.107 + 0.13 * j, 0.97), 0.751, 0.598)
      }
    }
  }
  if (detail) return
  for (const s of limbs) {
    const row = rows[s > 0 ? rows.length - 2 : 1]
    const a = at(row, 0.129, -0.213),
      b = at(row, 0.847, -0.213)
    surface(g, dark, [a[0], 54.729, a[2] * 0.921], [b[0], 54.729, b[2] * 0.921], b, a, [s, 0, 0])
    // A diagonal counter-thrust strut leaves the swept tip unsupported.
    t.beam(rib, [s * 196, 42, -51], [s * 223, row[1] - 1, -48], 4.5, 5.14)
    runwayLight(p, [s * 220, row[1] - 2, rows[1][3] - 0.42], 5.73)
  }
}

// Paired piers carry the bridge and divide into a pair of tapering
// dorsal fins. They frame a true opening through the elevated hall.
function headhouse(p: Terminal) {
  const { g, shell, detail, trim, glass, rib, frame, flank, dark } = p
  const t = g.g
  for (const s of limbs) {
    const lower: Riser[] = [
      [54, 132 * s, -12, 38, 51],
      [108, 104 * s, -7, 33, 48],
      [171, 76 * s, 1, 22, 41],
      [204, 58 * s, 4, 18, 32],
      [226, 46 * s, 3, 21, 31],
      [252, 49 * s, 2, 32, 34],
    ]
    const high: Riser[] = [
      [198, 58 * s, -19, 11, 16],
      [255, 48 * s, -28, 24, 37],
      [289, 35 * s, -37, 22, 25],
      [319, 25 * s, -47, 16, 19],
      [338, 19 * s, -58, 11, 14],
      [348, 16 * s, -63, 6, 7],
    ]
    if (!detail) {
      spire(g, lower, shell, flank, trim, glass)
      spire(g, high, rib, shell, glass, trim)
      spire(
        g,
        [
          [88, s * 127, -17, 9, 29],
          [202, s * 82, -8, 7, 21],
          [261, s * 63, -9, 12, 22],
          [305, s * 45, -36, 3, 7],
        ],
        trim,
        rib,
        shell,
      )
      // An illuminated core crosses the rear face of each service fin.
      t.beam(dark, [s * 48, 253, -65], [s * 34, 289, -62], 4.914, 9.22)
      t.beam(trim, [s * 34, 288, -62], [s * 19, 337, -72], 3.86, 6.921)
      t.beam(flank, [s * 70, 164, -39], [s * 51, 241, -33], 4.996, 6.798)
      // V-shaped external stays anchor the spine to the rear abutments.
      for (const [x, y] of [
        [164, 267],
        [125, 234],
      ]) {
        t.beam(flank, [s * x, 63, -64], [s * 43, y, -48], 3.09, 3.57)
      }
    } else {
      for (let j = 0; j < 7; j++) {
        const y = 255 + j * 12.24
        const a = Math.min(1, (y - 253) / 36),
          b = Math.max(0, (y - 288) / 49)
        const x = s * (48 - 14 * a - 15 * b),
          z = -65 + 3 * a - 10 * b
        t.beam(zinc, [x - 4.93, y, z - 1.751], [x + 4.93, y, z - 1.751], 1.224, 2.27)
      }
      for (const leg of [lower, high])
        for (let i = 1; i < leg.length; i++) {
          const entry = ([y, x, z, u, v]: Riser, k: number): V => [x + k * u, y, z + v + 0.32]
          const a = leg[i - 1],
            b = leg[i]
          for (const j of limbs) t.beam(dark, entry(a, j * 0.317), entry(b, j * 0.317), 0.99, 1.269)
          const n = Math.ceil((b[0] - a[0]) / 5.2)
          const left = entry(a, -0.35),
            right = entry(a, 0.35)
          for (let j = 0; j < n; j++) {
            const pos = (v: V, w: V): V => v.map((a, i) => a + ((w[i] - a) * j) / n) as V
            t.beam(zinc, pos(left, entry(b, -0.35)), pos(right, entry(b, 0.35)), 0.421, 0.555)
          }
        }
      for (let j = 0; j < 4; j++) {
        const start: V = [s * (151 - 6.64 * j), 72, -62.13]
        const end: V = [s * 42, 269 - 6.9 * j, -41]
        t.pipe(frame, start, end, 0.366, 6)
        t.pipe(zinc, start, [s * (144 - 6.64 * j), 85, -60.7], 0.72, 8, 0.393)
      }
    }
    beacon(p, s * 16, p.height, -63, 15)
  }
  watch(p, 0, 223, 16, 99, 69, 59)
  if (!detail) {
    foil(
      g,
      [
        [-123, 261, -59, -22, 3],
        [-84, 266, -42, 54, 9],
        [-47, 275, -33, 85, 13],
        [0, 281, -29, 90, 14],
        [47, 275, -33, 85, 13],
        [84, 266, -42, 54, 9],
        [123, 261, -59, -22, 3],
      ],
      shell,
      trim,
      dark,
    )
    spire(
      g,
      [
        [135, 0, -24, 48, 22],
        [163, 0, -18, 30, 18],
        [193, 0, -9, 7, 13],
        [227, 0, -4, 11, 19],
      ],
      glass,
      frame,
      rib,
    )
  }
}

function departures(p: Terminal) {
  const { g, shell, detail, trim, frame, flank, dark, glass } = p
  const t = g.g
  for (const s of limbs) {
    const x = s * 95
    if (!detail) {
      spire(
        g,
        [
          [67, x, -21, 44, 44],
          [108, x, -12, 30, 36],
          [123, x, -9, 34, 37],
        ],
        flank,
        shell,
        glass,
      )
      foil(
        g,
        [
          [s * 34, 82, -69, -33, 2],
          [s * 61, 110, -77, 3, 11],
          [x, 132, -73, 48, 13],
          [s * 136, 120, -57, 37, 8],
          [s * 186, 90, -39, 2, 4],
        ],
        shell,
        trim,
        dark,
      )
      spire(
        g,
        [
          [94, x, -44, 15, 20],
          [124, x, -44, 10, 14],
          [139, x, -47, 6, 8],
        ],
        trim,
        shell,
        frame,
      )
    } else {
      for (const j of limbs) {
        t.beam(frame, [x + j * 48, 81, -42], [x + j * 21, 119, -27], 3.84, 2.66)
        t.beam(flank, [x + j * 37, 82, 48], [x + j * 20, 110, 39], 1.58, 1.28)
      }
    }
    watch(p, x, 95, 36, 48, 40, 31)
    beacon(p, x, p.height, -47, 12)
  }
}

function repair(p: Terminal) {
  const { g, detail, shell, frame, trim, rib, glass, dark, light, flank } = p
  const t = g.g
  for (const s of limbs) {
    const x = s * 117
    // The shipyard supports the crown on two independent inclined legs.
    if (!detail) {
      spire(
        g,
        [
          [54, x + s * 46, -5, 37, 62],
          [109, x + s * 10, -4, 30, 48],
          [167, x - s * 7, 3, 19, 36],
          [191, x - s * 13, 8, 23, 29],
          [216, x - s * 19, 6, 6, 9],
        ],
        shell,
        rib,
        trim,
        glass,
      )
      t.beam(trim, [x + s * 24, 99, -53], [x - s * 7, 166, -34], 6.788, 11.179)
      t.beam(flank, [x - s * 7, 165, -34], [x - s * 14, 192, -21], 7.172, 12.161)
      t.beam(dark, [x - s * 16, 176, 35], [x - s * 4, 123, 40], 3.748, 4.724)
      t.beam(frame, [x - s * 4, 171, 18], [s * 47, 137, 30], 5.7, 8.6)
      t.beam(rib, [x, 163, -8], [s * 49, 133, -28], 6.2, 8.9)
      for (const j of limbs) {
        t.pipe(dark, [s * 78 + j * 4, 168, 46], [s * 78 + j * 4, 120, 46], 0.887, 6)
      }
      t.box(trim, [s * 78, 119, 46], [13, 5, 8])
      t.box(light, [s * 78, 119, 50.16], [8, 0.89, 0.486])
    } else {
      for (const j of limbs) {
        t.beam(rib, [s * 78 + j * 4, 130, 46], [s * 78 + j * 4, 119, 46], 2, 2.08)
        t.beam(frame, [s * 78 + j * 4, 116.87, 46], [s * 78 + j * 4, 110, 46], 2.09, 1.44)
      }
      for (let i = 0; i < 4; i++) {
        const x0 = 74 + i * 9
        t.beam(i % 2 ? rib : trim, [s * x0, 159, 43], [s * (x0 + 8), 174, 50], 1.668, 1.47)
      }
    }
    beacon(p, x - s * 19, p.height, 6, 13)
  }
  if (!detail) {
    foil(
      g,
      [
        [-134, 145, -43, 37, 11],
        [-95, 165, -36, 61, 18],
        [0, 179, -32, 74, 29],
        [95, 165, -36, 61, 18],
        [134, 145, -43, 37, 11],
      ],
      shell,
      trim,
      dark,
    )
    t.box(frame, [0, 159, 46], [207, 5.5, 6.81])
  }
  watch(p, 0, 130, 13, 63, 42, 39)
}

export function glacier(p: Terminal) {
  wing(p)
  if (p.role === 0) headhouse(p)
  else if (p.role === 1) departures(p)
  else repair(p)
}
