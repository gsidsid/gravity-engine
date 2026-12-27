import { tile } from '../../port/kit'
import { type Point, plate, rail, rect } from '../transfer/folds'
import { signed } from '../transfer/plan'
import { pocket } from '../transfer/recess'
import { type Station, guard } from './station'

// The exposed return is deliberately asymmetrical. On the roasting
// line it feeds two opposed dust traps. The ice terminal recovers heat
// through a narrower manifold and spaced, insulated collection heads.
export function returnPlant(d: Station) {
  const { ice, top, front, mid, fine, dark, edge, steel, leg, seal, stripe, glow } = d
  const Y = ice ? 112.248 : 108.653
  const l = ice ? -221 : -239
  const lane = ice ? 55.643 : 54.997
  const returnLine: Point[] = [
    [l, lane], [-33.468, lane], [-23.146, lane + 10.322], [ice ? 183 : 224, lane + 10.322],
  ]
  rail(top, returnLine, ice ? 4.962 : 7.168, Y - 0.196, Y + 2.913, dark, leg)
  if (mid)
    rail(top, returnLine, 1.686, Y + 2.913, Y + 3.747, steel, seal)
  // Mitered intake hoods on the western roof. Their discharge ends
  // under the raised transfer bridge and their forward faces can be
  // serviced from the walk on the receiving side.
  const h = ice ? 82.4 : 75.373
  const left = ice ? -258 : -270
  const span = ice ? 115 : 106
  const n = ice ? 3 : 2
  const pitch = span / n
  const nose = ice ? 18.782 : 23.421
  const back = ice ? -14 : -7
  for (let i = 0; i < n; i++) {
    const a = left + i * pitch, b = a + pitch - (ice ? 6.241 : 4.717)
    const y = h + (ice ? 12.484 : 13.524) + i * (ice ? 1.647 : 6.023)
    const k = ice ? 3.76 : 8.349
    const panel: Point[] = [
      [a, h - 0.439], [b, h - 0.439], [b, y - 3.218],
      [b - 3.218, y], [a + k, y], [a, y - k],
    ]
    plate(front, panel, back, nose, steel, leg, mid ? 1.137 : 0, edge, dark)
    const L = a + k + 0.781, R = b - 4.428
    pocket(d, front, L, R, h + 1.924, y - 1.57, nose, tile.vent, 2.363, mid ? 3 : 1)
    if (!mid) {
      top.applique(tile.rib, 0x607072, L, R, -nose + 3.241, -back - 2.886, y + 0.429, 0.546)
      continue
    }
    pocket(d, top, L, R, -nose + 2.347, -back - 1.843, y, tile.grating, 1.827, fine ? 4 : 2)
    for (const u of [L - 0.419, R + 0.481])
      rail(top, [[u, -nose + 1.216], [u, -back - 1.211]], 1.068,
        y - 0.581, y + 2.16, stripe, seal)
  }
  // The lift housing leans into its service landing via a load-bearing
  // pair of knees. Step the cladding down onto the air-return plenum.
  const x = ice ? 172 : 238, z = ice ? 52.33 : 46.51
  const floor = ice ? 81.951 : 76.573
  const roof = ice ? 113 : 116
  for (const s of signed) {
    const u = x + s * 12.261
    const strut: Point[] = [
      [u + s * 12.773, floor - 0.134], [u + s * 12.773, floor + 4.211],
      [u, floor + 16.984], [u, roof - 8.483],
    ]
    rail(front, strut, 4.53, z - 14.246, z + 4.374, ice ? steel : dark, leg, dark)
    rail(front, strut, 1.624, z + 4.374, z + 5.176, stripe, seal)
  }
  const hood = rect(x - 16.137, x + 13.816, roof - 8.748, roof - 3.259, 1.724)
  plate(front, hood, z - 10.118, z + 6.239, dark, steel, mid ? 0.667 : 0, leg, seal)
  rail(front, [[x - 11.847, roof - 6.071], [x + 8.681, roof - 6.071]],
    0.785, z + 6.091, z + 6.543, glow, seal)
  if (!mid) return
  const frontEdge = ice ? -18 : -9
  const roofLevel = ice ? 90.242 : 92.625
  const extent = ice ? [-79, 27] : [-95, 51]
  const [L, R] = extent
  const fore = ice ? 22.331 : 10.638
  for (let i = 0; i < 4; i++) {
    const u = L + (R - L) * (i + 0.5) / 4
    const w = (R - L) * 0.108
    const y = roofLevel + 4.919 + (i % 2) * 2.364
    const cap = rect(u - w, u + w, -fore, -frontEdge - 5.018, 3.684)
    plate(top, cap, roofLevel - 0.117, y, leg, dark, 1.311, steel)
    pocket(d, top, u - w + 2.74, u + w - 2.74, -fore + 2.151, -frontEdge - 7.154,
      y, ice ? tile.rib : tile.vent, 1.847, 2)
    if (fine) {
      for (let k = 0; k < 4; k++) {
        const v = -fore + 3.585 + (fore - frontEdge - 12.268) * k / 3
        rail(top, [[u - w + 1.349, v], [u + w - 1.349, v]], 0.407,
          y + 1.292, y + 2.274, steel, seal, dark)
      }
    }
  }
  guard(d, front, l, ice ? 185 : 222, Y, ice ? -66.147 : -69.84)
}
