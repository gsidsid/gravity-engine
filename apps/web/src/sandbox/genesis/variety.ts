import type { P } from './exact.ts'

// How alike two things are, measured on what is drawn and not on the numbers
// that made it. "Nothing repeats" is then a test: the nearest neighbour of
// every one among many must still be visibly different, while members of one
// kind stay closer to each other than to another kind.

/** Outline of a shape seen from eight sides, plus how its surface is spread by
 * height. Turned so the widest side comes first, so a mere turn of the same
 * mesh counts as a repeat. Lengths are shares of the height or size. */
export function outline(positions: ArrayLike<number>, bands = 14, sides = 16): Float64Array {
  let low = Infinity,
    high = -Infinity
  for (let i = 1; i < positions.length; i += 3) {
    low = Math.min(low, positions[i])
    high = Math.max(high, positions[i])
  }
  const tall = Math.max(1e-6, high - low)
  const reach = new Float64Array(bands * sides),
    share = new Float64Array(bands)
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i],
      z = positions[i + 2]
    const b = Math.min(bands - 1, Math.floor(((positions[i + 1] - low) / tall) * bands))
    const s = Math.floor(((Math.atan2(z, x) / (2 * Math.PI) + 1) % 1) * sides) % sides
    reach[b * sides + s] = Math.max(reach[b * sides + s], Math.sqrt(x * x + z * z) / tall)
    share[b] += 3 / positions.length
  }
  let turn = 0,
    widest = -1
  for (let s = 0; s < sides; s++) {
    let sum = 0
    for (let b = 0; b < bands; b++) sum += reach[b * sides + s]
    if (sum > widest) {
      widest = sum
      turn = s
    }
  }
  const out = new Float64Array(bands * sides + bands)
  for (let b = 0; b < bands; b++) {
    for (let s = 0; s < sides; s++) out[b * sides + s] = reach[b * sides + ((s + turn) % sides)]
    out[bands * sides + b] = share[b] * 2
  }
  return out
}
/** Root mean square difference as a share of the mean size of the two. */
export function apart(a: ArrayLike<number>, b: ArrayLike<number>) {
  let d = 0,
    s = 0
  for (let i = 0; i < a.length; i++) {
    d += (a[i] - b[i]) * (a[i] - b[i])
    s += 0.5 * (a[i] * a[i] + b[i] * b[i])
  }
  return Math.sqrt(d / Math.max(1e-12, s))
}
export type Variety = {
  count: number
  /** Pairs closer than one percent: the same thing drawn twice. */
  repeats: number
  /** Distance to the nearest other: least, middle. */
  nearest: [number, number]
  /** Mean distance inside a kind, and between kinds. */
  within: number
  between: number
  /** Share whose nearest neighbour is of its own kind. */
  kin: number
}
export function variety(all: { kind: string; form: ArrayLike<number> }[], same = 0.01): Variety {
  const near: number[] = []
  let repeats = 0,
    inside = 0,
    insides = 0,
    outside = 0,
    outsides = 0,
    kin = 0
  all.forEach((a, i) => {
    let least = Infinity,
      who = ''
    all.forEach((b, j) => {
      if (i === j) return
      const d = apart(a.form, b.form)
      if (d < same && j > i) repeats++
      if (d < least) {
        least = d
        who = b.kind
      }
      if (a.kind === b.kind) {
        inside += d
        insides++
      } else {
        outside += d
        outsides++
      }
    })
    near.push(least)
    if (who === a.kind) kin++
  })
  near.sort((a, b) => a - b)
  return { count: all.length, repeats, nearest: [near[0], near[near.length >> 1]], within: inside / Math.max(1, insides), between: outside / Math.max(1, outsides), kin: kin / all.length }
}
/** Strongest agreement of a field with a shifted copy of itself, for shifts
 * longer than its own detail. A tiled ground gives 1, an endless one near 0. */
export function tiling(f: (x: number, z: number) => number, shifts: P[], samples = 1500, step = 1.37) {
  let worst = 0
  const v: number[] = [],
    xs: number[] = [],
    zs: number[] = []
  let mean = 0
  for (let i = 0; i < samples; i++) {
    xs.push(((i * 0.754877666) % 1) * samples * step)
    zs.push(((i * 0.569840291) % 1) * samples * step)
    v.push(f(xs[i], zs[i]))
    mean += v[i] / samples
  }
  for (const [dx, , dz] of shifts) {
    let ab = 0,
      aa = 0,
      bb = 0
    for (let i = 0; i < samples; i++) {
      const a = v[i] - mean,
        b = f(xs[i] + dx, zs[i] + dz) - mean
      ab += a * b
      aa += a * a
      bb += b * b
    }
    worst = Math.max(worst, Math.abs(ab) / Math.sqrt(Math.max(1e-12, aa * bb)))
  }
  return worst
}
