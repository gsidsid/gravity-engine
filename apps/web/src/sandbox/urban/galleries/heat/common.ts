import { tile } from '../../../port/kit'
import { metal, formedTube } from '../../../port/metalwork'
import { label, legend } from '../../../port/legends'
import { type V, type Coating, Z, Y, X } from '../../../vessel/geometry'
import { type Site, back } from '../../valley/frame'

export const floor = -7.69,
  walk = -4.8
export const bronze = metal.turned(0xaa7756),
  ceramic = metal.ceramic(0xd0c5a8)
export const hot = metal.enamel(0xa74830),
  seal = metal.elastic(0x1d2427)
export const horizontal = (x: number, x1: number, y: number, z: number, z1: number): V[] => [
  [x, y, z],
  [x1, y, z],
  [x1, y, z1],
  [x, y, z1],
]
export function sign(b: Site, id: number, x: number, y: number, z: number, w: number, h: number) {
  // Plates are read from the public walk, facing -Z.
  legend(b.t, id, [x, y, z], w, h, 0.57, [-1, 0, 0], Y)
}

// Axial profiles are deliberately uncapped on both cutting planes.
// Adjacent pieces share even their first and last cross sections, including
// when one gallery is at a different level of detail from its neighbour.
export const headers = [
  { y: -3.78, z: 6.66, r: 0.81 },
  { y: -5.84, z: 6.67, r: 0.53 },
]
type Edge = [height: number, z: number]
export function run(b: Site, coat: Coating, a: Edge, c: Edge, n: V, l = -32, r = 32) {
  b.t.face(
    [
      [l, ...a],
      [r, ...a],
      [r, ...c],
      [l, ...c],
    ],
    coat,
    n,
  )
}
const railZ = -4.996
function fence(b: Site, l: number, r: number) {
  const { t, p, fine, mid } = b
  const top = walk + 1.136
  if (!mid) return
  run(b, p.frame, [walk - 0.08, -5.12], [walk + 0.183, -5.12], back, l, r)
  run(b, p.trim, [walk + 0.183, -5.12], [walk + 0.183, -4.91], Y, l, r)
  run(b, p.frame, [walk - 0.221, -4.91], [walk + 0.183, -4.91], Z, l, r)
  const count = Math.ceil((r - l) / (fine ? 3.65 : 8.4))
  for (let i = 0; i < count; i++) {
    const x = l + ((r - l) * (i + 0.5)) / count
    t.box(p.frame, [x, walk + 0.527, railZ], [0.13, 1.21, 0.158])
    if (!fine) continue
    t.box(b.zinc, [x, walk + 0.275, railZ], [0.21, 0.41, 0.29])
    if (i % 3 === 1) {
      t.box(p.rib, [x, walk + 0.49, railZ], [0.51, 0.286, 0.257])
      t.box(b.signal, [x, walk + 0.49, railZ - 0.13], [0.39, 0.089, 0.07])
    }
  }
  for (const [y, radius] of [
    [top, 0.084],
    [walk + 0.607, 0.054],
  ]) {
    if (fine || radius > 0.06)
      t.turn(
        y === top ? b.rail : b.zinc,
        [0, y, railZ],
        [
          [l, radius],
          [r, radius],
        ],
        7,
      )
  }
}

