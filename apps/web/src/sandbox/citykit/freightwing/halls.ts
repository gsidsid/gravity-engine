import { tile } from '../../port/kit'
import { plinth } from '../../urban/admiralty/wing/framing'
import { type Point, plate, rail, rect } from '../transfer/folds'
import { pocket } from '../transfer/recess'
import { dock, guard, type Station } from './station'

function foundation(d: Station) {
  const { yard, front, back, dark, steel, edge, mid, fine, leg, seal, glow } = d
  plinth(yard, yard.p.frame, 0, -50, 296, 111, 34, 14)
  // Preserve the covered 44 m transfer throat at x=296, z=±22.
  pocket(d, back, -271, 271, 6, 29.234, 161, tile.ribbon, 3.873, mid ? 17 : 4)
  pocket(d, d.end(-1), -138, 39, 7, 29.29, 296, tile.vent, 3.898, mid ? 7 : 2)
  pocket(d, d.end(1), 27.594, 136, 8, 29.83, 296, tile.ribbon, 3.719, mid ? 5 : 2)
  const pitch = 53.763
  for (let i = 0; i < 7; i++) {
    const x = -248.931 + i * pitch
    dock(d, x, 41.68, 61, i === 5 ? 21.916 : 17.861, i)
    if (mid)
      pocket(d, front, x - 22.29, x + 22.29, 24.163, 31.094, 61,
        i === 5 ? tile.vent : tile.ribbon, 3.681, fine ? 4 : 2)
  }
  const y = 33.827
  rail(front, [[-279, y], [104, y]], 2.196, 60.624, 67.147, leg, dark, seal)
  rail(front, [[-275, y - 0.527], [101, y - 0.527]], 0.536, 67.033, 67.342, glow, seal)
  guard(d, front, -274, 100, y + 1.098, 65.779)
  if (!mid) return
  const n = fine ? 23 : 13
  for (let j = 0; j < n; j++) {
    const u = -274 + 372 * j / (n - 1)
    rail(front, [[u, y - 0.84], [u, y + 0.91]], 1.873,
      66.977, 67.611, j % 5 ? steel : edge, dark)
  }
}

// Each load bay has a lowered conveyor floor, independent sloped knees
// and a service trench across its full roof. The continuous headhouse
// passes through the gaps between the three cells.
function hall(d: Station, l: number, r: number, nose: number, rear: number, h: number, role: number) {
  const { front: f, top, back, ice, hull, dark, leg, steel, edge, mid, fine, stripe, seal, glow } = d
  const width = r - l
  const a = ice ? 19.728 : role === 0 ? 8.912 : 17.372
  const b = ice ? 15.792 : role === 1 ? 27.134 : 9.777
  const shape: Point[] = [
    [l, 33.724], [r, 33.724], [r, h - b],
    [r - b, h], [l + a, h], [l, h - a],
  ]
  plate(f, shape, rear, nose, leg, hull, 1.474, steel, dark)
  const y = h - Math.max(a, b) - 2.241
  const left = l + 5.333, right = r - 5.333
  pocket(d, f, left, right, 37.158, y, nose,
    role === 0 && !ice ? tile.vent : tile.offices, 6.124, mid ? 8 : 3)
  pocket(d, back, -right, -left, 37.314, y, -rear,
    ice ? tile.vent : tile.ribbon, 3.972, mid ? 7 : 2)
  const cap: Point[] = [
    [l + 3.44, h - a - 5.296], [l + a + 3.44, h - 5.296],
    [r - b - 3.44, h - 5.296], [r - 3.44, h - b - 5.296],
  ]
  rail(f, cap, 5.251, nose - 0.087, nose + 6.287, ice ? steel : dark, seal)
  if (mid) rail(f, cap, 1.627, nose + 6.287, nose + 7.921, stripe, steel)
  const L = l + a + 3.892, R = r - b - 3.851
  const upper = h - 13.647
  if (upper > y + 6.636)
    pocket(d, f, L, R, y + 1.115, upper, nose, tile.rib, 4.76, mid ? 5 : 1)
  const v = -rear
  const start = ice ? 88.593 : 85.774
  const trench = rect(L, R, start, v - 5.915, 6.742)
  plate(top, trench, h - 0.129, h + 3.462, dark, leg, mid ? 1.134 : 0, steel)
  const n = ice ? 3 : 2
  for (let i = 0; i < n; i++) {
    const u = L + (R - L) * (i + 0.5) / n
    const w = (R - L) / (2 * n) - 3.517
    pocket(d, top, u - w, u + w, start + 5.184, v - 10.541,
      h + 3.462, ice ? tile.grating : tile.vent, 3.916, mid ? 3 : 1)
    if (!mid) continue
    for (let j = 0; j < (fine ? 7 : 3); j++) {
      const t = start + 9.698 + (v - start - 25.065) * j / (fine ? 6 : 2)
      rail(top, [[u - w + 0.479, t], [u + w - 0.479, t]], 1.351, h + 6.923,
        h + 8.037, j === 2 ? stripe : steel, leg, seal)
    }
  }
  if (role !== 1) {
    const side = role === 0 ? -1 : 1
    const u = side < 0 ? rear : -nose, v = side < 0 ? nose : -rear
    pocket(d, d.end(side), u + 7.179, v - 7.226, 37.279, y, side < 0 ? -l : r,
      role === 0 ? tile.rib : tile.ribbon, 3.894, mid ? 8 : 3)
  }
  if (!mid) return
  const roofJoint = -nose + 6.071
  const walk = rect(L, R, roofJoint, roofJoint + 9.367, 1.845)
  plate(top, walk, h - 0.153, h + 1.637, steel, dark, 0.587, edge)
  guard(d, f, L + 1.933, R - 1.956, h + 1.637, -roofJoint - 1.375)
  top.applique(tile.deck, 0x626565, L + 2.655, R - 2.655, roofJoint + 1.841,
    roofJoint + 7.858, h + 1.723)
  const opening = width / (role === 1 ? 5 : 4)
  for (let j = 1; j < (role === 1 ? 5 : 4); j++) {
    const u = l + j * opening
    const point = h - 3.357
    const shoe = rect(u - 2.858, u + 2.858, 34.887, point, 1.793)
    plate(f, shoe, nose - 0.186, nose + 8.582, hull, leg, 0.741, steel)
    rail(f, [[u, 36.512], [u, point - 2.631]], 2.012, nose + 8.386, nose + 9.283, dark, seal)
    rail(f, [[u, 38.473], [u, 42.683]], 0.79, nose + 9.146, nose + 9.666, glow, seal)
    if (fine) {
      for (let i = 0; i < 5; i++) {
        const v = 44.541 + (point - 49.541) * i * 0.25
        rail(f, [[u - 1.865, v], [u + 1.865, v]], 0.474, nose + 8.381, nose + 9.538, steel, dark)
      }
    }
  }
}

