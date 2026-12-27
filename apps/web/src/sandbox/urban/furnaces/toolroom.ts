import { tile } from '../../port/kit'
import { type Coating, X, Y, Z } from '../../vessel/geometry'
import { type Site, both, ribbon } from '../valley/frame'

// A die shoe is a vertical extrusion. Breaking the *plan* corners leaves
// a full bearing face at each end, even on very tall guide columns.
export function shoe(
  b: Site, stock: Coating, x: number, z: number, foot: number, head: number,
  width: number, depth: number, clip: number,
) {
  const u = width / 2, v = depth / 2
  b.t.loft(stock, [[foot, u, v, clip], [head, u, v, clip]], [x, 0, z], [Y, X, Z])
}

// Fume extraction with two separately serviceable cells. The low desert
// collector exhausts through a removable filter rack. A snow-country return
// discharges horizontally under a traced hood. The valley stack has open
// sides between rain caps. All three bolt to the same roof cutout.
export function scrubber(b: Site, x: number, y: number, z: number) {
  const { t, p, ice, dry, mid, fine } = b
  shoe(b, p.frame, x, z, y - 0.44, y + 1.42, 21.6, 12.7, 1.69)
  for (const s of both) {
    const a = x + s * 4.87
    const h = y + (dry ? 3.34 : ice ? 5.82 : s > 0 ? 6.21 : 4.83)
    shoe(b, dry ? b.brick : ice ? b.zinc : p.rib, a, z, y + 1.17, h, 9.07, 10.43, 1.08)
    if (dry) {
      shoe(b, p.dark, a, z, h - 0.26, h + 0.38, 7.61, 8.93, 0.68)
      if (!mid) continue
      for (const c of both) {
        t.box(p.rib, [a + 3.38 * c, h + 0.59, z], [0.57, 0.69, 8.4])
        t.box(b.rail, [a, h + 0.52, z + 3.95 * c], [6.41, 0.48, 0.49])
      }
      for (let k = -3; k <= 3; k++) {
        t.box(k ? b.zinc : p.trim, [a, h + 0.57, z + k], [6.48, 0.53, 0.313])
      }
      if (fine)
        for (const u of both)
          t.box(p.frame, [a + 1.53 * u, h + 0.89, z], [0.24, 0.23, 8.07])
    } else {
      const top = h + (ice ? 0.77 : 1.48)
      shoe(b, p.dark, a, z, h - 0.23, top, 7.83, 8.79, 0.89)
      shoe(b, ice ? p.flank : b.zinc, a, z, top - 0.31, top + 0.56, 9.38, 11.34, 1.22)
      if (!mid) continue
      if (ice) {
        ribbon(b, tile.vent, [a - 3.38, y + 2.26, z + 5.21], [a + 3.38, y + 2.26, z + 5.21], 2.92, 0.87)
        t.box(p.frame, [a, h - 0.44, z + 5.53], [6.94, 0.53, 1.07])
        t.box(b.signal, [a, h - 0.55, z + 6.05], [5.37, 0.14, 0.19])
      } else {
        for (const d of both) {
          t.box(b.rail, [a, h + 0.51, z + 4.44 * d], [6.15, 0.28, 0.49])
          if (fine)
            for (const u of both)
              t.box(p.rib, [a + 2.61 * u, h + 0.59, z + 4.56 * d], [0.31, 1.6, 0.58])
        }
      }
    }
    if (fine)
      for (const d of both)
        t.pipe(b.rail, [a + 3.5 * d, y + 0.91, z + 5.42], [a + 3.5 * d, y + 0.91, z + 6.64], 0.245, 8)
  }
}
