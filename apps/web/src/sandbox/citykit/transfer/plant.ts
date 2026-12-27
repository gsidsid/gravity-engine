import { tile } from '../../port/kit'
import { type Point, plate, rail, rect, skin } from './folds'
import type { Abutment } from './piers'
import { type Plan, signed } from './plan'
import { pocket } from './recess'

// The return trunk enters the underside of the dry dock shoulder and
// discharges into the two hot stacks. The lower run is visible from the
// apron, so it has both a steel underside and a separated inspection duct.
function gasReturn(d: Plan, q: Abutment) {
  const { top, dark, steel, seal, band, edge, mid, fine } = d
  const a = q.x - 27.018,
    b = q.x + 25.874
  const route: Point[] = [[78, 36.72], [a, 36.72], [a + 32.64, 69.36], [b, 69.36]]
  rail(top, route, 13.926, 92.735, 101.337, steel, dark, seal)
  rail(top, route, 9.284, 101.337, 102.314, dark, seal)
  const lower: Point[] = [
    [87, 14.08], [a - 17.74, 14.08], [a + 6, 37.82],
  ]
  rail(top, lower, 6.113, 84.768, 89.083, dark, steel, seal)
  rail(top, lower, 1.863, 89.083, 89.746, band, seal)
  for (const x of [115, 131]) {
    // Two saddles tie the lower line back to the primary load path.
    rail(top, [[x, 12.59], [x, 38.58]], 2.65, 88.719, 94.246, steel, dark, seal)
    rail(top, [[x, 13.04], [x, 28.63]], 1.63, 94.081, 94.87, edge, dark)
  }
  if (!mid) return
  for (const v of [33.434, 39.936])
    rail(top, [[78, v], [a, v]], 1.644, 102.314, 103.568, steel, seal)
  const n = fine ? 10 : 4
  for (let i = 0; i < n; i++) {
    const u = 92 + (a - 109) * (i + 0.5) / n
    plate(top, rect(u - 0.98, u + 0.98, 29.314, 44.088, 0.554),
      100.629, 104.193, i % 5 === 2 ? band : steel, seal, 0.371)
    if (fine)
      for (const z of [32.023, 41.424])
        plate(top, rect(u - 0.661, u + 0.661, z - 0.921, z + 0.921, 0.252),
          104.087, 104.831, dark, seal, 0.228, edge)
  }
}

// Counterflow banks laid broadside to the wind. A thermal blade slopes
// 1:1 up to its hood. Negative space separates the backs of adjacent
// cells, and the full rack is mounted on a common collector.
function scrubbers(d: Plan, q: Abutment) {
  const { top, front, leg, dark, seal, steel, edge, band, mid, fine } = d
  const y = q.head
  const left = q.l + 3.418, right = q.r - 3.827
  const width = right - left, centre = (left + right) / 2
  const frontZ = 7.962, rearZ = -101.83
  plate(top, rect(left, right, -frontZ - 3, -rearZ + 3, 5.484), y - 0.146, y + 5.474, dark, steel, 1.76)
  const span = width * 0.5 - 2.517
  for (let i = 0; i < 3; i++) {
    const z = frontZ - i * 35.63,
      h = y + 17.277 + (2 - i) * 4.096
    const L = centre - span, R = centre + span
    const shoulder = i === 2 ? 6.312 : 9.462
    const profile: Point[] = [
      [L, y + 5.347], [R, y + 5.347], [R, h - 3.238],
      [R - 3.238, h], [L + shoulder, h], [L, h - shoulder],
    ]
    plate(front, profile, z - 30.614, z, steel, leg, 0.737, edge, dark)
    const l = L + shoulder + 1.182,
      r = R - 5.669
    pocket(d, front, l, r, y + 6.825, h - 1.361, z, tile.vent, 2.173, mid ? 5 : 2)
    pocket(d, top, l, r, -z + 3.221, -z + 28.226, h, tile.grating, 2.728, 2)
    const u = l - 0.477
    rail(top, [[u, -z + 2.613], [u, -z + 28.611]], 1.616, h - 0.181, h + 1.829, band, seal)
    if (!fine) continue
    for (const x of [l + 1.861, r - 1.861])
      for (let j = 0; j < 5; j++) {
        const v = -z + 4.719 + j * 5.493
        plate(top, rect(x - 0.842, x + 0.842, v - 0.438, v + 0.438, 0.15),
          h - 0.08, h + 3.081, i === 1 && j === 0 ? band : steel, seal, 0.16)
      }
  }
}

