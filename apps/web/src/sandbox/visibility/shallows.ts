import { quads, skirt } from '../land/tile.ts'
import { belowCoast, type HighCoast, type Offshore } from './coast.ts'

const across = 4
const cells = quads / across
const side = quads + 1
type Point = { x: number; y: number; z: number }

/** Each bit is one sixteenth of the tile. Read the actual drawn heights,
 * including border stitching and partially completed handoffs. Never
 * interpolate across a strip marked unknown or outside the live atlas. */
export function deepSections(
  heights: Float32Array, x: number, z: number, size: number, eye: Point, coast: HighCoast, offshore: Offshore,
) {
  const pass = coast.band
  if (!pass || heights.length !== side * side || !(size > 0)) return 0
  const width = size / across
  const a = { x, z }, b = { x, z, y: 0 }
  const bounds = { boundingBox: { minimumWorld: a, maximumWorld: b } }
  const level = coast.ceiling + 10
  let mask = 0
  for (let j = 0; j < across; j++) {
    a.z = z + j * width
    b.z = a.z + width
    columns: for (let i = 0; i < across; i++) {
      a.x = x + i * width
      b.x = a.x + width
      let low = Infinity, high = -Infinity
      // Include both knots on every edge shared with another section.
      const start = cells * (j * side + i)
      for (let row = start; row <= start + cells * side; row += side) {
        for (let k = row; k <= row + cells; k++) {
          const y = heights[k]
          if (!(y < coast.ceiling)) continue columns
          if (y < low) low = y
          if (y > high) high = y
        }
      }
      pass.peak = high
      b.y = coast.surface + high - level
      // The edge skirt may be well below even the deepest interior knot.
      const edge = !i || !j || i === across - 1 || j === across - 1
      const depth = level - low + (edge ? skirt * size / quads : 0)
      if (belowCoast(bounds, eye, coast, depth, offshore)) mask |= 1 << (j * across + i)
    }
  }
  return mask
}

// Both diagonals and the ordinary tile index stream store pairs of
// triangles. The first and third indices identify the physical cell,
// including its skirt at the outer edge.
export function sectionBits(source: Uint16Array) {
  const bits = new Uint16Array(source.length / 6)
  for (let k = 0; k < source.length; k += 6) {
    const v = Math.min(source[k], source[k + 2])
    const i = Math.min(quads - 1, v % side), j = Math.min(quads - 1, Math.floor(v / side))
    bits[k / 6] = 1 << (across * Math.floor(j / cells) + Math.floor(i / cells))
  }
  return bits
}

/** Keep the exact order, winding and original diagonal of every retained
 * cell, so a depth tie or a shared edge resolves the same way. */
export function compact(
  output: Uint16Array, at: number, source: Uint16Array, bits: Uint16Array,
  first: number, count: number, mask: number,
) {
  let head = at
  for (let k = first; k < first + count; k += 6) {
    if (bits[k / 6] & mask) continue
    output[head++] = source[k]
    output[head++] = source[k + 1]
    output[head++] = source[k + 2]
    output[head++] = source[k + 3]
    output[head++] = source[k + 4]
    output[head++] = source[k + 5]
  }
  return head - at
}
