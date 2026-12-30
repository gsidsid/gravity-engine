import { type Yard, ink, rib, sides } from '../../../urban/admiralty/works'
import { pad, slab } from '../../fabric/armour'
import { coat, pier, seat } from '../../summits/section'
import { inland, returnWall } from '../reveal'
import { railLevel, stationX, stationZ, tracks } from './map'
import { aggregate, concrete, dockLight, filter, mark, mill, redLead, scale, steel,
  warning, wash } from './stock'

// The bottom block remains embedded below the street. Ground passages
// turn between neighbouring foundations, never through a bearing. West
// carries lift brakes; east carries exhaust and the clean-water return.
export function foot(d: Yard, x: number, z: number) {
  const { box, t, mid, fine } = d
  const left = x < 0, outer = Math.abs(x) > 1800
  const freight = left && outer
  const nose = z + 103
  const plinth = freight ? aggregate : left ? concrete : outer ? d.hull : wash
  pad(d, x, z, 218, 213, -906, -665, outer ? 22 : 34, concrete, 3.61)
  pad(d, x, z, 203, 194, -674, -617, 27.48, plinth, 4.21)
  pad(d, x, z, 168, 137, -627, -262, left ? 16 : 24, left ? d.spine : concrete, 3.19)
  pad(d, x, z, 179, 156, -366, -332, 21, scale, 3.37)
  pad(d, x, z, 179.34, 153.16, -602, -572, 17, steel, 2.92)
  pad(d, x, z, 219, 191, -271, -220, 22.17, scale, 3.31)
  pad(d, x, z, 281, 282, -230, -128, 31, d.spine, 4.16)
  // Saddles load into the middle of the caisson. Outside faces of the
  // outboard piers take salt trays and weather doors at street level.
  const face = returnWall(d, x + (left ? -84 : 84), z, left ? -1 : 1)
  if (left) {
    for (const s of sides) {
      const a = x + s * 43
      slab(d, [a, -449, 34, 332, 9], z + 64, z + 78.4, outer ? scale : redLead, 1.44, steel)
      if (mid) box(steel, a, -442, z + 78.31, 10.63, 302, 3.8)
    }
    if (mid) {
      slab(face, [0, -467, 87, 119, 14], -4.72, 0.74, scale, 2.13, mill)
      filter(face, 0, -477, 0.41, 68, 64, 7)
      dockLight(face, 0, -426, 0.56, 54, d.fire)
    }
  } else {
    for (const s of sides) {
      const u = x + 48 * s
      const n = fine ? 20 : mid ? 14 : 8
      t.pipe(s > 0 ? mill : redLead, [u, -611, z - 69], [u, -257, z - 69], 8.12, n)
      for (const h of [-566, -336]) {
        t.pipe(steel, [u, h - 7.28, z - 69], [u, h + 7.28, z - 69], 11.91, n)
        if (fine) t.pipe(ink, [u, h, z - 69], [u, h + 2.34, z - 69], 12.6, 14)
      }
    }
    if (mid) filter(d, x, -397, z + 68.5, 81, 51, 7)
  }
  if (!mid) return
  const top = z < -2000
  if (top || freight) {
    slab(d, [x, -703, 96, 51, 6.61], nose - 1.34, nose + 4.82, ink)
    coat(d, wash, [x - 43, x + 43, -726, -684, nose + 4.32, nose + 5.27], 4)
    dockLight(d, x, -671, z + 105.2, 91, d.light, 18)
    if (fine)
      for (let i = -3; i <= 3; i++)
        box(mill, x, -705 + i * 4.77, nose + 5.36, 77, 1.22, 0.87)
  } else {
    filter(d, x, -715, z + 101.21, 116, 55, 5)
  }
  if (fine)
    for (const s of sides) {
      const a = x + s * 56
      box(scale, a, -641, z + 96.37, 17, 25, 9.36, 1.57)
      box(warning, a, -637, z + 101, 11.17, 5.2, 1.2)
    }
}

