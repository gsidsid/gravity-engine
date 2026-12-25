import { locks } from './receiving'
import type { V } from '../vessel/geometry'
import { rangeWalls } from '../districts/entrances'
import type { Footprint } from './layout'
import { type Yard, slab, facade, truss, handrail, arc, dawn, zinc, armour } from './fabrication'
import {
  type Works,
  coat,
  tile,
  carbon,
  aluminium,
  steel,
  cream,
  concrete,
  blue,
  oxide,
  safety,
} from './kit'

type Cut = { direction: number; side: number; along: number; index: number }
export function quayside([x, z, w, d]: Footprint) {
  const cuts: Cut[] = []
  for (const [i, [u, v, a, b]] of rangeWalls.entries()) {
    if (a ? u !== x + a * w || Math.abs(v - z) > d - 20 : v !== z + b * d || Math.abs(u - x) > w - 20)
      continue
    cuts.push({ direction: a ? 0 : 1, side: a || b, along: a ? v - z : u - x, index: i })
  }
  return cuts
}

const opening = 17.31
const rise = 12.63
/** Extrude the retaining course around real apertures under the deck.
 * Linear interpolation in height preserves the chamfers across a cut. */
export function retaining(g: Works, foot: Footprint, cuts: Cut[]) {
  const [, , w, d, h] = foot
  const roof = (rise * 30) / (h - 5)
  const courses = [
    [-0.2, 99, 13.3, concrete],
    [2.267, 99, 13.3, concrete],
    [5.281, 98.31, 13.8, steel],
    [11.83, 96.4, 12.4, steel],
    [24.83, 96.4, 12.4, steel],
    [27.5, 98.14, 12.1, steel],
  ]
  for (let j = 1; j < courses.length; j++) {
    const [a, r, c, paint] = courses[j - 1],
      [b, t, k] = courses[j]
    const section = (y: number) => {
      const f = (y - a) / (b - a)
      const radius = r + f * (t - r)
      return [radius, radius - c - f * (k - c)]
    }
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const normal: V = [side, 0, end]
        g.g.face(
          [
            [r * side, a, (r - c) * end],
            [(r - c) * side, a, r * end],
            [(t - k) * side, b, t * end],
            [t * side, b, (t - k) * end],
          ],
          coat(paint),
          normal,
        )
      }
      for (const axis of [0, 1]) {
        const at = (x: number, y: number, z: number): V => (axis ? [z, y, x * side] : [x * side, y, z])
        const along = axis ? w : d
        const rect = (y: number, v: number, left?: number, right?: number) => {
          const [p, l] = section(y),
            [q, m] = section(v)
          g.g.face(
            [at(p, y, left ?? -l), at(p, y, right ?? l), at(q, v, right ?? m), at(q, v, left ?? -m)],
            coat(paint),
            at(1, 0, 0),
          )
        }
        if (b > roof) rect(Math.max(roof, a), b)
        if (a >= roof) continue
        const top = Math.min(roof, b)
        const holes = cuts
          .filter((f) => f.side === side && f.direction === axis)
          .sort((x, y) => x.along - y.along)
        let start: number | undefined
        for (const gap of holes) {
          const left = ((gap.along - opening) * 100) / along
          const right = ((gap.along + opening) * 100) / along
          if (Math.max(Math.abs(left), Math.abs(right)) > Math.min(r - c, t - k))
            throw new Error('A dock crosses a bevel')
          rect(a, top, start, left)
          start = right
        }
        rect(a, top, start)
      }
    }
  }
}

