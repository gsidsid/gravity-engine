import { tile } from '../../port/kit'
import { type Vault, basis, alloy, signs } from '../vaults/station'
import { stack } from '../plinths/frame'
import { room, landing } from './rooms'
import { walk } from './walk'

// Canonical outside envelope x ±48, z -21..0. Suspended from the
// underside at y=0. The transverse flanges occupy y=0..-4.445, so only
// suspension members and shear straps enter that part of the ceiling.
export function hanging(b: Vault) {
  const { t, p, g, style, mid, fine } = b
  const f = basis(b, 0)
  const left = [-14.84, -13.25, -14.31, -15.35][style]
  const right = [-11.73, -14.86, -12.41, -12.67][style]
  const split = [-7.6, 8.51, -14.7, 13.21][style]
  const near = -8.31,
    far = -6.89
  const rise = right - left
  const use = [1, 0, 2, 4][style]
  if (!mid) {
    stack(
      b,
      f,
      [
        [left - 2.76, -43.64, split + 0.37, -18.6, -7.42, 0.33],
        [-4.95, -46, split + 3.43, -19.75, -4.16, 0.71],
      ],
      [p.rib],
      [[style === 3 ? tile.shutter : tile.transit, tile.rib, tile.ribbon, 0]],
    )
    stack(
      b,
      f,
      [
        [right - 2.64, split + 3.39, 46, -18.61, -5.79, 0.33],
        [-4.95, split - 0.72, 47, -19.16, -3.67, 0.71],
      ],
      [p.frame],
      [[use === 4 ? tile.rib : tile.windows, 0, tile.offices, tile.armour]],
    )
    f.box(b.ash, 0, -3.06, -12.62, 91, 6.12, 10.76)
    return
  }

  // Two end binders and a load truss. Wide gaps between the saddles
  // keep a view through to the original deck's transverse beam flanges.
  f.box(p.frame, 0, -5.695, -13.214, 92, 1.76, 12.44)
  for (const x of [-37.69, split, 35.12]) {
    f.box(b.ash, x, -2.79, -13.69, 6.86, 5.58, 10.84)
    f.box(p.trim, x, -4.88, -13.99, 7.75, 0.916, 11.62)
    if (!fine) continue
    for (const s of signs) {
      const q = x + s * 2.17
      t.beam(alloy, [q, -4.77, -8.75], [x + s * 8.47, -0.69, -8.75], 0.71, 0.617)
      t.beam(p.frame, [q, -4.81, -17.63], [x + s * 8.43, -0.61, -17.63], 0.63, 0.77)
    }
  }
  room(b, f, -46, split, left, -6.73, -16.34, near, style)
  room(b, f, split + 5.19, 46.57, right, -6.53, -16.56, far, use)
  // Inboard control cabins serve the hoist gallery. They also close the
  // gap between the two frontages when looking up from the old city.
  const back = basis(b, 2)
  room(b, back, -43.17, 41.76, -14.48, -6.81, 15.02, 18.39, style === 3 ? 4 : 2)
  if (fine) {
    back.box(p.frame, 1.66, -5.71, 19.41, 16.72, 0.552, 0.724)
    back.box(b.warm, 1.66, -5.78, 19.84, 14.97, 0.176, 0.31)
  }

  const a = split - 7.36,
    c = split + 12.45
  walk(b, f, -42, a, left, -1.24, 7.21, style, 1)
  walk(b, f, c, 43.1, right, -1.24, 6.67, use, -1)
  landing(b, f, -35, left, near, style)
  landing(b, f, 37, right, far, use)
  const slope = rise / (c - a)
  const y = (x: number) => left + (x - a) * slope
  // A continuous sloped deck and matching rail heads. The ends overlap
  // the approach lips, leaving neither a cantilever nor a drop.
  // Both rails stay in front of the leading cabin, including its fins.
  const outside = -1.63,
    inside = -5.83
  for (const d of [outside - 0.34, inside + 0.34]) {
    const u = a - 0.89,
      v = c + 0.89
    t.beam(p.frame, [u, y(u) - 0.93, d], [v, y(v) - 0.93, d], 1.56, 0.89)
    t.beam(b.blue, [u, y(u) + 1.24, d], [v, y(v) + 1.24, d], 0.152, 0.22)
    for (let i = 0; i <= 6; i++) {
      const x = u + ((v - u) * i) / 6
      if (!fine && i % 2 === 1) continue
      f.box(alloy, x, y(x) + 0.42, d, 0.155, 1.79, 0.155)
    }
  }
  const path = (q: number, d: number) => [q, y(q), d] as [number, number, number]
  t.face([path(a, outside), path(c, outside), path(c, inside), path(a, inside)], b.deck, [0, 1, 0])
  const floor = (q: number, d: number) => [q, y(q) - 0.74, d] as [number, number, number]
  t.face(
    [floor(a, outside), floor(c, outside), floor(c, inside), floor(a, inside)],
    p.frame,
    [0, -1, 0],
  )
  for (const d of [outside, inside])
    t.face([path(a, d), path(c, d), floor(c, d), floor(a, d)], p.frame, [0, 0, d === outside ? 1 : -1])
  for (const s of signs) {
    const u = split + 2.77 + s * 1.91
    t.beam(p.rib, [u, y(u) - 1.24, inside + 0.26], [u, -5.71, -12.51], 1.071, 0.736)
  }
  if (!fine) return
  for (const d of [outside - 1.02, inside + 1.02])
    t.beam(p.rib, [a, y(a) - 0.051, d], [c, y(c) - 0.051, d], 0.15, 0.128)
  // Flight-side hoist room with a bridge rail inset under the roof.
  f.box(p.frame, split + 2.59, -8.96, -13.77, 5.92, 5.79, 6.21)
  g.sheet(tile.equipment, 0xd6cfbb, f.plate(split + 2.59, -9.16, -10.634, 4.36, 4.93), f.normal)
  f.box(b.cool, split + 2.59, -6.64, -10.47, 4.68, 0.231, 0.51)
  for (const x of [-32.4, 31.67]) {
    f.box(p.frame, x, -5.696, -18.82, 12.13, 1.693, 3.272)
    f.box(b.warm, x, -5.749, -20.47, 7.61, 0.206, 0.18)
  }
}
