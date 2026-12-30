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

// The centre pair of split rings is left unobstructed for dismantling.
// All plant between them works on the same shaft centre (y 49, z -6).
// Clamp shoes, covers and ducts stop short of the two ring bolt circles.
export function recovery(b: Site) {
  const { t, p, mid, fine } = b
  if (b.ice) {
    // Closed heat recovery jacket. The frost-resistant upper half can
    // be raised independently on the four short guides around the rim.
    shoe(b, p.frame, -46, -6, 58.31, 68.72, 30.7, 37.91, 3.52)
    shoe(b, b.zinc, -46, -6, 67.16, 70.19, 31.86, 39.43, 3.91)
    shoe(b, p.flank, -46, -6, 69.32, 74.38, 21.26, 25.62, 3.13)
    if (!mid) return
    ribbon(b, tile.service, [-57.64, 59.21, 12.92], [-34.36, 59.21, 12.92], 6.73, 1.81, 8)
    for (const x of [-58, -34]) {
      for (const z of [-21.73, 9.73]) {
        t.pipe(b.rail, [x, 66.78, z], [x, 73.71, z], 1.14, fine ? 14 : 8)
        t.pipe(b.brick, [x, 71.87, z], [x, 72.84, z], 1.58, fine ? 14 : 8)
      }
    }
    if (fine)
      for (const x of [-52, -46, -40]) {
        t.box(p.frame, [x, 74.31, -6], [2.43, 0.94, 21.76], 0.25)
        t.box(b.signal, [x, 74.73, 1.54], [1.13, 0.28, 4.49])
      }
  } else if (b.dry) {
    // A sun screen stands on the drive slab rather than on the
    // hot barrel, leaving an air gap at the top and on both sides.
    for (const x of [-59, -33]) {
      for (const z of [-28.38, 16.38]) {
        shoe(b, p.rib, x, z, 33.26, 73.52, 4.87, 4.83, 0.92)
        if (mid) shoe(b, b.retaining, x, z, 34.39, 39.73, 6.74, 6.38, 1.21)
      }
      t.box(b.brick, [x, 72.63, -6], [6.38, 4.11, 50.32], 0.74)
    }
    for (let i = -3; i <= 3; i++) {
      const z = -6 + i * 6.92
      t.box(i === 0 ? p.rib : b.zinc, [-46, 74.97, z], [31.29, 1.33, 5.44], mid ? 0.43 : 0)
      if (!fine) continue
      t.box(p.frame, [-46, 75.64, z + 1.61], [29.53, 0.32, 0.53])
      for (const x of [-58.97, -33.03])
        t.box(p.trim, [x, 75.83, z + 1.61], [1.12, 0.41, 1.22], 0.08)
    }
    if (mid) {
      t.box(p.frame, [-46, 71.79, 17.33], [29.58, 3.41, 2.46])
      t.box(b.lamp, [-46, 70.54, 18.51], [19.33, 0.51, 0.33])
    }
  } else {
    // Twin wet separators draw vapour from the crown. The level bridge
    // connects both knock-out pots, each with its own isolation collar.
    const n = fine ? 24 : mid ? 16 : 12
    for (const x of [-54, -38]) {
      t.pipe(p.rib, [x, 63.71, -6], [x, 76.67, -6], 5.38, n)
      t.pipe(b.rail, [x, 75.46, -6], [x, 77.52, -6], 6.21, n)
      if (!mid) continue
      t.pipe(b.brick, [x, 68.62, -6], [x, 70.67, -6], 5.86, n)
      t.pipe(b.zinc, [x, 77.16, -6], [x, 78.21, -6], 4.73, n)
      t.box(p.frame, [x, 69.41, 0.12], [1.87, 1.64, 1.52], 0.22)
      t.box(b.signal, [x, 69.41, 0.89], [1.16, 0.34, 0.16])
    }
    t.pipe(b.zinc, [-51, 73.21, -6], [-41, 73.21, -6], 2.14, n)
    if (fine)
      for (const x of [-47.31, -44.69])
        t.pipe(p.frame, [x - 0.29, 73.21, -6], [x + 0.29, 73.21, -6], 2.78, 18)
  }
}
