// The one definition of the visible ground, in local east/up/south metres.
// apps/worker/src/descent.rs repeats this file so a craft touches the ground
// that is drawn. Use only + - * / and Math.sqrt, which give the same bits in
// both languages. apps/web/scripts/descent-checks.mjs compares the two.
export function noise(i: number, j: number) {
  let seed = Math.imul(i, 0x9e3779b1) ^ Math.imul(j, 0x85ebca6b)
  seed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d)
  seed = Math.imul(seed ^ (seed >>> 15), 0x846ca68b)
  return ((seed ^ (seed >>> 16)) >>> 0) / 4294967296
}
export function blend(x: number) {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
export function sample(x: number, z: number, mask = -1) {
  const i = Math.floor(x),
    j = Math.floor(z)
  const tx = blend(x - i),
    tz = blend(z - j)
  const a = noise(i & mask, j & mask),
    b = noise((i + 1) & mask, j & mask)
  const c = noise(i & mask, (j + 1) & mask),
    d = noise((i + 1) & mask, (j + 1) & mask)
  return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz
}

export function heightAt(x: number, z: number) {
  const d = Math.sqrt(x * x + z * z)
  if (d < 220) return -1.25
  const u = x + 0.32 * z + 385 * sample(x / 1750 + 7, z / 2250)
  const v = z - 0.23 * x + 273 * sample(x / 2050, z / 1360 + 3)
  const ridge = 1 - Math.abs(sample(u / 1490 + 12, v / 906 - 13) * 2 - 1)
  const folds = 1 - Math.abs(sample(u / 428 - 28, v / 314) * 2 - 1)
  const plate = sample(u / 3500 + 12, v / 3370 - 13)
  const rugged =
    37 * sample(u / 124, v / 115) + 15 * sample(u / 55, v / 49) + 5 * sample(x / 23, z / 23)
  const rise = blend((d - 250) / 2850)
  const mountain =
    rise * (180 + 1040 * plate * plate) * (0.24 + ridge * ridge * 0.76) + folds * (19 + 115 * rise)
  const clear = blend((d - 220) / 520)
  // Graded approach corridor for the two rows of runway lights.
  const shoulder = 1 - (1 - blend((Math.abs(x) - 29) / 92)) * (1 - blend((Math.abs(z) - 680) / 225))
  return -1.25 + clear * shoulder * (mountain + rugged - 21)
}

/** Vertices per side of the drawn mesh, and the position of each row. Cells
 * split along the diagonal from (i + 1, j) to (i, j + 1).
 */
export const grid = 225
export function coordinate(i: number) {
  const half = (grid - 1) / 2
  const v = (i - half) / half
  return v * (422 + 10940 * (v * v * v * v))
}
