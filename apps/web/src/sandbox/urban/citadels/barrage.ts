import { regionalCrest } from '../../citykit/crowns/weirs'
import { barrageMark } from '../../citykit/crowns/headworks'
import { dryCrest } from '../../citykit/crowns/barrage'
import { core, web } from '../../headhouses/section'
import { type V } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { sweep } from '../terminal/profiles'
import {
  type District,
  sides,
  beam,
  gasket,
  steel,
  edge,
  brass,
  blue,
  strip,
  pane,
  pipe,
  gallery,
  beacons,
  intake,
  rail,
} from './shop'
import { lattice, lift, loggia } from './plant'

const patina = metal.enamel(0x3e6661)


// Survey the serpentine retaining face once. Each foothold, slot and
// maintenance bridge uses this same piecewise straight centreline.
const stations = [
  [-224, 36],
  [-168, 44],
  [-112, 51],
  [-56, 56],
  [0, 58],
  [56, 56],
  [112, 51],
  [168, 44],
  [224, 36],
] as const
function bay(b: District, index: number) {
  const { g, t, mid, close, dry, cold, rib, shell, line } = b
  const [a, z] = stations[index],
    [c, w] = stations[index + 1]
  const x = (a + c) * 0.5
  const front = (z + w) * 0.5
  const q = (f: number, y: number, offset: number): V => [
    a + (c - a) * f,
    y,
    z + (w - z) * f + offset,
  ]
  const slot = (f: number) => [
    q(f, 56, -1.87),
    q(f, 56, 6.94),
    q(f, 58.09, 9.03),
    q(f, 183.08, 9.03),
    q(f, 186, 6.11),
    q(f, 186, -1.87),
  ]
  // Dark channel between two outriggers, with the drives and winches
  // recessed beneath an oversailing cap. There is no detached grid.
  sweep(g, [slot(0.156), slot(0.844)], [beam, steel, b.dark, steel, line, b.dark], b.frame)
  for (const k of [0, 1]) {
    const f = k ? 0.797 : 0.203
    t.beam(rib, q(f, 57, 8.19), q(f, 183, 8.19), 5.54, 5.06)
    t.beam(b.dry ? brass : edge, q(f, 63, 11.11), q(f, 179, 11.11), 1.45, 1.49)
    if (!mid) continue
    t.beam(blue, q(f, 68, 11.89), q(f, 173, 11.89), 0.39, 0.63)
    for (let j = 0; j < 5; j++) {
      const H = 78 + 20 * j
      t.beam(steel, q(f, H - 1, 12.03), q(f, H + 1, 12.03), 2.27, 2.48)
    }
  }
  const y = index < 2 ? 128 : index > 5 ? 103 : 146
  const wing = (f: number) => [
    q(f, y - 22, 9),
    q(f, y - 22, 18.41),
    q(f, y - 19, 21.41),
    q(f, y + 18, 21.41),
    q(f, y + 21, 18.41),
    q(f, y + 21, 9),
  ]
  sweep(
    g,
    [wing(0.289), wing(0.711)],
    [beam, steel, index === 3 || index === 4 ? line : patina, shell, b.frame, b.dark],
    steel,
  )
  for (const r of [-6, 12]) {
    t.beam(steel, q(0.239, y + r, 19.32), q(0.761, y + r, 19.32), 2.31, 5.14)
  }
  // Lower maintenance gate in the dry side of the dyke. Its sides project
  // through the retaining face and continue into a low service balcony.
  core(g, x, front - 4.71, [
    [b.plinth - 0.12, 21, 17, 4.73, b.dark],
    [62, 21, 17, 4.73, steel],
    [65, 18, 12, 3.41, shell],
    [67, 18, 12, 3.41, b.frame],
  ])
  pane(b, x, 41.13, front + 12.36, 24.1, 19.41, index === 0 || index === 7 ? tile.vent : tile.hangar)
  strip(b, x, 52.74, front + 12.39, 28.33, 0.537, b.glow)
  t.beam(b.frame, q(0, 182, 6.38), q(1, 182, 6.38), index%2?3.48:3.36, 21.51)
  if (mid) {
    for (let j = 0; j < 13; j++) {
      const h = 70 + j * 8.63
      if (h > y - 23 && h < y + 27) continue
      t.beam(cold ? b.trim : steel, q(0.22, h, 9.33), q(0.78, h, 9.33), 1.04, 1.98)
    }
    for (let j = 0; j < 5; j++) {
      const H = y - 3 + j * 2.68
      t.beam(dry ? brass : gasket, q(0.341, H, 21.67), q(0.659, H, 21.67), 1.13, 1.07)
      if (close) {
        for (const k of [0.336, 0.664]) t.pipe(edge, q(k, H, 21.46), q(k, H, 22.67), 0.417, 9)
      }
    }
    for (const s of sides)
      t.beam(line, [x + s * 13.84, 27.07, front + 12], [x + s * 13.84, 53.04, front + 12], 1.92, 1.31)
    rail(b, q(0.056, 183.68, 15.48), q(0.944, 183.68, 15.48))
    if (!cold && index % 2 === 0) {
      lattice(b, q(0.11, 169, 13.6), q(0.89, 169, 13.6), 8, 5, 1.01, b.frame)
      for (const f of [0.11, 0.89]) t.beam(steel, q(f, 169, -2.78), q(f, 169, 13.6), 2.11, 2.39)
    }
    if (close) {
      pipe(
        b,
        [
          [x - 16, 43, front + 11.77],
          [x - 16, 43, front + 14.12],
          [x - 16, 54, front + 14.12],
          [x - 16, 54, front + 11.12],
        ],
        0.337,
        brass,
        0.79,
      )
      rail(b, [x - 14, 67, front + 5.67], [x + 14, 67, front + 5.67])
    }
  }
}

