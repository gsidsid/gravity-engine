import { formedTube } from '../../port/metalwork'
import { type Vault, type Basis, alloy, bronze, black, zinc, signs } from '../vaults/station'
import { stack } from '../plinths/frame'

// Cast-in gallery with a clear way in front of the vestibule. The sole
// plate and toe board are equipment guards on freight floors, wide stone
// planter curbs on the residential level, metal everywhere else.
export function walk(
  b: Vault,
  f: Basis,
  a: number,
  c: number,
  y: number,
  z: number,
  reach: number,
  role: number,
  open = 0,
) {
  const { p, fine } = b
  const { box } = f
  const x = (a + c) * 0.5,
    w = c - a
  const trim = role === 0 ? b.blue : role === 3 ? b.red : p.rib
  const hot = role === 3 || role === 4
  const depth = reach + 1.28
  if (!fine) {
    box(p.frame, x, y - 0.91, z - depth * 0.5, w, 1.82, depth)
    box(trim, x, y + 0.476, z - 0.41, w, 1.071, 0.63)
    box(hot ? b.warm : b.cool, x + w * 0.204, y - 0.63, z - 0.026, w * 0.32, 0.276, 0.131)
    return
  }
  stack(
    b,
    f,
    [
      [y - 2.11, a + 0.77, c - 0.77, z - depth + 0.43, z - 1.33, 0.6],
      [y - 1.12, a, c, z - depth, z, 0.753],
      [y - 0.37, a, c, z - depth, z, 0.753],
      [y, a + 0.04, c - 0.04, z - depth, z - 0.24, 0.702],
    ],
    [p.frame, trim, b.deck],
  )
  box(black, x, y - 0.728, z + 0.03, w - 1.86, 0.37, 0.38)
  const n = Math.max(2, Math.ceil(w / 5.21))
  const pane = (w - 1.63) / n
  const a0 = a + 0.815
  for (let i = 0; i <= n; i++) {
    const u = a0 + i * pane
    box(p.frame, u, y + 0.561, z - 0.544, 0.157, 1.594, 0.211)
    if (i === n) continue
    if ((i + role) % 5 < 2)
      box(hot ? b.warm : b.cool, u + pane * 0.5, y - 0.71, z + 0.227, pane - 0.473, 0.112, 0.148)
    if (b.ice || role === 0) {
      box(b.ice ? p.glass : b.stone, u + pane * 0.5, y + 0.448, z - 0.56, pane - 0.132, 0.872, 0.138)
    }
  }
  for (const h of [0.32, 1.234]) {
    box(h < 1 ? trim : alloy, x, y + h, z - 0.544, w - 1.58, h < 1 ? 0.174 : 0.109, 0.165)
    for (const s of signs)
      if (s !== open)
        box(
          p.frame,
          x + s * (w * 0.5 - 0.815),
          y + h,
          z - reach * 0.5,
          0.137,
          h < 1 ? 0.182 : 0.142,
          reach - 1.03,
        )
  }
  for (const s of signs) {
    if (s === open) continue
    const u = x + s * (w * 0.5 - 0.815)
    for (const end of [z - reach + 0.47, z - reach * 0.5])
      box(alloy, u, y + 0.568, end, 0.131, 1.399, 0.141)
  }
  // Drainage channel follows the lip at deck level. Keep a setback
  // around the end post so its foot does not cross the running path.
  box(black, x, y + 0.014, z - 1.327, w - 1.52, 0.043, 0.373)
  box(zinc, x, y + 0.024, z - 1.342, w - 1.71, 0.048, 0.126)
}

// Corbels carry the walkway into the retained masonry. A deep room
// above the span has matching hangers taken back to its own lintel.
export function braces(b: Vault, f: Basis, l: number, r: number, y: number, out: number, back: number) {
  const { t, p } = b
  const { at, box } = f
  const count = Math.max(2, Math.ceil((r - l) / 31.51))
  for (let i = 0; i < count; i++) {
    const x = l + ((i + 0.5) * (r - l)) / count
    t.beam(p.rib, at(x, y - 1.32, out - 1.21), at(x, y - 9.411, back), 1.426, 1.396)
    if (!b.fine) continue
    box(p.frame, x, y - 1.817, out - 1.62, 2.347, 1.92, 2.739)
    box(b.p.trim, x, y - 2.03, out - 0.293, 1.925, 0.39, 0.21)
    for (const s of signs) {
      t.beam(
        alloy,
        at(x + s * 0.79, y - 2.42, out - 2.13),
        at(x + s * 1.62, y - 7.72, back + 0.231),
        0.296,
        0.28,
      )
      t.pipe(
        zinc,
        at(x + s * 0.72, y - 1.556, out - 0.371),
        at(x + s * 0.72, y - 1.556, out - 0.07),
        0.138,
        7,
      )
    }
  }
}

// Two service lines return into a common pump head. Glands, hanger
// cramps and the drain dogleg are all supported by the same rail.
export function services(b: Vault, f: Basis, l: number, r: number, y: number, z: number) {
  const { t, p } = b
  const { at, box } = f
  const w = r - l
  if (w < 16) return
  box(p.frame, (l + r) * 0.5, y, z - 2.96, w, 4.39, 6.1)
  for (const s of signs) {
    const h = y + s * 0.99
    if (!b.fine) {
      box(s < 0 ? p.rib : p.trim, (l + r) * 0.5, h, z + 0.41, w - 0.71, 1.21, 1.27)
      continue
    }
    const m = s < 0 ? (b.ice ? p.rib : bronze) : alloy
    formedTube(
      t,
      m,
      [
        at(l + 1.58, h, z - 0.6),
        at(l + 1.58, h, z + 2.03),
        at(r - 1.58, h, z + 2.03),
        at(r - 1.58, h, z - 0.6),
      ],
      0.65,
      1.15,
      8,
    )
    const n = Math.max(2, Math.floor(w / 9.15))
    for (let i = 0; i < n; i++) {
      const x = l + 3.23 + ((w - 6.46) * i) / (n - 1)
      t.pipe(p.frame, at(x - 0.31, h, z + 2.03), at(x + 0.31, h, z + 2.03), 0.873, 8)
      box(p.frame, x, h, z + 0.81, 0.43, 0.836, 2.19)
    }
  }
}
