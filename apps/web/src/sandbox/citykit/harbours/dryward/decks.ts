import { type Yard, ink, rib, sides } from '../../../urban/admiralty/works'
import { pad, slab } from '../../fabric/armour'
import { pier, seat } from '../../summits/section'
import { returnWall } from '../reveal'
import { west, east } from './map'
import { concrete, dockLight, filter, mill, redLead, scale, steel, warning } from './stock'

// Gates are in the deck substructure, not the raised workshop above it.
// The upper steel return carries a continuous guide rail. All suspended
// services stop within the lower chamfer to avoid the streets below.
function quay(d: Yard, millSide: boolean, outer: boolean) {
  const { box, mid, fine } = d
  const [x, z, u, v, low] = (millSide ? east : west)[outer === millSide ? 1 : 0]
  const h = millSide ? -19 : 0
  const a = z - v, c = z + v
  pad(d, x, z, u * 2 - 22, v * 2 - 84, low + 2, low + 39, 37, scale, 4.18)
  pier(d, concrete, [x - u + 17, x + u - 17, low + 30, h - 41, a + 22, c - 22], 33, 4.16, {
    front: [[low + 51, h - 66, 'shutter', 53]],
    rear: [[low + 48, h - 62, 'return', 32]],
    east: [[low + 56, low + 83, 'return', 103]],
    west: [[low + 46, low + 79, 'return', 81]],
  })
  pad(d, x, z, u * 2, v * 2, h - 52, h - 11, 31, mill, 2.68)
  pad(d, x, z, u * 2 - 25, v * 2 - 32, h - 14, h, 27, d.spine, 1.33)
  const n = outer ? 9 : 7
  for (const s of sides) {
    const wall = returnWall(d, x + s * (u - 17), z, s > 0 ? 1 : -1)
    const rail = x + s * (u - 44)
    box(ink, rail, h - 0.46, z, 27.63, 3.12, 2 * v - 132)
    box(steel, rail, h + 1.37, z, 10.46, 2.83, 2 * v - 144)
    for (let k = 0; k < n; k++) {
      const pitch = (v * 2 - 185) / n, q = (k - (n - 1) / 2) * pitch
      slab(wall, [q, (low + h) / 2, 56, h - low - 41, 12], -14, 11.35, k % 4 ? scale : d.hull, 2.87, mill)
      if (!mid) continue
      wall.box(d.lip, q, low + 69.5, 8.53, 33.19, 61.4, 6.36)
      dockLight(wall, q, low + 74.2, 10.72, 18.5, k % 3 ? d.dim : d.fire)
      if (fine) {
        filter(wall, q, low + 51, 10.02, 23.17, 19.54, 4)
        for (const t of sides)
          wall.box(steel, q + t * 21, (low + h) / 2, 10.74, 2.17, h - low - 82, 3.19)
      }
    }
    if (mid)
      for (let k = -6; k <= 6; k++) {
        const a = z + (v - 113) * k / 6
        box(k % 3 === 0 ? d.hull : mill, rail, h + 2.4, a, 14.67, 3.54, 37, fine ? 0.76 : 0)
        box(d.light, rail, h + 4.19, a, 5.16, 0.68, 23)
      }
  }
  // Butt-welded wear plates with expansion gaps. A recessed channel
  // carries the survey datum along the centre of each transport lane.
  if (mid) {
    const n = fine ? 24 : 12, step = (v * 2 - 102) / n
    for (let j = 0; j < n; j++) {
      const q = z + (j - (n - 1) / 2) * step
      box(mill, x, h - 0.36, q, u * 2 - 147, 0.86, step - 2.21)
      if (fine) box(rib, x + u * 0.42, h + 0.13, q, 13.97, 0.28, step - 2.57)
    }
  }
}

export function dryDock(d: Yard) {
  quay(d, false, true)
  quay(d, false, false)
  // The keel pit is lower than the armoured yards on either side.
  // Its channel stops at two independent fixed abutments.
  for (const [x, z, u, v, low] of west.slice(2, 4)) {
    pad(d, x, z, 2 * u - 1, 2 * v - 2, low + 2, -52, 22, concrete, 3.18)
    pad(d, x, z, 2 * u - 7, 2 * v - 9, -57, -0.49, 17, scale, 2.77)
    for (const s of sides)
      d.box(steel, x + s * 63, -0.22, z, 15.67, 2.72, 2 * v - 49)
  }
  pad(d, -1885, -1700, 315, 1277, -416, -342, 21, concrete, 3.37)
  for (const s of sides) {
    const x = -1885 + s * 119.5
    seat(d, rib, [x - 18.77, x + 18.77, -357, -115, -2317, -1083], 9)
    const wall = returnWall(d, x - 18.77 * s, -1700, s > 0 ? -1 : 1)
    for (let i = -3; i <= 3; i++) {
      const u = i * 143
      slab(wall, [u, -225, 49, 203, 9.87], -5.11, 1.36, redLead)
      if (d.mid) wall.box(d.light, u, -198, 1.29, 22, 3, 0.74)
    }
    d.box(mill, -1885 + s * 57, -340, -1700, 28, 7.41, 1251)
  }
  if (!d.mid) return
  for (let j = -5; j <= 5; j++)
    d.box(warning, -1885, -341.69, -1700 + j * 113, 69, 1.98, 9)
}

export function supply(d: Yard) {
  quay(d, true, true)
  quay(d, true, false)
  // Two transverse crossovers leave the service trench open in the
  // middle, directly over the enclosed civilian interchange.
  for (const [x, z, u, v, low] of east.slice(2)) {
    pad(d, x, z, 2 * u - 11, 2 * v - 7, low + 2, -42, 15.7, concrete, 3.17)
    pad(d, x, z, 2 * u - 5, 2 * v - 13, -46, -19.49, 13, mill, 1.48)
    for (const s of sides) {
      d.box(scale, x, -18.83, z + s * (v - 35), 2 * u - 12, 5.92, 38.75)
      if (d.mid) d.box(d.lip, x, -15.49, z + s * (v - 35), 2 * u - 17, 1.51, 5.62)
    }
  }
}