// Nominal +X outward, X=0 at the survey face, Z points across the lanes.
// Keep the traffic corridor free down to the optical stop marks at X=-17.
function receiving(g: Works, k: number, near: boolean) {
  const paint = [blue, oxide, armour, steel][k],
    marker = k === 0 || k === 3 ? arc : dawn
  const light = marker === arc ? tile.ice : tile.light
  const width = 17.08
  g.box(carbon, [-19.01, 12.67, 0], [36.99, 1.142, 36.77])
  g.box(steel, [-36.77, 5.99, 0], [0.54, 12.41, 34.921])
  g.roof(tile.deck, -18.88, 0.112, 0, 36.61, 34.26, 0x86898e)
  locks(g, -36.31, 10.91, 7.91, k, near, false)
  for (const s of [-1, 1]) {
    const z = 16.49 * s
    g.box(carbon, [-18.98, 6.13, z], [36.12, 12.41, 1.34])
    g.face(
      k === 1 && s < 0 ? tile.equipment : tile.shutter,
      -36.363,
      5.731,
      s * 8.1,
      15.92,
      11.263,
      1,
      0x9c9893,
    )
    g.face(tile.orange, -36.324, 1.379, s * 8.1, 14.137, 0.366, 1)
    g.face(tile.windows, -36.28, 8.729, s * 8.1, 8.31, 1.233, 1)
    for (let j = 0; j < 5; j++) {
      const x = -3.331 - j * 6.79
      g.box(steel, [x, 6.113, s * 15.73], [0.761, 12.33, 1.13])
      facade(
        g,
        (j + k) % 3 ? tile.grid : tile.equipment,
        [x - 3.16, 5.116, s * 15.771],
        5.43,
        7.186,
        'z',
        -s,
      )
      g.box(paint, [x - 3.17, 10.41, s * 15.13], [6.46, 1.362, 1.41])
      g.beam(zinc, [x, 11.813, s * 15.27], [x, 7.632, s * 13.691], 0.741, 0.679)
      g.box(cream, [x - 3.29, 9.574, s * 13.91], [4.823, 0.326, 0.861])
      facade(g, light, [x - 3.29, 9.551, s * 13.427], 4.693, 0.268, 'z', -s)
      if (j % 2 === k % 2) g.lamp([x - 3.13, 9.313, s * 13.261], marker, 2.661)
      if (near) {
        for (const h of [2.733, 3.108, 8.213])
          g.pipe(h > 5 ? paint : aluminium, [x, h, s * 14.814], [x - 6.79, h, s * 14.814], 0.159, 8)
        g.box(zinc, [x - 1.71, 2.11, s * 14.481], [1.141, 1.971, 0.731], 0.118)
        facade(g, tile.vent, [x - 1.71, 2.183, s * 14.066], 0.817, 1.58, 'z', -s)
        g.pipe(safety, [x - 4, 0.281, s * 13.91], [x - 4, 1.152, s * 13.91], 0.18, 10)
      }
    }
    // Uprights are over the retaining wall, outside the wheel sweep.
    const column = s * (width + 1.46)
    slab(g, concrete, [-3.691, 1.07, column], [6.891, 2.14, 4.74], 0.59)
    g.beam(paint, [-1.911, 1.96, column], [-3.21, 15.913, column], 2.47, 3.51)
    g.box(armour, [-0.947, 8.263, column], [1.639, 11.793, 2.631])
    g.face(tile.armour, -0.107, 8.791, column, 2.22, 9.21, 1)
    g.face(tile.checker, -0.074, 1.376, column, 2.886, 0.773, 1)
    g.face(light, -0.093, 8.31, column + 1.448 * s, 0.159, 9.117, 1)
    g.lamp([-0.071, 9.631, column], marker, 2.832)
    g.lamp([-0.23, 1.632, column], dawn, 1.743)
    for (const u of [1.6, 10.83, 11.12])
      g.roof(0, -18.78, 0.152, s * u, 35.89, 0.111, u < 2 ? safety : aluminium)
    for (let j = 0; j < 6; j++) g.roof(tile.checker, -3.43 - j * 4.58, 0.153, s * 12.772, 2.417, 1.713)
    for (const u of [4.51, 6.99]) g.roof(0, -18.847, 0.145, u * s, 36.1, 0.476, 0x46474a)
    g.roof(0, -22.52, 0.161, 5.74 * s, 0.34, 9.42, safety)
  }
  slab(g, paint, [-3.313, 13.744, 0], [6.387, 2.986, 42.801], 0.891)
  truss(g, [-1.323, 15.19, -19], [-1.323, 15.19, 19], [0, 2.43, 0], 13, 0.319, k % 2 ? zinc : armour)
  g.face(tile.workshop, -0.07, 13.831, 0, 11.27, 2.21, 1, 0xffffff, k)
  for (const s of [-1, 1]) {
    g.face(tile.ribbon, -0.069, 13.74, s * 12.44, 12.83, 1.233, 1)
    g.box(steel, [-1.269, 11.928, s * 8.154], [1.612, 0.529, 13.441])
    g.face(light, -0.451, 11.92, s * 8.155, 11.103, 0.193, 1)
  }
  if (near) {
    handrail(g, [-0.61, 15.341, -19], [-0.61, 15.341, 19], 19)
    for (const x of [-7.66, -14.45, -21.24, -28.03]) {
      g.box(armour, [x, 11.845, 0], [1.123, 0.671, 30.711])
      for (const s of [-1, 1]) g.beam(zinc, [x, 8.27, 14.29 * s], [x, 11.762, 11.677 * s], 0.379)
    }
  }
}
export function placeReceiving(y: Yard, cuts: Cut[]) {
  for (const { index } of cuts) {
    const [x, z, u, v] = rangeWalls[index]
    const k = (index + Math.floor(index / 4)) % 4
    const name = 'Quay • bonded entrance ' + k
    const turn = (Math.atan2(-v, u) * 2) / Math.PI
    y.order(name, (g) => receiving(g, k, false), [x, 0, z, turn])
    y.detail(name, (g) => receiving(g, k, true), 158)
    y.imprints.push([x - 15 * u, 0.179, z - 15 * v, turn, 22.7, 23.331, 0.72])
  }
}
