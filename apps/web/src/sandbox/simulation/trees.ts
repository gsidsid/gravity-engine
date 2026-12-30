import type { Felled } from './schema.ts'
import type { WorldKey } from './worlds.ts'

/** Trees as they stand around the ship, from the page that planted them, in rows
 * of `row` numbers: east, south, crown radius, height of the top, species,
 * height and seed. The flight worker looks for a place to land between them,
 * and ships run into their trunks. */
export type Trees = { world: WorldKey; list: Float32Array }

export const row = 7

/** Whether a broken tree is the one at this place. Its place changes by less
 * than this when a flight changes its chart, and no two trees are so close. */
export const stood = (f: Felled, x: number, z: number) => Math.abs(f.at[0] - x) < 0.1 && Math.abs(f.at[1] - z) < 0.1

/** Lower plants give way under a ship. */
const least = 2

/** Reads the records of `scatter`: east, height, south, height of the plant,
 * two places in pictures, shape and species, for each plant. */
export function treesOf(patches: readonly { trees: Float32Array }[], spread: readonly number[]) {
  // The flight worker needs a contiguous snapshot on the reveal frame.
  // Count before packing so a whole forest never goes through a growing
  // array of doubles, and no space for understory crosses the boundary.
  let n = 0
  for (const { trees: t } of patches)
    for (let k = 3; k < t.length; k += 8) if (t[k] >= least) n++
  const out = new Float32Array(n * row)
  let i = 0
  for (const { trees: t } of patches)
    for (let k = 0; k < t.length; k += 8) {
      const height = t[k + 3], kind = t[k + 7]
      if (!(height >= least)) continue
      out[i++] = t[k]
      out[i++] = t[k + 2]
      out[i++] = height * spread[kind]
      out[i++] = t[k + 1] + height
      out[i++] = kind
      out[i++] = height
      out[i++] = t[k + 6]
    }
  return out
}

/** Those within `reach` metres of a place: the first four numbers of each. */
export function treesNear(list: Float32Array, x: number, z: number, reach: number) {
  const out: number[] = []
  for (let k = 0; k < list.length; k += row)
    if (Math.abs(list[k] - x) < reach && Math.abs(list[k + 1] - z) < reach)
      out.push(list[k], list[k + 1], list[k + 2], list[k + 3])
  return new Float32Array(out)
}

let latest: Trees | undefined
const listeners = new Set<(trees: Trees) => void>()
export function keepTrees(trees: Trees) {
  latest = trees
  for (const tell of listeners) tell(trees)
}
/** Calls `tell` with the trees that stand now, and with all later ones. */
export function watchTrees(tell: (trees: Trees) => void) {
  listeners.add(tell)
  if (latest) tell(latest)
  return () => void listeners.delete(tell)
}
