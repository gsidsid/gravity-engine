import { child, exp, rise, type Key } from './exact.ts'
import type { Genome, Species } from './genome.ts'
import type { Spot } from './sward.ts'

// Each species has independent gradients, but grasses share the same
// positions at every octave, as do herbs and mosses. Set up each point
// once. Keep the gradients and all interpolation in exact.ts order.
//
// A corner selects two signed distances. Pack their indices in one byte.
// The three corner bits select the far ends of the x, y and z axes.
const pair = Uint8Array.from({ length: 8 * 16 }, (_, i) => {
  const g = i & 15, corner = i >>> 4
  const first = g < 8 ? 0 : 1
  const next = g < 4 ? 1 : g === 12 || g === 14 ? 0 : 2
  const entry = (axis: number, sign: number) => 4 * axis + 2 * ((corner >>> axis) & 1) + sign
  return entry(first, g & 1) | (entry(next, (g >>> 1) & 1) << 4)
})
const terms = new Float64Array(12)
function axis(i: number, t: number) {
  terms[i] = t
  terms[i + 1] = -t
  terms[i + 2] = t - 1
  terms[i + 3] = -(t - 1)
  return t * t * t * (t * (t * 6 - 15) + 10)
}

function row(h: number) {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return h ^ (h >>> 16)
}
function corner(h: number, k: number) {
  const p = pair[k + (row(h) & 15)]
  return terms[p & 15] + terms[p >>> 4]
}
function value(
  key: Key,
  x0: number, x1: number,
  y0: number, y1: number,
  z0: number, z1: number,
  f: number, g: number, h: number,
) {
  const i0 = key[0] ^ x0, i1 = key[0] ^ x1, j0 = row(key[1] ^ y0)
  const c00 = Math.imul(j0 ^ z0, 0x27d4eb2f), c01 = Math.imul(j0 ^ z1, 0x27d4eb2f)
  const a00 = corner(i0 ^ c00, 0), a01 = corner(i0 ^ c01, 64)
  const e00 = a00 + (corner(i1 ^ c00, 16) - a00) * f
  const e01 = a01 + (corner(i1 ^ c01, 80) - a01) * f
  // The first octave of most weather fields lies on a lattice plane.
  if (!g) return e00 + (e01 - e00) * h
  const j1 = row(key[1] ^ y1)
  const c10 = Math.imul(j1 ^ z0, 0x27d4eb2f), c11 = Math.imul(j1 ^ z1, 0x27d4eb2f)
  const a10 = corner(i0 ^ c10, 32), a11 = corner(i0 ^ c11, 96)
  const e10 = a10 + (corner(i1 ^ c10, 48) - a10) * f
  const e11 = a11 + (corner(i1 ^ c11, 112) - a11) * f
  const near = e00 + (e10 - e00) * g, far = e01 + (e11 - e01) * g
  return near + (far - near) * h
}

/** One key per point for moisture, tussocks and seasonal variation. */
export function patchNoise(key: Key, x: number, y: number, z: number, octaves: number, gain = 0.5) {
  let total = 0, weight = 1, sum = 0
  for (let o = 0; o < octaves; o++) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
    const f = axis(0, x - i), g = axis(4, y - j), h = axis(8, z - k)
    sum += weight * value(
      key,
      Math.imul(i, 0x9e3779b1), Math.imul(i + 1, 0x9e3779b1),
      Math.imul(j, 0x85ebca77), Math.imul(j + 1, 0x85ebca77),
      Math.imul(k, 0xc2b2ae3d), Math.imul(k + 1, 0xc2b2ae3d),
      f, g, h,
    )
    total += weight
    weight *= gain
    const t = 2.03 * (0.8 * x + 0.6 * z) + 17.31
    z = 2.03 * (0.8 * z - 0.6 * x) - 5.17
    x = 2.03 * (0.96 * (t / 2.03) - 0.28 * y)
    y = 2.03 * (0.96 * y + 0.28 * (t / 2.03)) + 9.7
  }
  return sum / total
}

/** Constant thresholds of genome.thrives. Keep divisions and products
 * in the same order, including at the edges of the viable range. */
