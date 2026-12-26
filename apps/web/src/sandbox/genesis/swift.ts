import type { Key } from './exact.ts'

// The draws of exact.ts without a new array for each. Growth takes millions of
// them, and most of its time went into making and dropping small arrays. The
// results are the same to the last bit, and a test holds them to that.

function stir(h: number) {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return h ^ (h >>> 16)
}
export function draw(key: Key, n: number) {
  n = (n + 0x40000000) | 0
  const p = stir(key[0] ^ Math.imul(n, 0x9e3779b1) ^ 0x243f6a88)
  const q = stir((key[1] + Math.imul(p, 0x27d4eb2f)) ^ 0x85a308d3)
  const a = (p + q) >>> 0,
    b = stir(q ^ Math.imul(p, 0x165667b1))
  return (a * 2097152 + (b >>> 11)) / 9007199254740992
}
export function bell(key: Key, n: number) {
  n = (n + 0x40000000) | 0
  let p = stir(key[0] ^ Math.imul(n, 0x9e3779b1) ^ 0x243f6a88)
  let q = stir((key[1] + Math.imul(p, 0x27d4eb2f)) ^ 0x85a308d3)
  const a = (p + q) | 0,
    b = stir(q ^ Math.imul(p, 0x165667b1))
  p = stir(a ^ Math.imul(7, 0x9e3779b1) ^ 0x243f6a88)
  q = stir((b + Math.imul(p, 0x27d4eb2f)) ^ 0x85a308d3)
  const c = (p + q) | 0,
    d = stir(q ^ Math.imul(p, 0x165667b1))
  const sum =
    (a & 0xffff) +
    (a >>> 16) +
    (b & 0xffff) +
    (b >>> 16) +
    (c & 0xffff) +
    (c >>> 16) +
    (d & 0xffff) +
    (d >>> 16)
  return (sum / 65535 - 4) * 1.224744871391589
}
// The shared kernel already uses a table of gradients and allocates nothing.
export { noise } from './exact.ts'
