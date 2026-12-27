import { tile } from '../../port/kit'
import { type Point, plate, rail, rect } from '../transfer/folds'
import { signed } from '../transfer/plan'
import { pocket } from '../transfer/recess'
import { type Station, beacon, guard } from './station'
import { container } from './tracks'

// Self-supporting straddle cranes stand on independent longitudinal
// wheelways. The induction trains pass below both crossheads.
function endTruck(d: Station, x: number, z: number, h: number, rear: boolean, high: boolean) {
  const { front: f, top, dark, steel, leg, stripe, seal, mid, fine, edge, glow, ice } = d
  const left = high ? -268 : 14, right = high ? -26 : 253
  const v = -z
  rail(top, [[left, v], [right, v]], 4.283, 0, 0.582, steel, dark)
  rail(top, [[left + 1.174, v], [right - 1.174, v]], 1.372, 0.423, 1.136, edge, seal)
  const sole = rect(x - 22.481, x + 22.481, 0.997, 7.863, 2.476)
  plate(f, sole, z - 3.916, z + 3.916, dark, leg, mid ? 0.761 : 0, steel, seal)
  const stock = ice ? d.hull : high ? d.steel : d.stripe
  const web = h - 8.659
  // Both diagonal knees run at 1:1. A walk passes between the two legs
  // under the cable drum, never through the hoist.
  const path: Point[] = [
    [x - 15.97, 6.021], [x - 15.97, 19.287], [x - 9.648, 25.609],
    [x - 9.648, web], [x - 4.315, web + 5.333],
    [x + 4.315, web + 5.333], [x + 9.648, web], [x + 9.648, 25.609],
    [x + 15.97, 19.287], [x + 15.97, 6.021],
  ]
  rail(f, path, 7.418, z - 3.168, z + 3.168, stock, leg, dark)
  const bar: Point[] = [[x - 14.144, h - 4.636], [x + 14.144, h - 4.636]]
  rail(f, bar, 7.614, z - 3.343, z + 3.343, stripe, dark, seal)
  if (!mid) return
  rail(f, path, 2.324, z + 3.168, z + 3.584, leg, seal)
  const low: Point[] = [[x - 16.524, 11.787], [x + 16.524, 11.787]]
  rail(f, low, 2.186, z - 2.738, z + 2.773, leg, steel, seal)
  for (const side of signed) {
    const a = x + side * 15.97, u = x + side * 9.648
    const t = rear ? 1.348 : 0
    rail(f, [[a, 4.262], [a, 10.619]], 1.587, z + 2.674, z + 4.639, glow, dark)
    rail(f, [[u, 27.537], [u, web - 2.879]], 0.874, z + 3.417, z + 3.936, edge, seal)
    for (let j = 0; j < (fine ? 6 : 2); j++) {
      const y = 28.351 + t + (web - 34.46) * j / (fine ? 5 : 1)
      rail(f, [[u - 2.127, y], [u + 2.127, y]], 0.769,
        z + 2.956, z + 4.126, steel, seal)
    }
    if (!fine) continue
    for (const k of signed) {
      const q = a + k * 3.886
      const t = 4.637
      plate(f, rect(q - 2.684, q + 2.684, 2, 6.072, 0.983),
        z + 2.518, z + t, leg, dark, 0.452, steel)
      rail(f, [[q - 1.398, 3.884], [q + 1.398, 3.884]], 1.613,
        z + t - 0.137, z + t + 0.542, stripe, seal)
    }
  }
  for (const a of [left + 3.366, right - 3.366]) {
    plate(top, rect(a - 1.751, a + 1.751, v - 2.623, v + 2.623, 0.713),
      0.23, 2.773, stripe, dark, 0.317, edge)
    rail(top, [[a, v - 1.619], [a, v + 1.619]], 0.646, 2.638, 2.986, d.stop, seal)
  }
}

