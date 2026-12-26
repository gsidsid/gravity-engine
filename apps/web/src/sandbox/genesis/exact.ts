// Numbers that come out the same on every machine and in any order.
//
// Browsers may round Math.sin, Math.exp and Math.pow differently, and so may
// the host. Everything here uses only + - * /, square roots, floor and 32-bit
// integers, which IEEE 754 fixes to the last bit. A port to Rust that keeps
// the order of operations gives the same bits.

/** An address in the tree of everything that is generated. Each thing draws
 * from its own address, so nothing depends on what was made before it. 64
 * bits: with 32, a view of 100,000 plants would hold a pair of twins. */
export type Key = readonly [number, number]

/** Mixes the bits of a number. Signed, which costs less in a loop. */
function mingle(h: number) {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return h ^ (h >>> 16)
}
const stir = (h: number) => mingle(h) >>> 0
export function child([a, b]: Key, n: number): Key {
  const p = stir(a ^ Math.imul(n | 0, 0x9e3779b1) ^ 0x243f6a88)
  const q = stir((b + Math.imul(p, 0x27d4eb2f)) ^ 0x85a308d3)
  return [(p + q) >>> 0, stir(q ^ Math.imul(p, 0x165667b1))]
}
export const root = (seed: number): Key => child([seed >>> 0, Math.floor(seed / 4294967296) >>> 0], 1)
export const at = (key: Key, x: number, y: number) => child(child(key, x), y)
/** The nth number of an address, 0 to 1 without 1. */
export function draw(key: Key, n: number) {
  const [a, b] = child(key, n + 0x40000000)
  return (a * 2097152 + (b >>> 11)) / 9007199254740992
}
export const range = (key: Key, n: number, low: number, high: number) =>
  low + (high - low) * draw(key, n)
/** Bell curve of width 1, cut at 3. */
export function bell(key: Key, n: number) {
  const [a, b] = child(key, n + 0x40000000)
  const s =
    (a & 0xffff) + (a >>> 16) + (b & 0xffff) + (b >>> 16)
  const [c, d] = child([a, b], 7)
  return ((s + (c & 0xffff) + (c >>> 16) + (d & 0xffff) + (d >>> 16)) / 65535 - 4) * 1.2247448713915890
}

export const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function smooth(x: number) {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}
/** Rises from 0 at `low` to 1 at `high`. */
export const rise = (x: number, low: number, high: number) => smooth((x - low) / (high - low))

export const TAU = 6.283185307179586
export function sin(x: number) {
  let t = x * 0.15915494309189535
  t -= Math.floor(t + 0.5)
  if (t > 0.25) t = 0.5 - t
  else if (t < -0.25) t = -0.5 - t
  const u = t * TAU,
    v = u * u
  return (
    u *
    (1 +
      v *
        (-1 / 6 +
          v *
            (1 / 120 +
              v * (-1 / 5040 + v * (1 / 362880 + v * (-1 / 39916800 + v * (1 / 6227020800)))))))
  )
}
export const cos = (x: number) => sin(x + 1.5707963267948966)

const bits = new DataView(new ArrayBuffer(8))
export function log2(x: number) {
  if (!(x > 0)) return -1074
  bits.setFloat64(0, x)
  const high = bits.getUint32(0)
  let e = (high >>> 20) - 1023
  bits.setUint32(0, (high & 0xfffff) | 0x3ff00000)
  let m = bits.getFloat64(0)
  if (m > 1.4142135623730951) {
    m *= 0.5
    e += 1
  }
  const s = (m - 1) / (m + 1),
    q = s * s
  let sum = 0
  for (let k = 19; k >= 1; k -= 2) sum = sum * q + 1 / k
  return e + 2.8853900817779268 * s * sum
}
export function exp2(x: number) {
  if (x < -1020) return 0
  x = Math.min(1020, x)
  const e = Math.floor(x + 0.5),
    f = (x - e) * 0.6931471805599453
  let sum = 1
  for (let k = 13; k >= 1; k--) sum = 1 + (sum * f) / k
  bits.setUint32(0, (e + 1023) << 20)
  bits.setUint32(4, 0)
  return sum * bits.getFloat64(0)
}
export const exp = (x: number) => exp2(x * 1.4426950408889634)
export const pow = (x: number, y: number) => (x <= 0 ? 0 : exp2(y * log2(x)))
export function atan2(y: number, x: number) {
  const a = Math.abs(x),
    b = Math.abs(y)
  if (a + b === 0) return 0
  // Two halvings of the angle bring the series into its fast range.
  let t = Math.min(a, b) / Math.max(a, b)
  t = t / (1 + Math.sqrt(1 + t * t))
  t = t / (1 + Math.sqrt(1 + t * t))
  const q = t * t
  let sum = 0
  for (let k = 21; k >= 1; k -= 2) sum = 1 / k - q * sum
  let r = 4 * t * sum
  if (b > a) r = 1.5707963267948966 - r
  if (x < 0) r = 3.141592653589793 - r
  return y < 0 ? -r : r
}

