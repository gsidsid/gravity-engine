import { levels, sides } from './far.ts'
import { smooth } from './exact.ts'
export { handover } from './branchSurvey.ts'

/** Bodies stand side by side in one picture, with a column more to wrap. */
export const tile = { wide: sides + 2, high: levels + 1, across: 56, down: 81 } as const
/** Trees in a row of the table of all records. */
export const across = 1024
export const bodyRoom = tile.across * tile.down

/** Bunches of leaves on a tree made of branches: how many up to `from` metres,
 * and how fast they get fewer and larger after that. */
export const kept = { most: 340, from: 44, power: 1.6, least: 36 } as const
export const bunchesAt = (d: number) => Math.max(kept.least, kept.most * Math.min(1, (kept.from / Math.max(1, d)) ** kept.power))
/** Quads for the trunk, and for a tree from `d` metres on. */
export const quadsFrom = (d: number) => 4 + (d < 190 ? 40 : 0) + Math.ceil(bunchesAt(d))

// A spray is a small group of leaves. Once the spacing between leaves
// falls below the projected pixel, widen the remaining sprays to keep
// their combined area. The atlas, the boughs and the tree stay put.
export const sprays = { fine: .024, coarse: .064, share: .34 } as const
export const twigEnd = 130

// At the twig cutoff, merging all sprays would leave fewer than 21.
// That is already below the 36-spray minimum and decreases with distance.
// The far mesh therefore covers every surviving quad at this lens.
export const fewestSprays = (nearest: number, pixel: number) =>
  nearest >= twigEnd && nearest * pixel >= sprays.coarse

export function sprayCount(d: number, pixel: number) {
  const t = smooth((d * pixel - sprays.fine) / (sprays.coarse - sprays.fine))
  return Math.max(kept.least, bunchesAt(d) * (1 - t * (1 - sprays.share)))
}

/** Upper bound for the index prefix consumed by spray() at any distance
 * from the nearest possible foot in a ring. The extra quad protects an
 * integer boundary when the GPU evaluates pow and smoothstep in f32. */
export function sprayQuads(d: number, pixel: number) {
  return 4 + (d < twigEnd ? 40 : 0) + Math.ceil(sprayCount(d, pixel)) + 1
}

/** One quad per trunk segment, branch or spray. The first four are the
 * trunk. Each following group contains the bends of one measured piece. */
export function limbMesh(quads: number, bends: number, per: number) {
  const way = bends + 4 * per
  const corner: number[] = [],
    index: number[] = []
  for (let q = 0; q < quads; q++) {
    const v = q * 4
    if (per === 3 && q >= 4 && (q - 4) % per === 2) {
      // A bent frond's crossing card tapers to the same endpoints.
      // Its two triangles meet at the full bend of the primary strip.
      corner.push(q, way, 0, 0, q, way, 0.5, 1, q, way, 1, 0, q, way, 0.5, -1)
      index.push(v, v + 1, v + 3, v + 1, v + 2, v + 3)
      continue
    }
    corner.push(q, way, 0, -1, q, way, 0, 1, q, way, 1, 1, q, way, 1, -1)
    index.push(v, v + 1, v + 2, v, v + 2, v + 3)
  }
  return { corner, index }
}

/** Set on a branch slot only when the grown form is in this draw list. */
export const grownBit = 32768

/** Bunches of small leaves on plants told in pieces, as on bamboo, get fewer
 * and wider too. Beyond 100 m each turns to the eye, and one card does. */
export const bunched = { from: 62, power: 0.75, second: [50, 100] } as const
export const bundles = (d: number, second = false) =>
  second
    ? 1 - smooth((d - bunched.second[0]) / (bunched.second[1] - bunched.second[0]))
    : Math.min(1, (bunched.from / Math.max(1, d)) ** bunched.power)
