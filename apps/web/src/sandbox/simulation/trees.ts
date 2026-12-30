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

// A worker receives an immutable snapshot in planting order. Neighbouring
// plots tend to be contiguous. Bound runs in place so collision IDs and
// the order of landing obstacles survive both clipping and survey changes.
const run = 256 * row
const bounds = new WeakMap<Float32Array, Float32Array>()
function limits(list: Float32Array) {
  const cached = bounds.get(list)
  if (cached) return cached
  const box = new Float32Array(4 * Math.ceil(list.length / run))
  for (let i = 0, p = 0; i < list.length; i += run, p += 4) {
    let west = Infinity, east = -Infinity, north = Infinity, south = -Infinity
    const end = Math.min(i + run, list.length)
    for (let k = i; k < end; k += row) {
      west = Math.min(west, list[k])
      east = Math.max(east, list[k])
      north = Math.min(north, list[k + 1])
      south = Math.max(south, list[k + 1])
    }
    box[p] = west
    box[p + 1] = east
    box[p + 2] = north
    box[p + 3] = south
  }
  bounds.set(list, box)
  return box
}

/** Original row offsets inside the open square, in snapshot order. */
export function treeRows(list: Float32Array, x: number, z: number, reach: number, include?: (k: number) => boolean) {
  const box = list.length > run ? limits(list) : undefined
  const ids: number[] = []
  for (let i = 0, p = 0; i < list.length; i += run, p += 4) {
    if (box && (box[p] - x >= reach || box[p + 1] - x <= -reach ||
      box[p + 2] - z >= reach || box[p + 3] - z <= -reach)) continue
    const end = Math.min(i + run, list.length)
    for (let k = i; k < end; k += row)
      if (Math.abs(list[k] - x) < reach && Math.abs(list[k + 1] - z) < reach && (!include || include(k))) ids.push(k)
  }
  return ids
}

/** Four landing fields per nearby tree. Test each candidate for damage once. */
export function treesNear(list: Float32Array, x: number, z: number, reach: number, felled?: readonly Felled[]) {
  const ids = treeRows(list, x, z, reach, felled?.length
    ? k => !felled.some(f => stood(f, list[k], list[k + 1])) : undefined)
  const out = new Float32Array(4 * ids.length)
  for (let i = 0; i < ids.length; i++) {
    const k = ids[i]
    out[4 * i] = list[k]
    out[4 * i + 1] = list[k + 1]
    out[4 * i + 2] = list[k + 2]
    out[4 * i + 3] = list[k + 3]
  }
  return out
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