// A long civil works district. This is an earth-backed dam, so the crest
// curves away at the ends, discharging into two masonry abutments rather
// than a slab on sticks. The control block follows the high side.
export function barrage(b: District) {
  const { g, t, plinth: p, mid, close, shell, rib, frame } = b
  const profiles = stations.map(([x, z]): V[] => [
    [x, p - 0.07, -78],
    [x, p - 0.07, z],
    [x, 57, z],
    [x, 192, z],
    [x, 195, z - 3],
    [x, 195, -78],
  ])
  sweep(g, profiles, [beam, frame, rib, steel, shell, b.rib], b.dark)
  for (let j = 0; j < stations.length - 1; j++) bay(b, j)
  for (const [j, [x, z]] of stations.entries()) {
    const root = j === 0 || j === stations.length - 1
    if (root) continue
    web(g, j === 4 ? b.line : shell, x, 7.21, [
      [p - 0.01, z - 6.87],
      [p - 0.01, z + 18.78],
      [180, z + 18.78],
      [184, z + 14.78],
      [184, z - 6.87],
    ])
    t.beam(steel, [x, 36, z + 18.03], [x, 180, z + 18.03], 4.17, 9.69)
    if (mid) {
      for (const s of sides) {
        t.beam(patina, [x+s*3.43, 37, z+19.91], [x+s*3.43, 178, z+19.91], 1.64,1.19)
        t.beam(edge, [x+s*3.43, 37.14, z+20.71], [x+s*3.43, 177.86, z+20.71], .34,.54)
      }
    }
  }
  for (const s of sides) {
    const x = 220 * s
    core(g, x, -16, [
      [p - 0.24, 23, 64, 8, beam],
      [147.8, 23, 64, 8, rib],
      [149, 21, 46, 9, shell],
      [211, 21, 46, 9, b.frame],
      [221, 21, 46, 9, b.line],
    ])
    if (b.dry) gallery(b, x, -16, 19, 44, 221, 241, shell, tile.ribbon)
    lift(b, x, 48, 33, 102, 0.39)
    pane(b, 241.07 * s, 174, -16, 54, 36, tile.vent, s, true)
    loggia(b, 116 * s, 111, -78, 157, 39, -1, tile.vent)
    loggia(b, 116 * s, 163, -78, 157, 37, -1, tile.ribbon)
    if (mid) {
      for (let i = 0; i < 7; i++) {
        const a = (28 + i * 26.4) * s
        t.beam(frame, [a, 27, -78.96], [a, 194.821, -78.96], 5.43, 3.64)
        if (close) t.beam(edge, [a, 32, -81.78], [a, 189, -81.78], 0.39, 0.73)
      }
    }
  }
  gallery(b, -32, -42, 125, 34, 194.87, 219, b.line, tile.offices)
  core(g, -55, -42, [
    [219, 99, 33, 8, steel],
    [232, 99, 33, 8, frame],
    [245, 99, 33, 8, shell],
    [248, 99, 33, 8, beam],
  ])
  intake(b, -48, 226, -9, 65, 7)
  if (b.dry) gallery(b, -55, -42, 98, 32, 248, 262, shell, tile.transit)
  beacons(b, -55, 264, -42, 78)
  barrageMark(b)
  if (b.dry) dryCrest(b)
  else regionalCrest(b)
}
