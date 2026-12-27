import { child, clamp, log2, mix, smooth, type Key } from './exact.ts'
import type { Genome } from './genome.ts'
import { draw, noise } from './swift.ts'

// Bark is the skin of a stem that went on growing. A stem that has become
// fifty times as thick has stretched its skin fifty times. Skin that yields
// stays smooth, and its pores widen into bands. Skin that does not yield
// cracks, and thick cork cracks further apart than thin cork. Plates that hold
// badly fall off and show the younger layer below. So one stem carries young
// smooth bark at the top and old furrowed bark at the foot, without a picture.

export type Rind = {
  /** Metres out from the mean surface. */
  lift: number
  tone: number
  /** 0 weathered to 1 just uncovered. */
  fresh: number
  /** 1 at the bottom of a crack. */
  crack: number
}
/** Radius of the shoot when its skin formed. */
const young = 0.004
/** How far the skin of a stem is stretched and cracked, and how thick it is. */
export function skin(g: Genome, radius: number) {
  const strain = Math.max(0, log2(radius / young)),
    cracked = smooth((strain - 0.8 - 5.5 * g.yields) / 2.2)
  return {
    strain,
    cracked,
    cork: Math.min(0.05, g.cork * g.cork * 0.055 * radius * cracked + 0.0006 * g.cork),
  }
}
/** Plates around a stem and along it, for a shader. */
export function plates(g: Genome, radius: number, long: number): [number, number] {
  // Skin that falls breaks into larger plates.
  const wide = 2 * (0.006 + (0.75 + 1.2 * smooth((g.sheds - 0.36) / 0.18)) * skin(g, radius).cork)
  return [
    Math.max(5, Math.min(120, Math.round((6.283185 * radius) / wide))),
    Math.max(1, Math.min(250, long / (wide * Math.max(1.4, g.strand)))),
  ]
}
/** Steps with short ramps, as where one layer broke off above another. */
const torn = (s: number) => {
  const n = Math.floor(s)
  return n + smooth((s - n) * 5)
}
/** The nearest of the points strewn through space, and how much further off the
 * next one is: 0 on the crack between two plates. */
function plate(key: Key, x: number, y: number, z: number): [number, Key] {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z)
  let near = 9,
    next = 9,
    who: Key = key
  for (let a = -1; a <= 1; a++) {
    const ka = child(key, i + a)
    for (let b = -1; b <= 1; b++) {
      const kb = child(ka, j + b)
      for (let c = -1; c <= 1; c++) {
        const cell = child(kb, k + c)
        const dx = i + a + 0.15 + 0.7 * draw(cell, 0) - x,
          dy = j + b + 0.1 + 0.8 * draw(cell, 1) - y,
          dz = k + c + 0.15 + 0.7 * draw(cell, 2) - z
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (d < near) {
          next = near
          near = d
          who = cell
        } else if (d < next) next = d
      }
    }
  }
  return [next - near, who]
}
/** At a point of the stem: `x` and `z` across it in metres from its middle,
 * `v` metres along it. */
export function rind(
  g: Genome,
  key: Key,
  x: number,
  v: number,
  z: number,
  radius: number,
  fine = 0,
): Rind {
  const { strain, cracked, cork } = skin(g, radius)
  let lift = 0,
    tone = 1,
    fresh = 0,
    crack = 0
  if (cracked > 0.02 && radius > 4 * fine) {
    // Cracks stand about three times as far apart as they are deep.
    const wide = 0.006 + 3 * cork,
      long = wide * g.strand
    const bend = 0.3
    const px = x / wide + bend * noise(key, (x / wide) * 0.7, (v / long) * 1.9, (z / wide) * 0.7),
      pz = z / wide + bend * noise(key, (x / wide) * 0.7 + 9, (v / long) * 1.9, (z / wide) * 0.7 + 4),
      pv = v / long + 0.3 * noise(key, (x / wide) * 0.9, (v / long) * 0.8 + 7, (z / wide) * 0.9)
    const [gap, who] = plate(key, px, pv, pz)
    // Narrow at the bottom, flat on top. Within a plate runs a finer net.
    const deep = 1 - smooth(gap / (0.1 + 0.16 * g.cork))
    const net = 1 - smooth(plate(child(key, 6), px * 2.7, pv * 2.2, pz * 2.7)[0] / 0.16)
    crack = cracked * Math.max(deep, 0.42 * net * g.cork)
    // Plates curl up at the rim before they fall.
    const loose = smooth(g.sheds * 1.7 - draw(who, 3)) * smooth(g.sheds * 5 - 0.6)
    fresh = loose * (0.35 + 0.65 * draw(who, 4))
    lift =
      cork * (0.35 - 1.15 * crack) -
      0.45 * cork * fresh +
      0.12 * cork * g.sheds * (1 - smooth((gap - 0.2) * 4))
    // The outer face of a plate is a stack of torn layers.
    const layer =
      torn(noise(key, px * 2.3, pv * 4.1, pz * 2.3) * 2.6) * 0.5 +
      0.5 * torn(noise(key, px * 6, pv * 7, pz * 6) * 2)
    lift += cork * 0.3 * layer
    tone = (0.84 + 0.32 * draw(who, 5)) * (1 + 0.22 * layer) * mix(1, 0.32, crack)
  }
  // Skin that yields still lets go in thin sheets, torn around the stem.
  const peel = smooth(g.yields * 3 - 2) * smooth(g.sheds * 4 - 0.6)
  if (peel > 0.02) {
    const s =
      noise(key, x / 0.13 + 3, v / 0.05, z / 0.13) + 0.35 * noise(key, x / 0.03, v / 0.012, z / 0.03)
    const open = smooth((s - 0.6 + 0.12 * peel) * 14) * peel
    const lip = smooth(1 - Math.abs(s - 0.56 + 0.12 * peel) * 16) * peel
    fresh = Math.max(fresh, open)
    lift += 0.004 * lip - 0.0015 * open
    tone *= 1 - 0.25 * lip
  }
  // Pores, pulled into bands by the growth around the stem.
  const bands = smooth(g.yields * 2 - 0.5) * smooth((strain - 1.5) / 2)
  if (bands > 0.02) {
    const pull = 0.006 + 0.0035 * strain
    const pore =
      smooth((noise(key, x / pull, v / 0.0042, z / pull) - 0.36) * 7) *
      smooth(noise(key, x / 0.3 + 5, v / 0.05, z / 0.3) * 2 + 0.6)
    tone *= 1 - 0.6 * bands * pore
    lift += 0.0008 * bands * pore
    // Scars of dropped twigs.
    const scar = smooth((noise(key, x / 0.07 + 31, v / 0.11, z / 0.07) - 0.5) * 6)
    tone *= 1 - 0.7 * scar * bands
  }
  // Fibres and lichen.
  tone *=
    1 +
    0.16 * noise(key, x / 0.004, v / 0.05, z / 0.004) * (1 - bands) +
    0.16 * noise(key, x / 0.09, v / 0.12 + 3, z / 0.09)
  lift += 0.05 * cork * noise(key, x / 0.005, v / 0.02, z / 0.005)
  return { lift, tone: clamp(tone, 0.2, 1.8), fresh, crack }
}
