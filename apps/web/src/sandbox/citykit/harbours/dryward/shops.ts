import { type Yard, ink, sides, zinc } from '../../../urban/admiralty/works'
import { beacon, pad, slab } from '../../fabric/armour'
import { coat, pier } from '../../summits/section'
import { returnWall } from '../reveal'
import { aggregate, axle, bronze, concrete, dockLight, filter, grating, mark,
  mill, redLead, redOxide, refractory, roofRack, scale, steel, warning, wash } from './stock'

// Tall rear end of the repair quay. The headstock faces an open trail
// of rail trucks; its outboard side contains a stripped-down component
// hall and the inboard side a service return for the dock hydraulics.
export function fitting(d: Yard) {
  const { box, mid, fine } = d
  pier(d, concrete, [-2602, -2040, 0, 191, -2718, -2209], 47, 5.74, {
    front: [[6, 95, 'shutter', 76], [117, 151, 'view', 35]],
    west: [[31, 86, 'return', 56], [117, 152, 'office', 71]],
    rear: [[62, 133, 'return', 91]], east: [[103, 147, 'office', 40]],
  })
  pier(d, redLead, [-2554, -2097, 188, 325, -2684, -2269], 33, 5.93, {
    front: [[201, 239, 'office', 64], [281, 302, 'view', 83]],
    west: [[245, 296, 'return', 61]], east: [[208, 234, 'view', 72]],
    rear: [[216, 245, 'view', 30]],
  })
  mark(d, 'FIT OUT', -2328, 260, -2269, 224, 31.73)
  pad(d, -2405, -2470, 294, 262, 322.83, 389, 27.14, scale, 4.37)
  filter(d, -2405, 357, -2339, 213, 47, 7)
  roofRack(d, -2405, 389, -2470, 227, 214, 16)
  for (const s of sides) {
    const x = -2321 + 201 * s
    slab(d, [x, 92, 39, 176, 7.63], -2216, -2195, mill, 3.82, steel)
    box(ink, x, 91, -2195, 17.83, 137, 2.14)
    box(d.light, x, 91.34, -2193.91, 4.27, 95, 1.76)
    const socket = -2405 + 97 * s
    d.t.pipe(steel, [socket, 397, -2470], [socket, 408, -2470], 7.64, mid ? 16 : 10)
    beacon(d, socket, 407.36, -2470, 3.92, 1.75)
  }
  // A shorter calibrating house leaves room for the thrust sled
  // between it and the headstock. Its drive spindle faces the apron.
  pier(d, aggregate, [-2574, -2101, 0, 148, -1242, -771], 34, 4.93, {
    rear: [[9, 89, 'shutter', 72]], east: [[42, 106, 'return', 66]],
    front: [[26, 54, 'office', 31], [108, 127, 'view', 36]],
    west: [[48, 96, 'return', 42]],
  })
  pier(d, d.hull, [-2522, -2199, 137.24, 264, -1200, -818], 29, 3.74, {
    east: [[188, 219, 'view', 81]], rear: [[190, 247, 'return', 58]],
    west: [[167, 199, 'office', 41], [220, 246, 'return', 66]],
  })
  for (const x of [-2424, -2297]) {
    axle(d, x, 202, -818, 41.36)
    roofRack(d, x, 264, -1013, 109, 269, 8)
  }
  mark(d, 'C 08', -2337, 81, -771, 153, 31)
  // One service plinth and two insulated busbars continue through
  // the relay huts and into the headstock at the far end.
  pad(d, -2535, -1720, 102, 1012, -13.48, 8.12, 8.23, scale, 1.84)
  for (const s of sides) {
    const x = -2535 + 36 * s
    d.t.pipe(s > 0 ? bronze : steel, [x, 9.72, -2223], [x, 9.72, -1217], 3.19, mid ? 12 : 8)
  }
  for (const z of [-1982, -1689, -1396]) {
    // Three separate relay houses leave two walk-through breaks in
    // the gallery. Their heat sinks face out over the city.
    pier(d, wash, [-2589, -2481, 0, 79, z - 126, z + 126], 13.2, 2.37, {
      west: [[17, 51, 'return', 48]], east: [[33, 57, 'view', 29]],
    })
    roofRack(d, -2535, 79, z, 69, 179, 5)
  }
  pad(d, -2064, -1720, 71, 1010, -7, 61, 17.76, redLead, 3.81)
  pad(d, -2220, -1719, 93, 1005, -6.35, 11.28, 11.64, scale, 1.36)
  for (const s of sides)
    box(steel, -2220 + s * 27, 13, -1719, 11.26, 5.52, 906)
  if (!mid) return
  for (let i = 0; i < 10; i++) {
    const z = -2130 + 91 * i
    box(i % 3 ? mill : redOxide, -2220, 16.89, z, 83.42, 6.51, 27.14, 1.62)
    box(grating, -2220, 20.28, z, 66.71, 1.44, 17.39)
    const wall = returnWall(d, -2028.5, z)
    dockLight(wall, 0, 41, 0, 54, i % 3 ? d.dim : d.fire)
    if (fine)
      for (const s of sides) wall.box(steel, s * 32, 30.6, 0.47, 5.7, 46, 7.65)
  }
  filter(d, -2520, 77, -771, 43, 27, 4)
}

