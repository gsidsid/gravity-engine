import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { pad, slab, beacon } from '../../fabric/armour'
import { coat, pier, seat } from '../../summits/section'
import { inland, returnWall } from '../reveal'
import { aggregate, concrete, dockLight, filter, mark, mill,
  redLead, roofRack, scale, steel, warning, wash } from './stock'

// A deep box girder has separate upper and lower flanges. The recessed
// web carries the transfer crew passage. Expansion joints and splice
// covers repeat along the rails, not across the press or mill buildings.
export function crossing(d: Yard, z: number) {
  const { box, mid, fine } = d
  const outboard = z > -2230
  pad(d, -140, z, 2996, 202, 501, 553, 24, outboard ? concrete : d.spine, 3.17)
  pad(d, -140, z, 2981, 188, 549, 585, 19, d.hull, 2.13)
  pad(d, -140, z, 2986, 195, 657, 686, 22, mill, 2.88)
  pad(d, -140, z, 2990, 183, 681, 707, 20, scale, 2.46)
  pier(d, scale, [-1595, 1315, 569, 667, z - 60, z + 60], 17, 3.13, {
    front: [[601, 639, outboard ? 'return' : 'office', 94]],
    rear: [[595, 617, 'return', 61]],
  })
  for (const s of sides) {
    const u = z + s * 51
    box(steel, -140, 711.23, u, 2921, 11.07, 15.82)
    box(warning, -140, 717.37, u, 2924, 4.42, 10.66)
    if (mid)
      for (let i = -9; i <= 9; i++) {
        const x = -140 + 150 * i
        box(rib, x, 710.56, u, 32.14, 9.44, 24.52, fine ? 1.42 : 0)
        if (fine)
          for (const q of sides)
            box(mill, x, 715.38, u + q * 10.34, 14.63, 2.63, 2.78)
      }
  }
  const face = z + 60
  const back = inland(d, -140, z - 60)
  for (let i = -6; i <= 6; i++) {
    const x = -140 + i * 209
    const paint = i % 3 === 0 ? redLead : mill
    seat(d, paint, [x - 21, x + 21, 575, 668, z - 79, z + 79], 5.7)
    if (mid) {
      coat(d, steel, [x - 12, x + 12, 586, 659, face + 17.1, face + 21.3], 3.89)
      if (fine)
        for (const y of [599, 644])
          d.t.pipe(zinc, [x, y, face + 20.8], [x, y, face + 22.87], 3.13, 8)
    }
    if (i === 6) continue
    const a = x + 104.5
    const window = i === -5 || i === 3 || i === 4
    if (window)
      pier(d, wash, [a - 76, a + 76, 584, 662, face - 17.25, face + 22.48], 7.14, 1.97, {
        front: [[594, 612, 'office', 14], [623, 650, 'view', 22]],
      })
    if (i % 2 === 0 && (!outboard || Math.abs(a + 140) > 470)) dockLight(d, a, 522, z + 100.21, 111, d.light, 33)
    if (!mid) continue
    // Service plates stand off the lower flange; the outer face of
    // the second girder is visible on the inland arrival.
    slab(d, [a, 565.43, 176, 22.38, 4.73], z + 93, z + 98, i % 3 ? scale : d.service, 1.63, steel)
    if (!window && fine) {
      for (const s of sides)
        d.box(mill, a + s * 65, 616, face + 2.46, 6.84, 73.57, 12.76, 1.02)
    }
    if (i % 3 === 0) filter(back, -i * 209 - 104.5, 637, 0, 130, 31.1, 4)
  }
  if (outboard) {
    // The yard identity occupies the full centre bay of the lower
    // flange and stays below the crew passage along the web.
    mark(d, 'COPPER SHIPWORKS', -140, 528, z + 99.86, 810, 38.8)
  } else {
    mark(back, 'TRANSFER', -550, 637, 0, 139, 27)
  }
}