function rails(d: Yard) {
  // Top of steel equals the outward guideway datum. The two vehicle
  // centres lie eight metres either side of the passenger hall axis.
  const { box, mid, fine } = d
  const x = (stationX + 1310) / 2, length = stationX - 1310
  for (const z of tracks) {
    box(ink, x - 0.35, railLevel - 1.18, z, length - 0.7, 1.33, 12.22)
    for (const s of sides) {
      box(steel, x - 0.15, railLevel - 0.37, z + s * 2.08, length + 0.3, 0.74, 0.91)
      if (mid) box(d.lip, x - 0.28, railLevel - 0.43, z + s * 5.13, length - 0.1, 0.72, 0.39)
    }
    if (fine) {
      for (let i = 0; i < 52; i++)
        box(rib, 1317.5 + i * 17.45, railLevel - 0.46, z, 1.33, 0.36, 11.29)
    }
  }
}

function lift(d: Yard, s: number) {
  const z = stationZ + 63 * s
  const { box, t, mid, fine } = d
  pad(d, 1330, z, 115, 54, -467, 42, 9.24, d.spine, 1.73)
  for (const v of sides) {
    const a = z + 14 * v
    box(ink, 1387.21, -315, a, 7.41, 281.67, 17.43)
    t.pipe(steel, [1391, -452, a], [1391, -186.35, a], 2.27, mid ? 12 : 6)
    if (fine)
      for (let i = 0; i < 8; i++) {
        const y = -434 + 32 * i
        box(redLead, 1391.74, y, a, 5.38, 3.17, 13.63, 0.36)
      }
  }
  const h = s > 0 ? -382 : -239
  pad(d, 1386, z, 25, 51, h, h + 49, 4.93, wash, 1.66)
  const front = returnWall(d, 1398.5, z)
  front.box(d.fire, 0, h + 39, 0, 30.38, 1.32, 1.21)
  if (mid) front.box(d.glass, 0, h + 21, 0, 36.3, 19.48, 1.09)
}

export function stationHall(d: Yard) {
  const { box, mid, fine } = d
  const z = stationZ
  pad(d, 1729, z, 970, 209, -576, -541, 19.4, scale, 3.34)
  seat(d, concrete, [1251, stationX, -548, -524.21, -1694, -1486], 7.3)
  rails(d)
  seat(d, scale, [1258, stationX - 7.17, -495, -462, -1691, -1489], 11.37)
  pad(d, 1735, z, 951, 189, -465, -448, 17.19, concrete, 2.57)
  // The end wall is set just behind the buffers. Passengers leave the
  // trains on either side of it and ascend in two independent shafts.
  seat(d, wash, [1233, 1309.86, -553, -457, -1673, -1507], 7.94)
  const end = returnWall(d, 1309.86, z)
  end.box(d.light, 0, -502.71, -0.1, 44.24, 1.24, 0.47)
  for (const s of sides) {
    const wall = s > 0 ? inland(d, 1716, z + 48) : d
    const y = railLevel
    const a = s > 0 ? 0 : 1716, f = s > 0 ? 0 : z - 48
    pad(d, 1734, z + 65 * s, 958, 68, -524.72, y + 0.63, 2.4, steel)
    const lip = z + 36 * s
    box(warning, 1743, y + 0.68, lip, 931, 0.23, 1.21)
    const back = z + 93 * s
    seat(d, aggregate, [1257, 2207, y - 1.33, -488, back - 7.4, back + 7.4], 3.44)
    // Leave space behind the long pier for transfer to the lift lobby.
    pier(wall, d.service, [a - (s > 0 ? 461 : 243), a + (s > 0 ? 243 : 461), -524, -490, f - 42, f], 6.71, 1.72, {
      front: [[-516.3, -500.3, 'view', 23]],
    })
    for (let i = 0; i < 7; i++) {
      const x = 1420 + i * 126
      box(mill, x, -507, lip + s * 5, 12.94, 32.48, 11.28, 1.61)
      if (!mid) continue
      box(d.light, x, -502.7, lip - s * 0.53, 7.29, 2.11, 0.56)
      if (fine)
        for (const q of sides)
          box(ink, x + q * 4.12, -513.5, lip - s * 0.41, 1.41, 18.07, 0.67)
    }
    lift(d, s)
  }
  const entrance = returnWall(d, stationX - 7.2, z)
  mark(entrance, 'COPPER', 0, -473, 0, 122, 17.9)
  if (mid)
    for (const s of sides)
      entrance.box(d.light, 68 * s, -474, 0.36, 4.71, 13.23, 1.34)
}
