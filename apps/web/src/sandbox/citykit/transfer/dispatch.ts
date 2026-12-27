import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { plate, rail, rect, type Point } from './folds'
import { signed, type Plan, type Portal } from './plan'
import { pocket } from './recess'

// Airside elevation, opposite the passenger shutters. A carry beam
// steps down along both haunches to the outside dispatch bays.
function dispatch(d: Plan, p: Portal) {
  const { back, mid, fine, dry, ice, steel, leg, dark, seal, edge, band, glow } = d
  const x = -p.x, z = -p.back
  const span = p.span - 3.476
  const l = x - span, r = x + span
  const k = p.knee - 5.196, h = p.top - 8.377
  const run = h - k
  const path: Point[] = [
    [l, 40.817], [l, k], [l + run, h], [r - run, h], [r, k], [r, 40.817],
  ]
  rail(back, path, 6.476, z - 0.119, z + 3.143, dark, leg)
  if (mid) rail(back, path, 2.384, z + 3.143, z + 4.631, steel, seal)
  const a = l + run + 3.721, b = r - run - 3.721
  const upper = h - 5.672
  if (upper - k > 7)
    pocket(d, back, a, b, k + 0.983, upper, z, dry ? tile.rib : tile.offices, 3.723,
      Math.max(2, Math.round((b - a) / (mid ? 12.341 : 31.621))))
  // The two sealed ice locks handle paired pressure sleds. The quarry
  // hall instead serves three freight hoists and a covered return.
  const count = dry ? 4 : ice ? 2 : 3
  const left = l + 4.571, right = r - 4.571
  const step = (right - left) / count
  const y = k - 3.257
  for (let i = 0; i < count; i++) {
    const u = left + step * (i + 0.5), w = step * 0.457
    const end = i === count - 1
    const tileId = end && !ice ? tile.vent : tile.shutter
    if (!mid) {
      back.applique(tileId, dry ? 0x75695c : 0x79888c, u - w, u + w, 40.162, y, z + 3.217, 3.286)
      continue
    }
    pocket(d, back, u - w, u + w, 40.162, y, z, tileId, 4.382, 3)
    rail(back, [[u - w * 0.778, y + 1.643], [u + w * 0.778, y + 1.643]],
      1.987, z - 0.084, z + 6.079, leg, dark)
    rail(back, [[u - w * 0.677, y + 1.109], [u + w * 0.677, y + 1.109]],
      0.437, z + 5.847, z + 6.372, end ? band : glow, seal)
    if (fine) {
      for (const s of signed) {
        const U = u + s * (w - 2.494)
        plate(back, rect(U - 0.896, U + 0.896, 40.682, y - 1.084, 0.529),
          z + 0.256, z + 5.411, steel, seal, 0.223)
        rail(back, [[U, 41.87], [U, 46.163]], 0.852, z + 5.369, z + 5.786, band, dark)
      }
    }
  }
  if (!mid) return
  for (const s of signed) {
    const u = x + s * (span - 4.66)
    const route: Point[] = [[u, k + 9.299], [u - s * 12.267, k + 21.566]]
    rail(back, route, 2.395, z - 0.092, z + 4.193, edge, leg)
    rail(back, route, 0.785, z + 4.193, z + 4.739, band, seal)
  }
}

// Keep the passenger routes flush with the original slab. Protected
// service islands align with the shutter piers, leaving each door clear.
function apron(d: Plan, p: Portal) {
  const { top, dry, ice, mid, fine, dark, steel, edge, band, glow, seal, leg } = d
  const n = dry ? 5 : ice ? 3 : 4
  const l = p.inner[0][0], r = p.inner[5][0]
  const step = (r - l) / n
  const a = -p.face - 9.472, b = -p.wall + 0.178
  const floor = 39.706
  const grit = metal.footway(dry ? 0x6a655b : ice ? 0x687881 : 0x687271)
  // Each sill mates to the lock. Diagonal grout joints give separate
  // boarding walks a continuous, readable approach on the first load.
  for (let i = 0; i < n; i++) {
    const u = l + (i + 0.5) * step, w = step * 0.5 - 0.278
    const left = i === 0 ? u - w + 3.14 : u - w
    const right = i === n - 1 ? u + w - 3.14 : u + w
    const panel: Point[] = [
      [left + 3.667, a], [right - 3.667, a], [right, a + 3.667],
      [right, b], [left, b], [left, a + 3.667],
    ]
    plate(top, panel, 39.552, floor, grit, dark)
    const v = a + (b - a) * 0.593
    if (!mid) {
      rail(top, [[u, a + 2.235], [u, b - 1.447]], 0.847, floor - 0.067, floor + 0.062, edge, dark)
      continue
    }
    for (const s of signed) {
      const x = u + s * w * 0.541
      const trace: Point[] = [[x, a + 2.226], [x, v], [x - s * 4.113, v + 4.113], [x - s * 4.113, b - 2.113]]
      rail(top, trace, 0.722, floor - 0.067, floor + 0.062, s > 0 ? steel : edge, dark)
    }
    const start = u - w * 0.812, stop = u + w * 0.812
    rail(top, [[start, a + 5.227], [stop, a + 5.227]], 1.392, floor - 0.064, floor + 0.077, dark, seal)
    const m = fine ? 12 : 5
    for (let j = 0; j < m; j++) {
      const X = start + (stop - start) * (j + 0.272) / m
      const Y = start + (stop - start) * (j + 0.728) / m
      rail(top, [[X, a + 5.227], [Y, a + 5.227]], 0.731,
        floor + 0.041, floor + 0.117, j === 0 || j === m - 1 ? glow : edge, leg)
    }
    if (fine) {
      for (let j = 1; j < 7; j++) {
        const q = a + 7.396 + (b - a - 8.268) * j / 7
        rail(top, [[start, q], [stop, q]], 0.094, floor - 0.039, floor + 0.027, dark, seal)
      }
    }
  }
  for (let i = 1; i < n; i++) {
    const x = l + i * step, v = a + 11.287 + (i % 2) * 4.767
    plate(top, rect(x - 2.689, x + 2.689, v, b - 1.516, 2.113),
      39.518, 40.387, steel, dark, mid ? 0.284 : 0, edge)
    if (!mid) continue
    rail(top, [[x, v + 1.322], [x, b - 2.671]], 1.462, 40.273, 40.616, leg, seal)
    plate(top, rect(x - 1.187, x + 1.187, v + 2.134, v + 5.087, 0.665),
      40.193, 44.476, dark, leg, 0.481, steel)
    rail(d.front, [[x, 40.877], [x, 43.626]], 0.56,
      -v - 2.236, -v - 1.95, i % 2 ? glow : band, seal)
  }
}

export function operations(d: Plan, p: Portal) {
  dispatch(d, p)
  apron(d, p)
}