// Each side of the lock bears on a broad lower block. The two upright
// cheeks leave an opening 148 m deep between them. No transverse wall
// or contact volume is allowed across this opening below the crosshead.
export function tower(d: Yard, west: boolean) {
  const { box, t, mid, fine } = d
  const x = west ? -1537 : 1228
  const front = west ? -1889 : -1902
  const rear = -4460 - front
  const half = west ? 167 : 172
  const metal = west ? redLead : wash
  pad(d, x, -2230, west ? 389 : 400, west ? 802 : 771, west ? -28 : -42, 82, 48, concrete, 6.2)
  pad(d, x, -2230, 366, 752, 73.61, 155, 36, d.spine, 5.4)
  const lower = west ? 152 : 149
  for (const s of sides) {
    const a = s < 0 ? rear : -2156, c = s < 0 ? -2304 : front
    pier(d, west ? concrete : aggregate, [x - half, x + half, lower, 545, a, c], 27, 4.39, {
      front: [[191, 219, 'shutter', 34], [306, 329, 'office', 47], [437, 470, 'return', 24]],
      east: [[243, 299, 'return', 25], [379, 402, 'view', 19]],
      rear: [[239, 311, 'return', 46], [392, 411, 'office', 34]],
      west: [[203, 227, 'office', 36], [348, 409, 'return', 18]],
    })
    // A vertical inspection rail climbs each cheek. The outside leg
    // carries removable feed-pipe covers, the inner leg a guide brake.
    for (const q of sides) {
      const u = x + (half - 58) * q
      const face = s > 0 ? d : inland(d, x, a)
      const b = s > 0 ? u : x - u, z = s > 0 ? c : 0
      slab(face, [b, 343, 53, 368, 12.8], z - 12.31, z + 10, q > 0 ? metal : scale, 3.12, mill)
      face.box(ink, b, 343.3, z + 10.1, 27.38, 324.41, 3.2)
      face.box(steel, b, 344.71, z + 11.61, 9.79, 310.73, 2.92)
      for (const h of [230, 351, 470]) {
        face.box(d.hull, b, h, z + 11.34, 33.17, 30.71, 5.57, mid ? 1.64 : 0)
        if (mid) face.box(d.light, b, h + 4, z + 14.11, 15.27, 4.17, 0.92)
      }
    }
    const view = returnWall(d, x + (west ? half : -half), (a + c) / 2, west ? 1 : -1)
    mark(view, west ? 'W 7' : 'D 2', 0, 330, 0, 118, 32)
    if (mid) {
      dockLight(view, 0, 487, 0, 133, d.fire, 27)
      if (fine) {
        filter(view, 0, 456, 0, 146, 41, 5)
        filter(view, 0, 175, 0, 79, 24, 4)
      }
    }
  }
  const width = west ? 384 : 412
  pad(d, x, -2230, width, west ? 766 : 744, 536, 609, 31, scale, 5.64)
  pier(d, d.hull, [x - 179, x + 179, 597, 737, -2573, -1887], 27, 4.91, {
    front: [[621, 647, 'view', 17], [683, 718, 'office', 27]],
    rear: [[615, 669, 'return', 31]],
    east: [[632, 657, 'view', 95]], west: [[657, 692, 'return', 86]],
  })
  pad(d, x, -2230, width - 4, 730, 726, 749, 41, mill, 4.61)
  const shoulder = west ? -1847 : -1858
  mark(d, west ? 'KEEL' : 'PLATE', x, 574, shoulder, 210, 31)
  if (west) {
    // Exposed hydraulic accumulator head. A short signal cabin faces
    // the yard in front of the taller lock.
    pier(d, scale, [x - 146, x + 146, 743, 870, -2581, -2361], 21, 4.53, {
      front: [[786, 821, 'return', 31], [837, 859, 'view', 19]],
      west: [[802, 840, 'office', 21]], rear: [[768, 816, 'return', 37]],
    })
    roofRack(d, x, 870, -2471, 224, 146, 13)
    for (const q of sides) {
      t.pipe(mill, [x + 74 * q, 880, -2471], [x + 74 * q, 897.37, -2471], 27.83, mid ? 32 : 16)
      beacon(d, x + 74 * q, 897.28, -2471, 2.12, 1.34)
    }
    pier(d, d.service, [x - 132, x + 132, 745.61, 807, -2328, -1914], 24, 4.13, {
      front: [[761, 789, 'view', 12]],
      east: [[768, 795, 'office', 31]],
    })
    for (const z of [-2160, -2050]) {
      box(steel, x, 806, z, 221, 11.7, 34)
      if (mid) box(warning, x, 812.21, z, 206, 2.7, 29)
    }
  } else {
    // Three banks of pulse-cleaned filter cassettes face the mill.
    pad(d, x, -2230, 351, 607, 739.22, 781, 35, aggregate, 3.91)
    for (const z of [-2424, -2230, -2036]) {
      const h = z === -2230 ? 849 : 816
      pier(d, scale, [x - 161, x + 161, 776.36, h, z - 84, z + 84], 19, 3.63, {
        east: [[788, 810, 'return', 14]], west: [[786, 806, 'view', 27]],
      })
      roofRack(d, x, h, z, 249, 133, 14)
      filter(d, x, 797, z + 84, 184, 24, 4)
    }
  }
}
