import type { P } from './exact.ts'

// Reference geometry for the fractured-stone study. A block between
// bedding planes and two sets of cracks is broken, then worn. Its key is
// the exact bits of the seed and position.

const bits = new DataView(new ArrayBuffer(4))
const bitsOf = (x: number) => {
  bits.setFloat32(0, x)
  return bits.getUint32(0)
}
/** Four draws in 0..1. The same words as `fate` in the shaders. */
export function fate(a: number, b: number): [number, number, number, number] {
  let h = (Math.imul(a, 0x9e3779b1) ^ Math.imul(b + 0x7f4a7c15, 0x85ebca77)) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0
  h = (h ^ (h >>> 15)) >>> 0
  let k = Math.imul(h, 0x9e3779b1) >>> 0
  k = (k ^ (k >>> 14)) >>> 0
  return [(h & 0xffff) / 65535, (h >>> 16) / 65535, (k & 0xffff) / 65535, (k >>> 16) / 65535]
}
export const blockKey = (seed: number, east: number) => (bitsOf(seed) ^ Math.imul(bitsOf(east), 0x9e3779b1)) >>> 0
export type Block = { planes: { n: P; h: number }[]; worn: number }

const unit = ([x, y, z]: P): P => {
  const l = Math.sqrt(x * x + y * y + z * z)
  return [x / l, y / l, z / l]
}
/** Distances are in units of the size in the stone's record. */
export function block(key: number, bedded: number, travel: number): Block {
  const planes: Block['planes'] = []
  const a = fate(key, 1),
    b = fate(key, 2)
  const half = [0.98 - 0.62 * bedded * (0.55 + 0.45 * a[0]) - 0.2 * a[3], 0.74 + 0.42 * a[1], 0.98 - 0.34 * a[2]]
  // The second crack leans on the first by this much.
  const lean = 0.5 * (b[0] - 0.5)
  const axes: P[] = [[0, 1, 0], [1, 0, 0], [lean, 0, 1]]
  axes.forEach((n, i) => {
    for (const side of [1, -1]) {
      const r = fate(key, 8 + i * 2 + (side > 0 ? 1 : 0))
      const loose = i ? 0.34 : 0.16
      planes.push({ n: unit([side * n[0] + loose * (r[0] - 0.5), side * n[1] + loose * (r[1] - 0.5), side * n[2] + loose * (r[2] - 0.5)]), h: half[i] * (0.8 + 0.36 * r[3]) })
    }
  })
  for (let i = 0; i < 6; i++) {
    const r = fate(key, 20 + i)
    const n = unit([r[0] * 2 - 1 + 1e-4, r[1] * 2 - 1, r[2] * 2 - 1])
    // A break takes a corner off, never the middle.
    planes.push({ n, h: hull(planes, n, 0) * (0.66 + 0.4 * r[3]) })
  }
  return { planes, worn: 1 - 1 / (1 + travel * (0.4 + 1.2 * b[1])) }
}
export function hull(planes: Block['planes'], d: P, worn: number) {
  let sharp = 0,
    round = 0
  for (const { n, h } of planes) {
    const q = Math.max(0, n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) / h
    const q2 = q * q,
      q4 = q2 * q2,
      q8 = q4 * q4
    round += q2
    sharp += q8 * q8
  }
  const s = Math.sqrt(Math.sqrt(Math.sqrt(Math.sqrt(sharp))))
  return 1 / (s + (Math.sqrt(round) - s) * worn)
}
