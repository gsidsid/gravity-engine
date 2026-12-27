import { quads, spacing, type TileKey } from '../land/tile.ts'
import { grain, seating, unseat, type Seat, type Spot } from '../simulation/survey.ts'

// planet/field.rs appends the unrounded height, crest, site flag and three
// shape channels. A zero flag means this vertex is not available yet.
const extra = 13, flag = 9
const { half, rows, step } = seating
const side = quads + 3, count = side * side

export type Planted = Seat & { field?: Uint8Array }

export function splitPlanting(bytes: Uint8Array) {
  const size = 4 + grain
  const knots = bytes.byteLength / (size + extra)
  if (!Number.isInteger(knots)) throw Error('Incomplete planting rows')
  // Keep the ordinary 31-byte grid independent of the transient drawing
  // attributes. Only that original grid should be written to the shelf.
  return { ...unseat(bytes.slice(0, knots * size)), field: bytes.slice(knots * size) }
}

export function copyField(next: Planted, to: number, source: Planted, from: number, count: number) {
  if (!source.field) {
    next.field?.fill(0, extra * to, extra * (to + count))
    return
  }
  next.field ??= new Uint8Array(extra * next.heights.length)
  next.field.set(source.field.subarray(from * extra, (from + count) * extra), to * extra)
}

/** Draw requests never wait for the plants. Copy the intersection only,
 * including the ring of samples used to compute the seam normals. The
 * worker evaluates every missing knot from the same immutable chart. */
export function plantingAt(seat: Planted, at: Spot | undefined, tile: TileKey) {
  const { field, cover } = seat
  if (!field || spacing(tile.level) !== step ||
    field.length !== extra * rows * rows || cover.length !== grain * rows * rows) return
  const left = tile.x * quads - 1 + half - (at?.[0] ?? 0) / step
  const top = tile.z * quads - 1 + half - (at?.[1] ?? 0) / step
  if (!Number.isInteger(left) || !Number.isInteger(top)) return
  const x = Math.max(0, -left), z = Math.max(0, -top)
  const width = Math.min(side, rows - left) - x
  const end = Math.min(side, rows - top)
  if (width <= 0 || end <= z) return
  let result: Uint8Array<ArrayBuffer> | undefined
  for (let row = z; row < end; row++) {
    const start = (top + row) * rows + left + x
    const to = row * side + x
    if (!result) {
      let i = 0
      while (i < width && !field[extra * (start + i) + flag]) i++
      if (i === width) continue
      result = new Uint8Array(count * (grain + extra))
    }
    result.set(cover.subarray(grain * start, grain * (start + width)), grain * to)
    result.set(field.subarray(extra * start, extra * (start + width)), grain * count + extra * to)
  }
  return result
}