function frostBattery(d: Plan, q: Abutment) {
  const { top, front, steel, seal, dark, edge, leg, band, mid, fine } = d
  const x = q.x, left = q.l + 4.321, right = q.r - 4.321
  const y = q.head, frontZ = q.nose - 31.449, rearZ = q.rear + 8.576
  const width = right - left
  const n = q.s < 0 ? 3 : 2
  const step = width / n
  // Raised snow breaks leave open channels between the return and intake.
  for (let i = 0; i < n; i++) {
    const l = left + i * step + 1.283, r = left + (i + 1) * step - 1.283
    const depth = 9.389 + i * 2.734
    const h = y + depth
    const z = frontZ - 8.079 - (i % 2) * 14.384
    const cut = Math.min((r - l) * 0.194, 6.991)
    const shape: Point[] = [
      [l, y - 0.287], [r, y - 0.287], [r, h - cut],
      [r - cut, h], [l + cut, h], [l, h - cut],
    ]
    plate(front, shape, rearZ, z, leg, steel, 0.934, edge, dark)
    const inset = cut + 1.124
    const a = -z + 3.973, b = -rearZ - 2.191
    const L = l + inset, R = r - inset
    pocket(d, top, L, R, a, b, h, tile.rib, 2.861, 2)
    const count = fine ? 14 : mid ? 9 : 1
    for (let j = 0; j < count; j++) {
      const v = a + (b - a) * (j + 0.5) / count
      rail(top, [[L - 0.822, v], [R + 0.822, v]], j % 4 === 2 ? 2.791 : 1.472, h + (mid ? 2.617 : 2.162),
        h + 3.631, j % 4 === 2 ? band : edge, dark, seal)
    }
    if (mid) rail(front, [[l + 2.166, y + 2.987], [r - 2.166, y + 2.987]], 1.957, z - 0.29, z + 0.843, dark, seal)
  }
  const y0 = y + 19.742
  const z = q.s < 0 ? 82.716 : 49.099
  // A bridge over the heat stores carries return air to the portal wall.
  const joint = q.s * (q.s < 0 ? 121.239 : 116.722)
  const end = x + q.s * (width * 0.342)
  rail(top, [[joint, z], [end, z]], 10.187, y0, y0 + 5.675, steel, dark, seal)
  for (const s of signed)
    rail(top, [[joint, z + s * 3.418], [end, z + s * 3.418]],
      1.478, y0 + 5.675, y0 + 6.294, band, dark)
  for (let i = 1; i < n; i++) {
    const q = left + i * step
    plate(top, rect(q - 1.057, q + 1.057, z - 6.878, z + 6.878, 0.438),
      y - 0.145, y0 + 0.167, edge, steel)
  }
}

function catchment(d: Plan, q: Abutment) {
  const { top, front, leg, dark, seal, edge, steel, mid, fine } = d
  const y = q.head
  const left = q.l + 3.118, right = q.r - 3.516
  const x = (left + right) / 2
  const v = -q.rear - 15.519
  const sill = -q.nose + 31.284
  // Rain collectors alternate dry inspection walks with dark roof glass.
  const n = 3
  for (let i = 0; i < n; i++) {
    const a = sill + (v - sill) * i / n,
      b = sill + (v - sill) * (i + 0.861) / n
    const h = y + (i + 1) * 6.566
    const k = Math.min((b - a) * 0.321, 4.276)
    const panel = rect(left, right, a, b, k)
    skin(top, panel, y - 0.144, panel, h, leg, steel)
    top.flat(panel, h, dark)
    pocket(d, top, left + 2.267, right - 2.267, a + 2.163, b - 2.198, h, tile.glazing, 2.948,
      fine ? 7 : mid ? 5 : 2)
    if (mid) {
      const hand = i % 2 ? -1 : 1
      const u = x + hand * 0.356 * (right - left)
      const path: Point[] = [[u, y - 0.044], [u, h - 2.727], [u + hand * 2.032, h - 0.695]]
      rail(front, path, 1.588, -a - 0.163, -a + 1.622, edge, seal)
    }
  }
}

export function plant(d: Plan, q: Abutment) {
  const { top, mid, fine, ice, dry, steel, dark, seal, edge, band } = d
  if (dry) {
    if (q.s > 0) gasReturn(d, q)
    else scrubbers(d, q)
  } else if (ice) frostBattery(d, q)
  else if (q.s < 0) catchment(d, q)
  // Service access follows the exposed front edge of each shoulder.
  const l = q.l + 0.849, r = q.r - 0.849
  const y = q.head
  const a = -q.nose + 3.717
  const v = a + 15.717
  const width = r - l
  const turn = Math.min(14.37, width * 0.367)
  const path: Point[] = [
    [l + 0.547, a], [r - turn, a], [r - turn + 5.292, a + 5.292], [r - 0.544, a + 5.292],
  ]
  rail(top, path, 3.014, y - 0.311, y + 1.811, dark, steel)
  if (mid) rail(top, path, 1.161, y + 1.811, y + 2.473, band, seal)
  const fill = width * (q.s < 0 ? 0.476 : 0.664)
  const L = q.s < 0 ? l + 1.743 : r - fill, R = q.s < 0 ? l + fill : r - 1.273
  const unit = rect(L, R, v - 4.197, v + 5.186, 2.649)
  plate(top, unit, y - 0.122, y + 4.413, steel, ice ? edge : d.leg, mid ? 1.197 : 0, edge)
  const count = mid ? Math.max(2, Math.floor((R - L) / 10.633)) : 1
  for (let i = 0; i < count; i++) {
    const x = L + (R - L) * (i + 0.5) / count
    if (mid) {
      pocket(d, top, x - 3.017, x + 3.017, v - 2.816, v + 3.121, y + 4.413, tile.vent, 1.211)
    } else {
      top.applique(tile.vent, 0x65777a, L + 2.612, R - 2.612, v - 2.082, v + 2.499, y + 4.496)
    }
    if (fine)
      rail(top, [[x - 3.83, v - 2.46], [x - 3.83, v + 3.12]], 0.479, y + 4.01, y + 4.996, dark, seal)
  }
}
