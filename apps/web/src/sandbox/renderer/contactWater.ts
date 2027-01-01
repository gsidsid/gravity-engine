import { triangle } from '../land/field.ts'
import { below, insetColumn, insetStride, slots } from '../land/footing.ts'
import { finest, quads, spacing, type TileKey } from '../land/tile.ts'

export type PoolTile = TileKey & { shape?: Uint8Array; climate?: Uint8Array }
type Write = (values: Float32Array, x: number, z: number, width: number, height: number) => void

// The inset tables occupy the first 13 rows. Use a spare part of the
// existing height texture. No extra sampler, allocation or survey job.
export const header = below + Math.ceil(slots / insetStride)
const side = quads + 1
const width = spacing(finest) * quads
// A 256 m contact patch can straddle at most three 128 m tiles per axis.
const span = 3, count = span * span

/** The same depth byte as the underlying mountain mesh, from its current
 * 2, 4 or 8 m triangles. The contact grid itself is nonuniform. Resampling
 * at its vertices would still cut straight edges through winding shorelines. */
export function contactWater(write: Write) {
  const pages = new Float32Array(count)
  const depths = new Float32Array(side * side)
  const loaded: (Uint8Array | undefined)[] = new Array(count)
  const next: (PoolTile | undefined)[] = new Array(count)
  let shown: readonly PoolTile[] = []
  let west = NaN, north = NaN
  let dirty = true, wetCells = 0

  function draw() {
    if (!Number.isFinite(west)) return
    next.fill(undefined)
    for (const t of shown) {
      if (!t.shape || t.level < finest || t.level > 0) continue
      const size = 1 << (t.level - finest)
      const x = t.x * size - west, z = t.z * size - north
      if (x >= span || z >= span || x + size <= 0 || z + size <= 0) continue
      for (let j = Math.max(0, z); j < Math.min(z + size, span); j++)
        for (let i = Math.max(0, x); i < Math.min(x + size, span); i++) next[i + j * span] = t
    }
    for (let i = 0; i < count; i++) {
      const tile = next[i], shape = tile?.shape
      if (loaded[i] === shape) {
        // Two levels may share a constant field but have different spacing.
        if (tile && pages[i] && pages[i] !== spacing(tile.level)) {
          pages[i] = spacing(tile.level)
          dirty = true
        }
        continue
      }
      loaded[i] = shape
      let step = 0
      wetCells &= ~(1 << i)
      if (tile && shape) {
        let highest = 0
        for (let k = 0; k < depths.length; k++) {
          const byte = shape[4 * k + 3]
          if (byte > highest) highest = byte
          depths[k] = byte * (2 / 255) - .5
        }
        // A damp bank still shades, but only depths over four
        // centimetres can start a spray calculation.
        if (highest > 68) wetCells |= 1 << i
        if (highest) {
          step = spacing(tile.level)
          write(depths, insetColumn + i * side, header + 1, side, side)
        }
      }
      if (pages[i] !== step) { pages[i] = step; dirty = true }
    }
    if (dirty) write(pages, insetColumn, header, count, 1)
    dirty = false
  }

  return {
    // Spray and scour can straddle the bank even when the centre of
    // the craft is over land. Read the same tile, cell diagonal and
    // temperature as the visible receiver, without a GPU readback.
    hasPool() { return wetCells !== 0 },
    liquidAt(x:number, z:number) {
      if (!wetCells) return 0
      const i = Math.floor(x / width) - west, j = Math.floor(z / width) - north
      if (!(i>=0 && i<span && j>=0 && j<span)) return 0
      const slot = i + j*span
      const t = next[slot], step = pages[slot]
      if (!t?.shape || !step) return 0
      const u = x/step - t.x*quads, v = z/step - t.z*quads
      const a = Math.min(quads-1,Math.floor(u)), b = Math.min(quads-1,Math.floor(v))
      const k = a + b*side
      const depth = triangle(t.shape,side,k,u-a,v-b,3)*(2/255)-.5
      if (depth<=.04 || !t.climate || triangle(t.climate,side,k,u-a,v-b,2)<=146) return 0
      return depth
    },
    place(x?: number, z?: number) {
      if (x === undefined || z === undefined) {
        west = north = NaN
        loaded.fill(undefined)
        pages.fill(0)
        wetCells = 0
        dirty = true
        return
      }
      const a = Math.floor(x / width), b = Math.floor(z / width)
      if (west === a && north === b) return
      west = a
      north = b
      draw()
    },
    show(tiles: readonly PoolTile[]) {
      shown = tiles
      draw()
    },
    restore() {
      loaded.fill(undefined)
      pages.fill(0)
      dirty = true
      draw()
    },
  }
}
