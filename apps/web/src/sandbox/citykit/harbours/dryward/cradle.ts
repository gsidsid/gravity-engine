import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { type Coating, type V, cross, sub } from '../../../vessel/geometry'
import { pad, slab, beacon } from '../../fabric/armour'
import { coat, pier } from '../../summits/section'
import { centre, drop, gantries } from './map'
import { axle, bronze, dockLight, filter, mark, mill, redLead, redOxide, scale, steel, wash } from './stock'

// A transverse pressure frame for a heavy freighter, seen end-on from
// the stands. Trace the full skin from the aft fillet to the inner face
// of the opening. A separate flange receives each replacement bearing.
type Station = [z: number, halfWidth: number, halfHeight: number, cut: number, m: Coating]

function hoop(d: Yard) {
  const stations: Station[] = [
    [-2291, 450, 216, 77, scale],
    [-2279, 462, 228, 84, mill],
    [-2181, 462, 228, 84, d.spine],
    [-2169, 450, 216, 77, steel],
    [-2169, 412, 178, 61, d.alum],
    [-2172, 409, 175, 59, scale],
    [-2172, 396, 162, 54, ink],
    [-2165, 389, 155, 51, bronze],
    [-2165, 376, 148, 46, mill],
    [-2172, 369, 141, 42, steel],
    [-2275, 369, 141, 42, rib],
    [-2291, 385, 157, 51, redLead],
  ]
  const loop = ([z, w, h, k]: Station): V[] =>
    [[-w + k, -h], [w - k, -h], [w, -h + k], [w, h - k],
      [w - k, h], [-w + k, h], [-w, h - k], [-w, -h + k]]
      .map(([u, v]) => [centre + u, 117 + v, z])
  let a = loop(stations[stations.length - 1])
  for (const station of stations) {
    const b = loop(station)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      const normal = cross(sub(a[j], a[i]), sub(b[i], a[i]))
      d.t.face([a[i], a[j], b[j], b[i]], station[4], normal)
    }
    a = b
  }
}

export function section(d: Yard) {
  const { box, t, mid, fine } = d
  hoop(d)
  for (const s of sides) {
    const x = centre + s * 447
    // End locks sit on the straight web, outside the pressure seal.
    for (const h of [42, 192]) {
      slab(d, [x, h, 54, 88, 9], -2297, -2160, redLead, 4.38, steel)
      coat(d, scale, [x - 17, x + 17, h - 32, h + 32, -2162, -2159.67], 5.74)
      if (mid)
        for (const v of sides)
          t.pipe(bronze, [x, h + v * 14, -2161], [x, h + v * 14, -2158.38], 8.43, fine ? 20 : 12)
    }
    for (let i = -4; i <= 4; i++) {
      const a = centre + i * 79.5, v = 117 + s * 198.37
      slab(d, [a, v, 74, 31, i % 3 ? 3.4 : 6.8], -2171.4, -2164.83,
        i % 3 ? d.hull : redOxide, 1.44, mill)
      if (!mid) continue
      box(scale, a + 2.11, v, -2164.83, 38.13, 14.27, 3.83, 1.17)
      box(i % 2 ? steel : d.light, a + 2.11, v - 1.27, -2162.87, 28.11, 2.89, 1.24)
      if (fine)
        for (const side of sides)
          t.pipe(zinc, [a + side * 29, v, -2165.62], [a + side * 29, v, -2163.09], 2.61, 8)
    }
    // Bearing pads for the other half of the split keel stay on the
    // inner cylindrical work face. None project into the clear throat.
    if (!mid) continue
    for (const u of [-294, -97, 97, 294]) {
      const y = 117 + 141 * s
      box(mill, centre + u, y, -2229, 68, 6.57, 88, 2.41)
      box(wash, centre + u, y - s * 3.13, -2229, 49.82, 2.85, 72)
    }
  }
}

// The two trolleys move on the same pair of rails. Their service
// vestibule spans only the gap between drums. Four independent falls
// come down inside the gap between the bridge beams.
export function winch(d: Yard) {
  const { box, t, mid, fine } = d
  pier(d, redLead, [centre - 304, centre + 304, 746, 799, -2298, -2162], 18, 3.76, {
    front: [[759, 782, 'office', 74]], rear: [[755, 782, 'return', 91]],
  })
  for (const x of gantries) {
    pad(d, x, -2230, 146, 544, 706, 773, 27, scale, 4.12)
    pad(d, x, -2230, 119, 390, 762, 787, 21, mill, 2.73)
    for (const z of [-2416, -2044]) {
      pad(d, x, z, 133, 139, 704.24, 736.51, 16, redLead)
      for (const s of sides)
        t.pipe(steel, [x + 37 * s, 728, z - 76.43], [x + 37 * s, 728, z + 76.43], 14.38, mid ? 24 : 12)
    }
    const n = fine ? 40 : mid ? 28 : 18
    // Two shaft ends are carried in their own pillow blocks.
    t.pipe(mill, [x, 806, -2390], [x, 806, -2070], 35, n)
    for (const z of [-2388, -2072]) {
      pad(d, x, z, 113, 53, 778.61, 845.41, 11.64, redOxide, 3.17)
      if (mid)
        for (const s of sides)
          box(d.lip, x + 37.37 * s, 807, z + 26, 9.31, 53, 7.85, 1.86)
    }
    axle(d, x, 807, -2045.5, 26.71)
    for (const z of [-2324, -2249, -2174]) {
      t.pipe(scale, [x, 806, z - 9.18], [x, 806, z + 9.18], 43.64, n)
      if (mid) t.pipe(bronze, [x, 806, z - 2.94], [x, 806, z + 2.94], 44.3, n)
    }
    beacon(d, x - 31, 845.32, -2071, 1.57, 2.72)
    pad(d, x, -2230, 85, 124, 681, 719, 14.73, steel, 2.83)
    pad(d, x, -2230, 103, 127, 323, 378.84, 18.46, redLead, 4.13)
    pad(d, x, -2230, 87, 114, 376.6, 396.44, 11.71, mill)
    for (const z of drop) {
      for (const s of sides) {
        const u = x + s * 14.5
        t.pipe(steel, [u, 388, z], [u, 694, z], 3.61, fine ? 12 : 8)
        if (mid) {
          t.pipe(scale, [u, 392, z], [u, 414, z], 6.31, 12)
          t.pipe(d.lip, [u, 672, z], [u, 689, z], 5.47, 12)
        }
      }
    }
    if (mid) {
      dockLight(d, x, 360, -2166.51, 52, d.fire, 17)
      filter(d, x, 751, -1958, 69.72, 26.3, 4)
    }
  }
  mark(d, 'RIB LIFT', centre, 788.93, -2162, 163, 10.73)
}
