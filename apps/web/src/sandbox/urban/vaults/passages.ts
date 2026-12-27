import { type Vault, type Basis, basis, signs, alloy, bronze } from './station'
import { mains } from './services'

// Clear span between the bottom of the upper quarters and the roof of
// the lower rooms. Neither end of this mezzanine gets an opaque wall.
function alley(
  b: Vault,
  f: Basis,
  a: number,
  c: number,
  z: number,
  top: number,
  floor: number,
  power: boolean,
) {
  const { at, box } = f
  const { t, p, fine } = b
  const q = 0.5 * (a + c),
    w = c - a
  box(p.frame, q, floor - 0.276, z, w, 0.552, 3.732)
  for (const s of signs) {
    const d = z + s * 1.73
    box(s > 0 ? b.red : p.flank, q, floor + 1.151, d, w, 0.248, 0.179)
    for (const x of [a + w * 0.128, c - w * 0.121]) {
      t.beam(b.stone, at(x, floor - 0.358, d), at(x + s * 0.882, top + 0.321, d), 0.462, 0.395)
    }
    if (!fine) continue
    const n = Math.ceil(w / 3.611)
    for (let i = 0; i <= n; i++) {
      const u = a + 0.094 + ((w - 0.234) * i) / n
      t.beam(alloy, at(u, floor - 0.037, d), at(u, floor + 1.274, d), 0.111, 0.118)
    }
    t.pipe(p.rib, at(a, floor + 0.612, d), at(c, floor + 0.612, d), 0.061, 7)
    box(p.dark, q, floor - 0.294, d + s * 0.146, w - 0.764, 0.133, 0.159)
    box(b.warm, q, floor - 0.291, d + s * 0.219, w - 0.988, 0.079, 0.043)
  }
  if (!fine) return
  const n = Math.floor(w / 5.638)
  for (let i = 0; i < n; i++) {
    const x = a + (w * (i + 0.5)) / n
    box(p.rib, x, top - 0.133, z, 0.316, 0.433, 3.936)
    box(b.iron, x, top - 0.347, z, 0.423, 0.138, 2.726)
    box(power ? b.warm : b.cool, x, top - 0.419, z, 0.228, 0.056, 2.433)
    if (i % 2 === 1)
      t.pipe(p.frame, at(x, top + 0.262, z - 1.192), at(x, floor - 0.082, z - 1.192), 0.136, 7)
  }
  if (!power) return
  t.pipe(bronze, at(a + 0.316, top - 0.134, z + 1.089), at(c - 0.316, top - 0.134, z + 1.089), 0.182, 7)
}

function liftingBay(b: Vault, f: Basis) {
  const { t, p, fine } = b
  const { box, at } = f
  const x = 5.147,
    y = -22.38,
    z = 17.867
  box(p.frame, 0, y, z, 57.317, 1.476, 1.241)
  for (const q of [-23, 22]) {
    box(b.red, q, -19.313, z, 1.625, 5.736, 1.683)
    t.beam(p.flank, at(q - 2, y, z), at(q + 2, -16.621, z), 0.861, 0.946)
  }
  box(p.trim, x, y - 0.671, z, 7.638, 2.835, 3.683)
  box(p.glass, x, y - 0.771, z + 1.829, 6.375, 1.781, 0.352)
  for (const s of signs) {
    const u = x + s * 1.816
    t.pipe(alloy, at(u, y - 1, z), at(u, y - 5.762, z), 0.14, 6)
    if (!fine) continue
    t.pipe(p.frame, at(u, y - 5.317, z + 0.573), at(u, y - 5.317, z - 0.527), 0.649, 10)
    t.pipe(b.red, at(u, y - 5.317, z + 0.619), at(u, y - 5.317, z + 0.321), 0.413, 10)
  }
  box(b.iron, x, y - 5.843, z, 6.477, 0.717, 1.186)
  if (!fine) return
  for (let i = 0; i < 8; i++) {
    const u = x + (0.5 + i - 4) * 0.754
    box(p.trim, u, y - 5.76, z + 0.611, 0.379, 0.56, 0.16)
  }
}

export function passages(b: Vault) {
  const front = basis(b, 0),
    back = basis(b, 2)
  switch (b.style) {
    case 0:
      alley(b, front, -31, 25, 16.681, -24.3, -30.43, false)
      mains(b, back, -19, 17, -38.362, 19.117, 4.552)
      break
    case 1:
      alley(b, front, -35, 29, 22.251, -17.1, -32.181, true)
      liftingBay(b, front)
      mains(b, front, -29, 22, -49.673, 18.441, 9.452)
      break
    case 2:
      alley(b, front, -23.3, 28, 19.938, -31.73, -36.77, false)
      alley(b, basis(b, 3), -15, 11, 28.72, -39.8, -45.13, true)
      mains(b, back, -14, 17, -51.431, 18.718, 7.473)
      break
    case 3:
      alley(b, back, -29, 28.7, 17.383, -23.69, -29.681, true)
      mains(b, front, -19, 8, -40.332, 17.984, 6.183)
      break
  }
}