function limits(g: Genome) {
  const thirst = g.wet * 0.75 + 0.04
  return {
    warm: g.warm_k, width: g.width_k,
    thirst, dry: thirst * 0.35, damp: 0.45 + 0.6 * g.wet, wet: 1 + 0.5 * g.wet,
    shallow: 0.1 * g.root_m, root: g.root_m,
    tilt: 0.75 + 0.3 / (1 + g.height_m), steep: 1.5 + 0.5 / (1 + g.height_m),
    dim: 0.5 * (1 - g.shade) * 0.7, bright: 0.35 + 0.5 * (1 - g.shade),
    pool: 0.4 * g.wet + 0.05,
  }
}
function fit(g: ReturnType<typeof limits>, s: Spot) {
  if (s.soil <= g.shallow || s.light <= g.dim || s.moist <= g.dry || s.moist >= g.wet) return 0
  const t = (s.kelvin - g.warm) / g.width
  const heat = 1 - t * t
  if (heat <= 0) return 0
  const drink =
    (s.moist >= g.thirst ? 1 : rise(s.moist, g.dry, g.thirst)) *
    (s.moist <= g.damp ? 1 : 1 - rise(s.moist, g.damp, g.wet))
  const hold =
    (s.soil >= g.root ? 1 : rise(s.soil, g.shallow, g.root)) *
    (s.slope <= g.tilt ? 1 : 1 - rise(s.slope, g.tilt, g.steep))
  const see = s.light >= g.bright ? 1 : rise(s.light, g.dim, g.bright)
  const water = s.pool <= 0.02 ? 1 : 1 - rise(s.pool, 0.02, g.pool)
  return heat * drink * hold * see * water * (1 - 0.9 * s.frozen)
}

function group(list: Species[]) {
  const keys = list.map(s => child(s.key, 77))
  const requirements = list.map(s => limits(s.genome))
  const active = new Uint32Array(keys.length), sum = new Float64Array(keys.length)
  function layer(x: number, y: number, z: number, count: number, weight: number) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
    const f = axis(0, x - i), g = axis(4, y - j), h = axis(8, z - k)
    const x0 = Math.imul(i, 0x9e3779b1), x1 = Math.imul(i + 1, 0x9e3779b1)
    const y0 = Math.imul(j, 0x85ebca77), y1 = Math.imul(j + 1, 0x85ebca77)
    const z0 = Math.imul(k, 0xc2b2ae3d), z1 = Math.imul(k + 1, 0xc2b2ae3d)
    for (let q = 0; q < count; q++)
      sum[q] += weight * value(keys[active[q]], x0, x1, y0, y1, z0, z1, f, g, h)
  }
  return (s: Spot, x: number, z: number, power: number) => {
    const values = new Array<number>(keys.length)
    let count = 0
    for (let i = 0; i < keys.length; i++) {
      const v = fit(requirements[i], s)
      values[i] = v
      if (v) {
        active[count] = i
        sum[count++] = 0
      }
    }
    if (!count) return values
    let y = 0.4, weight = 1, total = 0
    for (let o = 0; o < 3; o++) {
      layer(x, y, z, count, weight)
      total += weight
      weight *= 0.62
      const t = 2.03 * (0.8 * x + 0.6 * z) + 17.31
      z = 2.03 * (0.8 * z - 0.6 * x) - 5.17
      x = 2.03 * (0.96 * (t / 2.03) - 0.28 * y)
      y = 2.03 * (0.96 * y + 0.28 * (t / 2.03)) + 9.7
    }
    for (let q = 0; q < count; q++) values[active[q]] *= exp(power * (sum[q] / total))
    return values
  }
}

// Each turf owns three immutable species lists. Only the prepared rules
// and scratch space live as long as the list. Return fresh weights.
const groups = new WeakMap<Species[], ReturnType<typeof group>>()
export function patches(list: Species[], s: Spot, x: number, z: number, size: number, power: number) {
  let calculate = groups.get(list)
  if (!calculate) groups.set(list, calculate = group(list))
  return calculate(s, x / size, z / size, power)
}
