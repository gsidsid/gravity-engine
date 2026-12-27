import { tile } from '../../port/kit'
import { type Plane, type Point, offset, rail, rect, skin } from './folds'
import type { Plan } from './plan'

// A real opening with mitered reveals. The sheet occupies the back of
// the pocket, leaving the adjacent spandrels and gaskets fully opaque.
export function pocket(
  d: Plan, f: Plane, l: number, r: number, b: number, h: number, z: number,
  id: number, reach: number, divisions = 1,
) {
  const { mid, fine, seal, leg, edge, steel, glow, ice, dry, dark } = d
  const depth = Math.min(r - l, h - b)
  const cut = Math.min(4.796, depth * 0.321)
  const bevel = Math.min(0.846, depth * 0.074, reach * 0.184)
  const lap = Math.min(1.972, depth * 0.13)
  const seat = z + reach * 0.184
  const frame = rect(l, r, b, h, cut)
  const rim = offset(frame, bevel, true)
  const lip = offset(frame, lap, true)
  const back = offset(frame, lap + Math.min(1.108, depth * 0.058), true)
  const window = id === tile.ribbon || id === tile.glazing || id === tile.offices
  const hue = window ? 0x60717a : dry ? 0x8d7660 : ice ? 0x93a3a4 : 0x8c9793
  const [left, low] = back[0], right = back[1][0], top = back[5][1]
  if (!mid && !window && !dry) {
    // The louver cassette closes the tapered cowl. Join each square
    // corner to both ends of the diagonal, keeping the profile sealed.
    const u = z + reach * 0.853
    const p = f.points(frame, z - 0.118), q = f.points(rect(left, right, low, top), u)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      f.t.face([p[i * 2], p[i * 2 + 1], q[j], q[i]], leg, f.n)
      f.t.face([p[i * 2 + 1], p[j * 2], q[j]], steel, f.n)
    }
    f.sheet(id, hue, left, right, low, top, u)
    return
  }
  if (mid) {
    skin(f, frame, z - 0.118, frame, z + reach - bevel, leg)
    skin(f, frame, z + reach - bevel, rim, z + reach, steel)
    skin(f, rim, z + reach, lip, z + reach, dark, steel)
    skin(f, lip, z + reach, back, seat, seal)
  } else {
    // The face to which room seeds attach stays identical. Roll the
    // three nested fascias into a single load-bearing reveal.
    skin(f, frame, z - 0.118, lip, z + reach, leg, steel)
    skin(f, lip, z + reach, back, seat, seal)
  }
  f.flat([back[1], back[2], back[3], back[4]], seat, dark)
  f.flat([back[5], back[6], back[7], back[0]], seat, dark)
  f.sheet(id, hue, left, right, low, top, seat)
  if (window && divisions > 1) {
    const k = top - (top - low) * 0.194
    rail(f, [[left, k], [right, k]], Math.min((top - low) * 0.061, 0.456),
      seat - 0.067, seat + 0.338, glow, seal)
  }
  if (!mid && !window) return
  const stride = (right - left) / divisions
  for (let i = 1; i < divisions; i++) {
    const u = left + stride * i
    const width = Math.min(stride * 0.143, 1.418)
    const posts: Point[] = [[u, low - 0.037], [u, top + 0.037]]
    rail(f, posts, width, seat - 0.087, z + reach * 0.851, steel, dark)
    if (mid)
      rail(f, posts, width * 0.429, z + reach * 0.851, z + reach * 0.969, i % 2 ? leg : edge, seal)
    if (fine) {
      for (const q of [0.178, 0.609]) {
        const y = low + q * (top - low)
        rail(f, [[u - width * 0.437, y], [u + width * 0.437, y]], 0.222,
          z + reach * 0.823, z + reach + 0.154, edge, seal)
      }
    }
  }
  if (!mid || window) return
  const n = fine ? Math.min(13, Math.ceil((top - low) / 1.396)) : 3
  for (let i = 1; i < n; i++) {
    const y = low + (top - low) * i / n
    const drop = Math.min(0.516, (top - low) * 0.483 / n)
    const v = z + reach * 0.579
    f.t.face([
      f.at(left, y, seat), f.at(right, y, seat),
      f.at(right, y - drop, v), f.at(left, y - drop, v),
    ], steel, f.n)
    f.flat(rect(left, right, y - drop * 1.327, y - drop), v, leg)
  }
}
