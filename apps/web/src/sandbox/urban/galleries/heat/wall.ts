import { tile } from '../../../port/kit'
import { label, legend } from '../../../port/legends'
import { type V, Y, Z } from '../../../vessel/geometry'
import { type Site, both, down } from '../../valley/frame'
import { run, seal, walk } from './common'

// A lined duct bank against the abutment. The fascia bridges the
// construction openings on adjacent wards. The bottom 2.2 m uses only
// 19 cm of the wall's depth so the entire gallery remains accessible.
export function lining(b: Site, kind: number) {
  const { t, g, p, fine, mid, ice, dry } = b
  const u = -7.948
  run(b, p.frame, [walk, u], [-0.51, u], Z)
  if (!mid) return
  run(b, p.dark, [walk, u], [walk + 0.46, -7.837], Z)
  run(b, b.zinc, [walk + 0.46, -7.837], [walk + 0.59, u], Z)
  run(b, p.rib, [-2.37, u], [-2.14, -7.64], Z)
  run(b, dry ? b.brick : ice ? b.zinc : p.flank, [-2.14, -7.64], [-0.71, -7.34], Z)
  run(b, p.frame, [-0.71, -7.34], [-0.43, -7.99], Y)
  const cabinets =
    kind === 0 ? [-18.57, -4.67, 16.5] : kind === 1 ? [-16.63, -0.74, 15.83] : [-14.37, -5.16, 14.24]
  for (const [i, x] of cabinets.entries()) {
    const lock = i === 1
    const w = lock ? 2.13 : kind === 2 ? 2.82 : 3.37
    const h = -2.74
    const z = -7.872
    const slot: V[] = [
      [x - w, h, z],
      [x + w, h, z],
      [x + w, -4.18, z],
      [x - w, -4.18, z],
    ]
    g.sheet(lock ? tile.service : kind === 1 ? tile.rib : tile.vent, 0x868e90, slot, Z)
    t.box(p.trim, [x, -2.53, -7.73], [2 * w + 0.42, 0.154, 0.521])
    if (!fine) continue
    t.box(b.lamp, [x, -2.588, -7.512], [2 * w - 0.24, 0.064, 0.129])
    for (const s of both) t.box(b.zinc, [x + s * w, -3.52, -7.908], [0.126, 1.99, 0.174])
    if (lock) {
      t.box(p.dark, [x, -3.38, -7.887], [1.98, 0.67, 0.155])
      legend(t, label.interlock, [x, -3.38, -7.804], 1.76, 0.464, 0.43)
    }
  }
  if (!fine) return
  // Edge-on approach plates are lit on both faces. They live above
  // the headroom plane even on the narrowest frost-weather walk.
  const id = [label.door, label.return, label.regulator][kind]
  for (const x of [cabinets[0], cabinets[2]]) {
    const v = -6.64
    t.box(seal, [x, -2.18, v], [0.165, 0.712, 2.58])
    t.box(p.trim, [x, -1.83, v], [0.219, 0.132, 2.61])
    t.box(b.lamp, [x, -2.514, v], [0.163, 0.107, 2.41])
    for (const s of both) legend(t, id, [x + s * 0.099, -2.164, v], 2.21, 0.511, 0.82, [0, 0, -s], Y)
  }
  // Thin protected light in the drip return. A dark baffle screens its
  // upper face. A separate colour bar warms the snow-country corridor.
  for (const [l, r] of [
    [-28, -20],
    [6.34, 12.13],
    [21.83, 30.29],
  ]) {
    const centre = (l + r) * 0.5
    t.box(p.dark, [centre, -2.169, -7.597], [r - l, 0.178, 0.33])
    t.face(
      [
        [l + 0.13, -2.266, -7.616],
        [r - 0.13, -2.266, -7.616],
        [r - 0.13, -2.251, -7.437],
        [l + 0.13, -2.251, -7.437],
      ],
      ice ? b.lamp : b.signal,
      down,
    )
  }
}
