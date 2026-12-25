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
function corner(
  a: number,
  b: number,
  i: number,
  j: number,
  k: number,
  x: number,
  y: number,
  z: number,
) {
  const g =
    stir(
      a ^
        Math.imul(i, 0x9e3779b1) ^
        Math.imul(stir(b ^ Math.imul(j, 0x85ebca77)) ^ Math.imul(k, 0xc2b2ae3d), 0x27d4eb2f),
    ) & 15
  const u = g < 8 ? x : y,
    v = g < 4 ? y : g === 12 || g === 14 ? x : z
  return (g & 1 ? -u : u) + (g & 2 ? -v : v)
}
export function noise(key: Key, x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z)
  const u = x - i,
    v = y - j,
    w = z - k
  const a = key[0],
    b = key[1]
  const f = u * u * u * (u * (u * 6 - 15) + 10),
    g = v * v * v * (v * (v * 6 - 15) + 10),
    h = w * w * w * (w * (w * 6 - 15) + 10)
  const p = corner(a, b, i, j, k, u, v, w),
    q = corner(a, b, i, j + 1, k, u, v - 1, w),
    r = corner(a, b, i, j, k + 1, u, v, w - 1),
    s = corner(a, b, i, j + 1, k + 1, u, v - 1, w - 1)
  const e = p + (corner(a, b, i + 1, j, k, u - 1, v, w) - p) * f,
    m = q + (corner(a, b, i + 1, j + 1, k, u - 1, v - 1, w) - q) * f,
    n = r + (corner(a, b, i + 1, j, k + 1, u - 1, v, w - 1) - r) * f,
    o = s + (corner(a, b, i + 1, j + 1, k + 1, u - 1, v - 1, w - 1) - s) * f
  const l = e + (m - e) * g,
    t = n + (o - n) * g
  return l + (t - l) * h
}