// A long transfer bridge lands on a pair of bearings, carried by the
// centre bay in torsion. The high press is behind the freight shutters,
// leaving the shed fronts available for receiving and shunting.
function overpass(d: Station) {
  const { front: f, back, top, dark, steel, edge, seal, mid, fine, ice, leg, stripe } = d
  const y = ice ? 89.173 : 91.671
  const Y = ice ? 112.248 : 108.653
  const left = ice ? -232 : -249, right = ice ? 199 : 236
  const nose = ice ? -18 : -9
  const rear = ice ? -69 : -72
  const path: Point[] = [
    [left, y + 8], [left + 8, y], [right - 7, y], [right, y + 7],
    [right, Y - 6], [right - 6, Y], [left + 3, Y], [left, Y - 3],
  ]
  plate(f, path, rear, nose, dark, leg, 1.279, steel, dark)
  pocket(d, f, left + 12, right - 13, y + 2.941, Y - 2.788, nose,
    ice ? tile.ribbon : tile.rib, 4.284, mid ? 18 : 4)
  pocket(d, back, -right + 13, -left - 12, y + 3.186, Y - 3.128, -rear,
    tile.vent, 3.616, mid ? 13 : 2)
  const link: Point[] = [
    [left + 11, -nose + 8.415], [-33, -nose + 8.415], [-8, -nose + 33.415],
    [right - 15, -nose + 33.415],
  ]
  rail(top, link, 9.571, Y - 0.191, Y + 3.674, steel, dark)
  rail(top, link, 2.353, Y + 3.674, Y + 4.428, stripe, seal)
  for (const x of [left + 38, right - 42]) {
    const foot = rect(x - 19.51, x + 19.51, -nose - 2.938, -rear - 1.746, 7.431)
    plate(top, foot, 67.74, y + 1.237, dark, steel, 1.102, edge)
  }
  if (!mid) return
  guard(d, f, left + 7, right - 8, Y, nose - 2.471)
  const n = fine ? 25 : 13
  for (let i = 0; i < n; i++) {
    const x = left + 14.631 + (right - left - 27.562) * i / (n - 1)
    const k = i % 5 === 0
    plate(f, rect(x - 1.863, x + 1.863, y - 0.316, Y + 1.146, 1.12),
      nose - 1.688, nose + 5.238, k ? stripe : leg, seal, 0.472, steel, dark)
    if (fine) rail(f, [[x, y + 2.488], [x, Y - 2.151]], 1.411, nose + 5.113,
      nose + 5.813, k ? edge : dark, seal)
  }
}

export function halls(d: Station) {
  foundation(d)
  if (d.ice) {
    hall(d, -283, -121, 37.115, -148, 82.4, 0)
    hall(d, -106, 52, 43.114, -142, 90.242, 1)
    hall(d, 72, 282, 22.763, -151, 77.252, 2)
  } else {
    hall(d, -286, -147, 43.748, -143, 75.373, 0)
    hall(d, -125, 87, 32.522, -151, 92.625, 1)
    hall(d, 102, 281, 24.154, -138, 70.553, 2)
  }
  overpass(d)
}