// The concrete walk, catch channel and steam district form a single
// continuous section. The cool return discharges into the lower pipe.
export function channel(b: Site, kind: number) {
  const { t, p, g, mid, fine, dry, ice } = b
  run(b, p.dark, [floor, -8], [floor, 8], Y)
  g.heatedFloor(() => {
    run(b, b.retaining, [walk, -8], [walk, -5.29], Y)
    run(b, b.zinc, [walk, -5.29], [walk, -5.21], Y)
    run(b, b.retaining, [walk, -5.21], [walk, -4.73], Y)
    if (fine) {
      for (let i = -32; i < 32; i += 8)
        g.sheet(tile.grating, 0x999c8f, horizontal(i, i + 8, walk + 0.009, -7.61, -7.22), Y)
    }
  })
  run(b, p.frame, [-7.8, -4.73], [walk, -4.73], Z)
  if (kind === 0) {
    fence(b, -32, 15.61)
    fence(b, 19.38, 32)
  } else fence(b, -32, 32)
  for (const [i, { y, z, r }] of headers.entries()) {
    const coat = i === 1 ? b.zinc : ice ? ceramic : dry ? bronze : p.trim
    t.turn(
      coat,
      [0, y, z],
      [
        [-32, r],
        [32, r],
      ],
      8,
    )
  }
  // Common risers isolate the headers at the same station in every bay.
  for (const x of [-29.45, 28.56]) {
    if (!mid) {
      const s = Math.sign(x)
      t.face(
        [
          [x, -7.8, 7.83],
          [x, -7.8, 5.91],
          [x + 0.64 * s, -2.68, 5.91],
          [x + 0.64 * s, -2.68, 7.83],
        ],
        p.frame,
        [-s, 0.17, 0],
      )
      continue
    }
    t.box(p.frame, [x, -5.24, 6.87], [1.02, 5.12, 1.94])
    t.box(p.trim, [x, -2.69, 6.87], [1.31, 0.39, 2.16])
    t.box(b.lamp, [x, -2.503, 6.77], [0.68, 0.12, 0.89])
    for (const { y, z, r } of headers) {
      const rr = r + 0.148
      if (fine) {
        t.turn(
          p.rib,
          [x, y, z],
          [
            [-0.92, r - 0.11],
            [-0.73, rr],
            [-0.46, rr],
            [-0.31, r + 0.068],
            [0.31, r + 0.068],
            [0.46, rr],
            [0.73, rr],
            [0.92, r - 0.11],
          ],
          12,
        )
      } else t.box(b.zinc, [x, y, z], [1.56, rr * 1.86, rr * 1.88])
    }
  }
  if (!mid) return
  const stations =
    kind === 0 ? [-24, 5.81, 24.36] : kind === 1 ? [-24.34, 6.84, 23.46] : [-23.78, 2.8, 23.31]
  for (const x of stations) {
    const width = dry ? 3.15 : ice ? 2.76 : 2.41
    t.beam(p.rib, [x, -1.56, -7.94], [x, -1.84, -8 + width], 0.38, 0.56, fine ? 0.06 : 0)
    t.box(p.frame, [x, -3.17, -7.901], [0.37, 3.76, 0.191])
    t.box(b.lamp, [x, -1.97, -8 + width * 0.73], [0.29, 0.147, 1.23])
    if (!fine) continue
    t.beam(p.frame, [x, -2.43, -7.81], [x, -1.62, -8 + width * 0.71], 0.211, 0.197)
    t.box(b.brick, [x, -1.67, -8.08 + width], [0.48, 0.56, 0.39], 0.07)
    t.box(p.trim, [x, -3.86, -7.899], [0.48, 0.29, 0.193])
  }
  if (!fine) return
  for (let i = -30; i < 32; i += 10) {
    t.box(p.frame, [i, -6.35, -4.66], [0.51, 2.89, 0.37])
    t.box(b.zinc, [i, -5.63, -4.44], [0.72, 0.57, 0.42])
    t.box(b.signal, [i, -5.63, -4.238], [0.49, 0.139, 0.109])
  }
  t.turn(
    p.rib,
    [0, -5.56, -4.486],
    [
      [-30, 0.155],
      [20, 0.155],
    ],
    8,
  )
  for (const x of [-29.45, 28.56]) {
    t.box(p.dark, [x, -3.8, 5.72], [2.18, 0.74, 0.327], 0.074)
    sign(b, label.return, x, -3.8, 5.54, 1.96, 0.48)
    t.beam(p.rib, [x, -7.65, 5.04], [x, -5.3, 6.52], 0.47, 0.38, 0.077)
  }
}

// A branch enters the top or the side of a skid. The takeoff and
// receiving joint share the same centreline as the large insulated mains.
export function branch(b: Site, x: number, which: 0 | 1, entryY: number, entryZ: number) {
  const { t, p, fine, mid } = b
  const { y, z } = headers[which]
  const r = which === 0 ? 0.398 : 0.294
  const m = which === 0 ? hot : b.rail
  if (!mid) return
  if (fine) {
    formedTube(
      t,
      m,
      [
        [x, y, z],
        [x, y, entryZ],
        [x, entryY, entryZ],
      ],
      r,
      0.78,
      10,
    )
    for (const v of [z - 1.13, z - 1.51]) {
      t.turn(
        p.frame,
        [x, y, v],
        [
          [-0.107, r * 0.91],
          [-0.081, r + 0.12],
          [0.081, r + 0.12],
          [0.107, r * 0.91],
        ],
        11,
        [Z, X, Y],
      )
    }
  } else {
    t.box(m, [x, y, (entryZ + z) * 0.5], [r * 1.76, r * 1.76, z - entryZ + 0.26])
    t.box(b.zinc, [x, (entryY + y) * 0.5, entryZ], [r * 1.83, Math.abs(entryY - y) + 0.44, r * 1.82])
  }
}
