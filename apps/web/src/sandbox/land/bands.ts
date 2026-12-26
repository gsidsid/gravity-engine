import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import { quads, tileIndices } from './tile.ts'

// Lay out both axes and both diagonals in the geometry's own index buffer. Each draw
// uses one contiguous range, with no extra VAO or rebind. Only buffers
// created here can be clipped. An excavated grid keeps its own topology.
const band = (center: number) => Math.round(center / 4)
const grid = tileIndices()
const bins = band(2 * quads) + 2
const order = Array.from({ length: 4 }, () => new Uint8Array(grid.length / 6))
for (let k = 0; k < grid.length; k += 6) {
  // Corners 0 and 2 of the grid and skirt quads are on the grid.
  const v = Math.min(grid[k], grid[k + 2])
  const x = Math.min(v % (quads + 1), quads - 1)
  const z = Math.min(Math.floor(v / (quads + 1)), quads - 1)
  order[0][k / 6] = band(x + z + 1)
  order[1][k / 6] = band(x - z + quads)
  order[2][k / 6] = band(2 * x + 1)
  order[3][k / 6] = band(2 * z + 1)
}

const cuts = new WeakMap<DataBuffer, Uint32Array[]>()
export function banded(buffer: DataBuffer | null) {
  return !!buffer && cuts.has(buffer)
}

/** The subdivisions of each cell still lie entirely inside that cell.
 * Keep them together with their parent, independent of height. */
export function groundIndex(engine: AbstractEngine, source = grid, lengths?: Uint8Array) {
  const count = source.length
  const ordered = new Uint16Array(order.length * count)
  const offsets = order.map(() => new Uint32Array(bins))
  for (let d = 0; d < order.length; d++) {
    const first = offsets[d],
      rank = order[d]
    for (let k = 0; k < rank.length; k++) first[rank[k]] += lengths?.[k] ?? 6
    for (let i = 1; i < first.length; i++) first[i] += first[i - 1]
    let at = count
    for (let k = rank.length - 1; k >= 0; k--) {
      const n = lengths?.[k] ?? 6
      at -= n
      const start = d * count + (first[rank[k]] -= n)
      for (let i = 0; i < n; i++) ordered[start + i] = source[at + i]
    }
  }
  const buffer = engine.createIndexBuffer(ordered)
  cuts.set(buffer, offsets)
  return buffer
}

/** For each ordering, the lowest and highest projected coordinate
 * permitted by all four frustum sides. Each cell has radius one in
 * cell coordinates. Round outward within a band, including skirts. */
type Range = { indexStart: number; indexCount: number }
export function drawRange(buffer: DataBuffer | null, out: Range, limits: Float64Array) {
  const offsets = buffer && cuts.get(buffer)
  if (!offsets) return false
  const full = out.indexCount
  let count = full
  let start = 0
  for (let d = 0; d < offsets.length; d++) {
    const lo = limits[d * 2],
      hi = limits[d * 2 + 1]
    if (lo === 0 && hi === 2) continue
    const first = lo === 0 ? 0 : offsets[d][band(Math.max(0, Math.ceil(lo * quads) - 1))]
    const end = hi === 2 ? full : offsets[d][band(Math.min(2 * quads, Math.floor(hi * quads) + 1)) + 1]
    if (end - first < count) {
      count = Math.max(end - first, 0)
      start = d * full + first
    }
  }
  if (count === full) return false
  out.indexStart = start
  out.indexCount = count
  return true
}