export function lift(d: Station, high: boolean) {
  const { top, front: f, end, mid, fine, dark, edge, stripe, steel, glow, leg, seal, ice } = d
  const x = high ? -156 : 91
  const h = high ? (ice ? 69 : 73) : (ice ? 56 : 49)
  const a = high ? 79 : 96, b = high ? 167 : 162
  endTruck(d, x, a, h, true, high)
  endTruck(d, x, b, h, false, high)
  const l = -b - 5.931, r = -a + 5.931
  const sheet = rect(l, r, h - 2.963, h + 8.672, 3.113)
  const s = end(1)
  for (const k of signed) {
    const u = x + k * 8.317
    plate(s, sheet, u - 3.876, u + 3.876, high ? stripe : steel, dark, mid ? 0.742 : 0, edge, leg)
    rail(s, [[l + 2.034, h + 1.842], [r - 2.034, h + 1.842]],
      1.624, u + 3.719, u + 4.362, dark, leg)
    if (!mid) continue
    rail(top, [[u, l + 3.71], [u, r - 3.71]], 1.167, h + 8.537, h + 9.371, steel, seal)
    guard(d, s, l + 4.744, r - 4.831, h + 8.672, u + k * 2.799)
    const n = fine ? 14 : 6
    for (let i = 0; i < n; i++) {
      const v = l + 5.378 + (r - l - 11.017) * i / (n - 1)
      rail(s, [[v, h - 2.144], [v, h + 7.714]], 0.684, u + 3.686, u + 4.553, steel, seal)
    }
  }
  const z = high ? 111 : 146
  const motor = rect(x - 14.873, x + 14.873, h + 7.931, h + 15.377, 2.731)
  plate(f, motor, z - 9.413, z + 9.413, leg, steel, mid ? 0.786 : 0, dark, seal)
  pocket(d, f, x - 9.784, x + 9.784, h + 9.287, h + 14.251, z + 9.413, tile.vent, 1.847, 2)
  beacon(d, x + 8.948, z + 4.116, h + 15.377, h + 19.658, true)
  // The spreader above the near line travels empty. Its companion is
  // lifting a full cassette clear of the opposing coupler envelope.
  const y = high ? 32.748 : 18.934
  const frame = rect(x - 11.047, x + 11.047, y, y + 3.384, 1.028)
  plate(f, frame, z - 4.341, z + 4.341, stripe, dark, mid ? 0.475 : 0, steel, leg)
  for (const k of signed) {
    const u = x + k * 6.837
    for (const j of mid ? signed : [1]) {
      const v = -z + j * (mid ? 2.632 : 0)
      plate(top, rect(u - 0.217, u + 0.217, v - 0.217, v + 0.217),
        y + 3.218, h - 2.374, dark, seal)
    }
  }
  if (high) container(d, x, z, y - 7.133, ice ? 0 : 2)
  const cab = rect(x + 9.562, x + 21.573, h - 12.894, h + 0.581, 2.931)
  const q = b - 13.782
  plate(f, cab, q - 14.381, q, leg, steel, mid ? 0.864 : 0, edge, dark)
  pocket(d, s, -q + 1.687, -q + 12.963, h - 9.451, h - 3.661, x + 21.573, tile.ribbon, 1.447, 2)
  if (!mid) return
  pocket(d, f, x + 11.817, x + 19.649, h - 9.514, h - 3.761, q, tile.glazing, 1.438, 2)
  for (const k of signed) {
    const u = x + k * 9.209
    const claw = rect(u - 1.473, u + 1.473, y - 1.449, y + 2.413, 0.584)
    plate(f, claw, z + 3.238, z + 4.918, dark, leg, 0.326, steel)
    rail(f, [[u - 0.736, y + 1.127], [u + 0.736, y + 1.127]],
      0.483, z + 4.748, z + 5.042, d.stop, seal)
    rail(f, [[x - 7.838, h + 2.341 + k * 3.178], [x + 7.838, h + 2.341 + k * 3.178]],
      1.081, b - 1.078, b + 3.767, edge, dark, seal)
  }
  rail(f, [[x - 8.933, y + 2.636], [x + 8.933, y + 2.636]], 0.376,
    z + 4.133, z + 4.576, glow, dark)
  if (!fine) return
  for (let i = 0; i < 8; i++) {
    const u = x - 9.323 + 2.661 * i
    rail(top, [[u, -z - 7.813], [u, -z + 7.811]], 0.916, h + 15.282, h + 16.028, dark, seal)
  }
}
