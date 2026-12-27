import { tile } from '../../port/kit'
import { inscription } from '../../urban/admiralty/wing/framing'
import { type Point, plate, rect, rail } from '../transfer/folds'
import { signed } from '../transfer/plan'
import { pocket } from '../transfer/recess'
import { beacon, dock, guard, type Station } from './station'

// Closest to the passenger apron, the overhanging control room looks
// onto both tracks and the protected transfer link. Its sign is cut
// into the wide beam rather than projected onto the adjacent glazing.
export function control(d: Station) {
  const { front: f, top, mid, fine, end, ice, leg, edge, dark, seal, steel, glow, stripe, hull } = d
  const flank = end(1)
  const l = 123.741, r = 285.724
  const z = ice ? 79.528 : 82.516
  const y = ice ? 81.951 : 76.573
  const base: Point[] = [
    [l, 0], [r, 0], [r, y - 17], [r - 17, y], [l + 11, y], [l, y - 11],
  ]
  plate(f, base, 16.425, z - 8.743, dark, leg, 1.77, steel, hull)
  for (const x of [152, 202, 252]) dock(d, x, 34.431, z - 8.743, 21.223, 1)
  const nose = z + 2.781
  const front = rect(114.817, 292.461, 25.496, y - 2.318, 9.124)
  plate(f, front, 31.419, z, leg, dark, 1.97, steel, dark)
  const band = 47.876
  pocket(d, f, 124.883, 282.464, band, y - 6.574, z,
    tile.ribbon, 4.078, fine ? 16 : mid ? 9 : 4)
  pocket(d, flank, -z + 5.216, -36.782, 38.557, y - 13.572, 292.461, tile.offices, 4.817,
    mid ? 4 : 2)
  plate(f, rect(129.667, 273.158, 28.736, band - 1.133, 3.678),
    z - 0.128, nose, seal, dark, 0.797, steel)
  inscription(d.g, 'FREIGHT', [201.923, 37.813, nose + 0.029], 126.783, 17.196, d.yellow, true)
  const path: Point[] = [
    [121.339, 55.241], [121.339, y - 11.451], [127.472, y - 5.318],
    [279.611, y - 5.318], [286.361, y - 12.068], [286.361, 51.68],
  ]
  rail(f, path, 3.682, z - 0.091, z + 5.616, steel, dark)
  rail(f, [[129, y - 5.318], [277, y - 5.318]], 0.862, z + 5.472, z + 5.79, glow, seal)
  // Counterweighted hoist on the roof, set back from the cab.
  const x = ice ? 172 : 238
  const H = ice ? 113 : 116
  const q = ice ? 52.33 : 46.51
  const mast: Point[] = [
    [x - 18.192, y - 2.638], [x + 18.192, y - 2.638],
    [x + 18.192, H - 11.462], [x + 6.73, H], [x - 13.672, H], [x - 18.192, H - 4.52],
  ]
  plate(f, mast, q - 33.472, q, ice ? hull : leg, steel, 1.349, edge, dark)
  pocket(d, f, x - 14.863, x + 10.763, y + 1.884, H - 10.671,
    q, tile.vent, 3.861, mid ? 4 : 1)
  const lift = rect(x - 11.028, x + 4.816, -q + 4.451, -q + 30.117, 3.412)
  plate(top, lift, H - 0.177, 119.146, dark, steel, 0.814, leg)
  beacon(d, x - 4.673, q - 17.31, 119.146, 123, true)
  const outer = ice ? 247.5 : 166.5
  const elbow: Point[] = ice
    ? [[x, -38], [x + 32, -38], [x + 55, -61], [outer, -61]]
    : [[x, -29], [x - 22.5, -29], [x - 49.5, -56], [outer, -56]]
  rail(top, elbow, 14.572, y - 4.284, y + 8.493, steel, leg, dark)
  rail(top, elbow, 5.361, y + 8.493, y + 9.756, stripe, seal)
  if (!mid) return
  const width = 3.671
  for (let i = 0; i <= 10; i++) {
    const u = 131.435 + i * 14.594
    const v = y - 7.825
    const k = i === 0 || i === 10
    rail(f, [[u, band + 0.641], [u, v]], k ? width : 0.896,
      z + 0.327, z + 4.824, k ? stripe : steel, seal)
    if (k || !fine) continue
    for (let j = 1; j <= 4; j++) {
      const v0 = band + (v - band) * j / 5
      rail(f, [[u - 0.741, v0], [u + 0.741, v0]], 0.358, z + 4.578, z + 5.044, edge, dark)
    }
  }
  // Glazed egress bridge to the inner lift shaft.
  pocket(d, flank, -67.438, -30.168, 7.122, 23.165, r, tile.ribbon, 4.728, 4)
  guard(d, f, 131.281, 279.328, y - 2.318, z - 3.614)
  for (const s of signed) {
    const x0 = x + s * 17.414
    plate(f, rect(x0 - 1.333, x0 + 1.333, y - 2.817, H - 12.484, 0.892),
      q - 0.31, q + 2.764, steel, seal, 0.587, leg)
    rail(f, [[x0, y + 2.168], [x0, H - 15.483]], 0.964, q + 2.517, q + 3.186, stripe, dark)
  }
  const high = ice ? -61 : -56
  const count = fine ? 9 : 5
  for (let i = 0; i < count; i++) {
    const u = high - 5.873 + 11.746 * i / (count - 1)
    rail(top, [[outer - (ice ? 11.626 : -11.626), u], [outer + (ice ? -0.619 : 0.619), u]],
      0.442, y + 8.271, y + 10.241, leg, seal)
  }
}
