import { contactWater, type PoolTile } from '../renderer/contactWater'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import { across, axisColumn, axisWidth, type surveyAxis, below, chart, corner, insetColumn, insets, insetStride, insetWidth, slots, slotting, width, type Shown } from './footing'
import { quads, surveyLevel } from './tile'
import { heightSprings } from './springs.ts'
import type { Spring } from './morph.ts'

/** A tile with its heights, row by row. */
export type Drawn = PoolTile & { heights: Float32Array; source?: [number, number]; spring?: Spring }
export type Footings = ReturnType<typeof footings>
/** The heights that plants and stones stand on, 12 MB on the graphics card. */
export function footings(scene: Scene, port = false, axis?: ReturnType<typeof surveyAxis>, animated = false) {
  const span = 2 << surveyLevel(port)
  const engine = scene.getEngine() as WebGPUEngine
  const create = animated ? RawTexture.CreateRStorageTexture : RawTexture.CreateRTexture
  const texture = create(
    null as never,
    width,
    below + span,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
    Constants.TEXTURETYPE_FLOAT,
  )
  texture.name = 'Basin • drawn ground'
  const springs = animated ? heightSprings(scene, engine, texture) : undefined
  const held = slotting<Drawn>()
  const side = quads + 1
  const column = new Float32Array(side)
  const map = new Float32Array(span * span)
  const fine = insets(span)
  let complete = false
  const write = (data: Float32Array, x: number, y: number, w: number, h = w) =>
    engine.updateTextureData(texture.getInternalTexture()!, data, x, y, w, h)
  // Adjacent complete tiles can share one texture transfer. Keep the spring
  // and the slot allocator synchronous, with at most one tile row of scratch.
  const pending = new Array<Float32Array | undefined>(slots)
  let firstSlot = slots, after = 0, scratch: Float32Array | undefined
  function queue(slot: number, data: Float32Array) {
    pending[slot] = data
    firstSlot = Math.min(firstSlot, slot)
    after = Math.max(after, slot + 1)
  }
  function finishHeights() {
    if (!after) return
    try {
      for (let start = firstSlot; start < after;) {
        const first = pending[start]
        if (!first) { start++; continue }
        const [x, y] = corner(start)
        let end = start + 1
        while (end < after && end % across && pending[end]) end++
        if (end === start + 1) write(first, x, y, side)
        else {
          const stride = (end - start) * side
          const pixels = scratch ??= new Float32Array(width * side)
          for (let slot = start; slot < end; slot++) {
            const tile = pending[slot]!
            let source = 0
            for (let j = 0, offset = (slot - start) * side; j < side; j++, offset += stride)
              for (let i = 0; i < side; i++) pixels[offset + i] = tile[source++]
          }
          write(pixels.subarray(0, stride * side), x, y, stride, side)
        }
        start = end
      }
    } finally {
      pending.fill(undefined, firstSlot, after)
      firstSlot = slots
      after = 0
    }
  }
  const water = contactWater(write)
  const restoreAxis = () => {
    water.restore()
    if (axis) write(axis.values, axisColumn, below, axisWidth, axis.values.length / axisWidth)
  }
  restoreAxis()
  write(map, 0, below, span)
  return {
    texture,
    animated,
    axis,
    restoreAxis,
    finishHeights,
    placeWater: water.place,
    hasPool: water.hasPool,
    liquidAt: water.liquidAt,
    release(tile: Drawn) {
      const slot = held.of.get(tile)
      if (slot !== undefined) {
        pending[slot] = undefined
        springs?.cancel(slot)
      }
      if (tile.source && tile.level >= 0) {
        const x = (tile.x << tile.level) + span / 2, z = (tile.z << tile.level) + span / 2
        // Releasing a live slot (including context loss) requires a full
        // rewrite even if the new allocator returns exactly the same codes.
        if (map[z * span + x] === 1 + (held.of.get(tile) ?? -1) + tile.level * 1024) complete = false
      }
      held.release(tile)
      tile.source = undefined
    },
    /** A moving tile keeps its slot. On a sparse step the spring supplies
     * every vertex that can move, in increasing row-major order. */
    refresh(tile: Drawn, sparse?: Uint16Array, group = false) {
      const slot = held.of.get(tile)
      if (slot === undefined) return
      if (springs?.schedule(slot, tile.spring)) {
        pending[slot] = undefined
        return
      }
      if (group && (!sparse || pending[slot])) return queue(slot, tile.heights)
      if (!group && after) finishHeights()
      const [x, y] = corner(slot)
      if (!sparse) return write(tile.heights, x, y, side)
      if (!sparse.length) return
      const first = Math.floor(sparse[0] / side)
      const end = Math.floor(sparse[sparse.length - 1] / side) + 1
      // A north or south seam is already contiguous. For a tall vertical
      // seam pack the one column, so each row is contiguous.
      if (end - first > side / 2) {
        const i = sparse[0] % side
        let k = 1
        while (k < sparse.length && sparse[k] % side === i) k++
        if (k === sparse.length) {
          for (let j = first; j < end; j++) column[j - first] = tile.heights[j * side + i]
          return write(column.subarray(0, end - first), x + i, y + first, 1, end - first)
        }
      }
      if (!first && end === side) return group ? queue(slot, tile.heights) : write(tile.heights, x, y, side)
      write(tile.heights.subarray(first * side, end * side), x, y + first, side, end - first)
    },
    /** Says which tiles are drawn from now on. */
    show(tiles: readonly Drawn[]) {
      water.show(tiles)
      for (const t of held.take(tiles)) {
        const slot = held.of.get(t)!
        t.source = corner(slot)
        if (!springs?.schedule(slot, t.spring)) queue(slot, t.heights)
      }
      finishHeights()
      // A complete dyadic cover assigns one level and slot to every cell.
      // The first cell identifies its entire aligned square. Only changed
      // squares need relabelling. Upload their enclosing rows directly
      // from the retained map, without copying a 1 MiB port chart.
      const changed: Shown[] = []
      fine.parents.clear()
      let first = span, end = 0, area = 0
      for (const t of tiles) {
        const slot = held.of.get(t)
        if (slot === undefined) {
          t.source = undefined
          continue
        }
        if (t.level < 0) {
          fine.add(t, slot)
          area += 4 ** t.level
          continue
        }
        const size = 1 << t.level, x = t.x * size + span / 2, z = t.z * size + span / 2
        area += size * size
        if (!complete || map[z * span + x] === 1 + slot + t.level * 1024) continue
        changed.push({ level: t.level, x: t.x, z: t.z, slot })
        first = Math.min(first, z)
        end = Math.max(end, z + size)
      }
      if (!complete || area !== map.length) {
        const shown = tiles.map(t => ({ level: t.level, x: t.x, z: t.z, slot: held.of.get(t) ?? -1 }))
        chart(shown, map)
        first = 0
        end = span
        complete = area === map.length
      } else if (changed.length) chart(changed, map, false)
      if (fine.parents.size) {
        for (const [key, table] of fine.parents) {
          if (map[key] === -1 - table) continue
          map[key] = -1 - table
          const z = Math.floor(key / span)
          first = Math.min(first, z)
          end = Math.max(end, z + 1)
        }
        const rows = Math.ceil(fine.parents.size / insetStride)
        write(fine.labels.subarray(0, rows * insetWidth), insetColumn, below, insetWidth, rows)
      }
      if (first < end) write(map.subarray(first * span, end * span), 0, below + first, span, end - first)
    },
  }
}
