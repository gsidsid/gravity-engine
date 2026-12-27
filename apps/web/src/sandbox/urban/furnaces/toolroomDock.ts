import { tile } from '../../port/kit'
import { type Site, both, ribbon } from '../valley/frame'
import { shoe } from './toolroom'

// The freighter under repair is held on a set of jacking blocks. The
// constant frame spacing gives the movable spreader positive purchase.
// The stepped forebody terminates in a double-ended docking collar.
export function keel(b: Site) {
  const { t, p, mid, fine } = b
  t.loft(
    p.frame,
    [
      [-9, 9.18, 18, 3.13],
      [-7.63, 10.55, 19.37, 3.51],
      [96, 10.55, 19.37, 3.51],
      [98, 8.55, 17.37, 3.26],
      [112, 8.55, 17.37, 3.26],
      [114, 6.55, 15.37, 2.81],
    ],
    [0, 25, -7],
  )
  for (const s of both) {
    const z = -7 + 19.31 * s
    t.loft(
      b.zinc,
      [
        [-1, 9.48, 3.96, 2.81],
        [1.75, 12.23, 6.71, 3.34],
        [86, 12.23, 6.71, 3.34],
        [89, 9.23, 3.71, 2.33],
      ],
      [0, 25, z],
    )
    for (const x of [11, 42, 79]) {
      const pad = -7 + s * 24.5
      shoe(b, p.frame, x, pad, 10.83, 19.18, 8.26, 14.64, 1.76)
      t.box(p.trim, [x, 21.39, pad + 2 * s], [5.48, 8.34, 4.33], mid ? 0.61 : 0)
      if (!mid) continue
      t.box(b.lamp, [x, 14.66, pad + s * 7.31], [4.72, 0.31, 0.27])
      t.pipe(b.rail, [x, 21.73, pad + 3.87 * s], [x, 21.73, pad + 5.11 * s], 1.53, fine ? 20 : 10)
    }
    if (!mid) continue
    for (let i = 0; i < 8; i++) {
      const x = 8 + 10.74 * i
      t.loft(
        i === 1 || i === 6 ? p.trim : p.rib,
        [[-0.64, 12.86, 7.31, 3.86], [0.64, 12.86, 7.31, 3.86]],
        [x, 25, z],
      )
      t.box(p.frame, [x, 26.48, z + 7.27 * s], [1.96, 5.12, 1.24], 0.28)
      if (!fine || i === 7) continue
      t.box(p.rib, [x + 5.37, 30.04, z + 6.84 * s], [9.84, 0.53, 0.76])
      t.box(i % 3 ? b.rail : b.signal, [x + 5.37, 30.16, z + 7.21 * s], [5.68, 0.17, 0.16])
      t.box(p.flank, [x + 5.37, 37.34, z], [8.77, 0.51, 3.73], 0.14)
    }
    // Both main drives are in cold maintenance, with the aft bells off.
    const d = -7 + 10.31 * s
    t.turn(b.rail, [0, 25, d], [[-16, 4.62], [-16, 5.83], [-15.17, 6.66], [-8.39, 6.66]], fine ? 28 : 14)
    t.pipe(p.dark, [-15.42, 25, d], [-8.16, 25, d], 4.85, fine ? 24 : 12)
    t.pipe(p.frame, [-16.36, 25, d], [-14.81, 25, d], 2.41, fine ? 20 : 10)
  }
  t.turn(p.rib, [114, 25, -7], [[-0.48, 5.96], [3.78, 5.96], [4.39, 5.35], [4.39, 3.84], [-0.31, 3.84]], fine ? 36 : mid ? 24 : 12)
  if (!mid) return
  t.pipe(p.dark, [113, 25, -7], [116.54, 25, -7], 4.81, fine ? 24 : 12)
  for (const s of both)
    t.box(b.zinc, [116.76, 25, -7 + s * 1.62], [0.73, 5.96, 2.97], 0.34)
  ribbon(b, tile.glazing, [98.61, 25.38, 10.35], [110.67, 25.38, 10.35], 3.34, 0.94)
  for (const x of [12, 38, 64]) {
    t.box(p.rib, [x, 35.12, -7], [23.41, 2.89, 22.52], 0.72)
    for (const s of both)
      t.box(b.zinc, [x, 36.91, -7 + s * 5.67], [21.04, 1.24, 10.47], 0.34)
    if (fine)
      for (const k of [-8, -4, 0, 4, 8])
        t.box(b.rail, [x + k, 37.56, -7], [0.44, 0.51, 20.84])
  }
  if (!fine) return
  for (let j = 0; j < 12; j++) {
    const a = j * Math.PI / 6, y = 25 + 4.78 * Math.cos(a), z = -7 + 4.78 * Math.sin(a)
    t.pipe(j % 3 ? b.rail : b.signal, [118.21, y, z], [118.84, y, z], 0.35, 8)
  }
}