export function dispatch(d: Yard) {
  pier(d, scale, [-1723, -1349, 0, 91, -1111, -717], 35, 3.27, {
    front: [[27, 54, 'view', 41]], rear: [[8, 51, 'shutter', 44]],
    west: [[41, 73, 'office', 28]], east: [[26, 62, 'return', 39]],
  })
  roofRack(d, -1527, 89, -914, 269, 291, 15)
  mark(d, 'KEEL', -1536, 71, -717, 135, 16)
}

export function terminal(d: Yard) {
  // Passengers rise into the staffed transfer hall and move forward
  // over the inner edge of the plate yard, above the open cargo road.
  pier(d, d.service, [1129, 1418, -34, 103, -1692, -1476], 21, 4.37, {
    east: [[18, 49, 'office', 21]], west: [[29, 74, 'view', 18]],
    rear: [[24, 61, 'return', 26]],
  })
  roofRack(d, 1273, 103, -1584, 221, 147, 11)
  pier(d, mill, [1184, 1384, -29, 51, -1488, -717], 17.2, 3.19, {
    east: [[7, 36, 'view', 46]], west: [[6, 28, 'office', 73]],
  })
  for (const x of [1241, 1330])
    pad(d, x, -1111, 68, 617, 48.27, 61.41, 8.21, scale, 1.71)
  for (let i = 0; i < 6; i++) {
    const z = -1347 + 89 * i
    d.box(i === 3 ? redLead : d.alum, 1284, 58.61, z, 207, 14.86, 34.91, 2.21)
    if (d.mid) d.box(d.fire, 1387.33, 58.63, z, 1.82, 3.12, 27.61)
  }
  pier(d, wash, [1070, 1417, -27, 126, -856, -629], 27, 4.91, {
    front: [[18, 54, 'view', 27], [64, 79, 'office', 32]],
    east: [[72, 95, 'view', 28]], west: [[31, 65, 'view', 28]],
    rear: [[81, 101, 'return', 55]],
  })
  mark(d, 'CONCOURSE', 1244, 100, -629, 205, 27)
  pad(d, 1243, -742, 273, 143, 124.62, 149, 24.23, mill, 2.37)
  roofRack(d, 1243, 149, -742, 176, 88, 9)
}

export function charge(d: Yard) {
  const { t, box, mid, fine } = d
  // From rear to front, the hot billet store, exposed twin ways and
  // the outfeed housing feed into the older filtration and press works.
  pier(d, concrete, [1679, 2174, -28, 166, -2611, -1926], 42, 6.42, {
    front: [[7, 93, 'shutter', 49]], east: [[76, 123, 'office', 46]],
    west: [[31, 72, 'return', 103]], rear: [[32, 94, 'return', 51]],
  })
  pier(d, refractory, [1699, 2133, 157, 334, -2553, -2027], 33, 4.13, {
    front: [[181, 225, 'return', 58], [284, 313, 'office', 41]],
    east: [[209, 267, 'return', 91]], west: [[185, 219, 'view', 39]],
    rear: [[263, 295, 'office', 52]],
  })
  mark(d, 'CHARGE', 1916, 253, -2027, 267, 41)
  for (const x of [1854, 2035]) {
    pier(d, scale, [x - 69, x + 69, 319, 457, -2464, -2109], 22, 4.37, {
      front: [[372, 432, 'return', 21]], rear: [[343, 416, 'return', 17]],
      east: [[392, 411, 'view', 37]],
    })
    pad(d, x, -2287, 133, 337, 452.61, 479, 17.39, redLead, 3.17)
    pad(d, x, -2287, 103, 314, 476, 481, 14.69, ink, 1.34)
    for (let i = -3; i <= 3; i++) {
      const z = -2287 + i * 41
      box(mill, x, 481, z, 96, 5.72, 12.36)
      if (mid)
        for (const s of sides) box(steel, x + 37 * s, 483.17, z, 8.27, 2.64, 23.14)
    }
  }
  for (const x of [1771, 2034]) {
    pad(d, x, -1667, 108, 683, -25, 31, 16, scale, 3.72)
    for (const s of sides) box(redLead, x + s * 41, 41, -1667, 18.61, 31, 670)
    const n = fine ? 24 : mid ? 16 : 12
    for (let i = 0; i < 9; i++) {
      const z = -1911 + 64 * i
      t.pipe(steel, [x - 51, 42, z], [x + 51, 42, z], 19.6, n)
      if (mid)
        for (const s of sides)
          t.pipe(bronze, [x + s * 48, 42, z], [x + s * 55, 42, z], 12.73, n)
    }
    box(warning, x, 65, -1649, 62.14, 7.23, 521)
  }
  pier(d, redLead, [1677, 2194, -34, 148, -1335, -827], 46, 5.11, {
    front: [[26, 71, 'return', 35]], rear: [[13, 92, 'shutter', 41]],
    east: [[45, 87, 'view', 63]], west: [[64, 99, 'office', 112]],
  })
  pier(d, mill, [1730, 2130, 137, 244, -1303, -918], 29, 4.73, {
    front: [[174, 213, 'office', 54]], east: [[162, 219, 'return', 36]],
    west: [[174, 213, 'view', 21]],
  })
  roofRack(d, 1930, 244, -1110, 321, 256, 21)
  mark(d, 'CONVERSION', 1935, 108, -827, 281, 39)
  if (mid)
    for (const x of [1782, 2088]) {
      coat(d, scale, [x - 28, x + 28, 23, 129, -836, -821], 11.41)
      for (const y of [46, 111]) t.pipe(zinc, [x, y, -822], [x, y, -817], 8.61, 12)
    }
}