export type P = [number, number, number]
export const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: P, b: P): P => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const size = (a: P) => Math.sqrt(dot(a, a))
export function unit(a: P): P {
  const l = size(a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
/** Any direction at a right angle to a unit vector. */
export const beside = (a: P): P => unit(cross(a, Math.abs(a[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]))
/** Turn a vector about a unit axis. */
export function turn(v: P, axis: P, angle: number): P {
  const c = cos(angle),
    s = sin(angle),
    k = dot(v, axis) * (1 - c),
    w = cross(axis, v)
  return [v[0] * c + w[0] * s + axis[0] * k, v[1] * c + w[1] * s + axis[1] * k, v[2] * c + w[2] * s + axis[2] * k]
}
/** Evenly spread direction. */
export function heading(key: Key, n: number): P {
  const y = 2 * draw(key, n) - 1,
    a = TAU * draw(key, n + 1),
    r = Math.sqrt(1 - y * y)
  return [r * cos(a), y, r * sin(a)]
}

// Gradients towards the edges of a cube, as in improved Perlin noise: for each
// of the 16, which two of x, y and z count, and their signs. Tables, because a
// processor can't guess branches on a hash.
const firstOf = Int32Array.from({ length: 16 }, (_, g) => (g < 8 ? 0 : 1))
const nextOf = Int32Array.from({ length: 16 }, (_, g) => (g < 4 ? 1 : g === 12 || g === 14 ? 0 : 2))
const firstSign = Float64Array.from({ length: 16 }, (_, g) => (g & 1 ? -1 : 1))
const nextSign = Float64Array.from({ length: 16 }, (_, g) => (g & 2 ? -1 : 1))
const from = new Float64Array(3)
function slope(h: number, x: number, y: number, z: number) {
  const g = mingle(h) & 15
  from[0] = x
  from[1] = y
  from[2] = z
  return firstSign[g] * from[firstOf[g]] + nextSign[g] * from[nextOf[g]]
}
/** Smooth noise in space, about -1 to 1. Its lattice is hashed and not
 * stored, so it never comes round again. Most of the time of everything that
 * grows is spent here, so what the eight corners share is worked out once. */
export function noise(key: Key, x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z)
  const u = x - i,
    v = y - j,
    w = z - k,
    u1 = u - 1,
    v1 = v - 1,
    w1 = w - 1
  const f = u * u * u * (u * (u * 6 - 15) + 10),
    g = v * v * v * (v * (v * 6 - 15) + 10),
    h = w * w * w * (w * (w * 6 - 15) + 10)
  const b = key[1],
    i0 = key[0] ^ Math.imul(i, 0x9e3779b1),
    i1 = key[0] ^ Math.imul(i + 1, 0x9e3779b1),
    j0 = mingle(b ^ Math.imul(j, 0x85ebca77)),
    j1 = mingle(b ^ Math.imul(j + 1, 0x85ebca77)),
    k0 = Math.imul(k, 0xc2b2ae3d),
    k1 = Math.imul(k + 1, 0xc2b2ae3d)
  const c00 = Math.imul(j0 ^ k0, 0x27d4eb2f),
    c10 = Math.imul(j1 ^ k0, 0x27d4eb2f),
    c01 = Math.imul(j0 ^ k1, 0x27d4eb2f),
    c11 = Math.imul(j1 ^ k1, 0x27d4eb2f)
  const a00 = slope(i0 ^ c00, u, v, w),
    a10 = slope(i0 ^ c10, u, v1, w),
    a01 = slope(i0 ^ c01, u, v, w1),
    a11 = slope(i0 ^ c11, u, v1, w1)
  const e00 = a00 + (slope(i1 ^ c00, u1, v, w) - a00) * f,
    e10 = a10 + (slope(i1 ^ c10, u1, v1, w) - a10) * f,
    e01 = a01 + (slope(i1 ^ c01, u1, v, w1) - a01) * f,
    e11 = a11 + (slope(i1 ^ c11, u1, v1, w1) - a11) * f
  const near = e00 + (e10 - e00) * g,
    far = e01 + (e11 - e01) * g
  return near + (far - near) * h
}
/** Sum of octaves. Each is turned and shifted, so their lattices never line up. */
export function fractal(key: Key, x: number, y: number, z: number, octaves: number, gain = 0.5) {
  let sum = 0,
    weight = 1,
    total = 0
  for (let o = 0; o < octaves; o++) {
    sum += weight * noise(key, x, y, z)
    total += weight
    weight *= gain
    const t = 2.03 * (0.8 * x + 0.6 * z) + 17.31
    z = 2.03 * (0.8 * z - 0.6 * x) - 5.17
    x = 2.03 * (0.96 * (t / 2.03) - 0.28 * y)
    y = 2.03 * (0.96 * y + 0.28 * (t / 2.03)) + 9.7
  }
  return sum / total
}
