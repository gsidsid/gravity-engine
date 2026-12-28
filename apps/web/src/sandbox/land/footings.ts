import { contactWater, type PoolTile } from '../renderer/contactWater'
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture'
import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import { axisColumn, axisWidth, type surveyAxis, below, chart, contactAtlas, corner, insetColumn, insets, insetStride, insetWidth, slotting, width, type Shown } from './footing'
import { quads, surveyLevel } from './tile'

/** A tile with its heights, row by row. */
export type Drawn = PoolTile & { heights: Float32Array; source?: [number, number] }
export type Footings = ReturnType<typeof footings>
/** The heights that plants and stones stand on, 12 MB on the graphics card. */
export function footings(scene: Scene, port = false, axis?: ReturnType<typeof surveyAxis>) {
  const span = 2 << surveyLevel(port)
  const engine = scene.getEngine() as Engine
  const texture = RawTexture.CreateRTexture(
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
  const held = slotting<Drawn>()
  const side = quads + 1
  const column = new Float32Array(side)
  const map = new Float32Array(span * span)
  const fine = insets(span)
  const atlas = contactAtlas(map, fine)
  let complete = false
  const write = (data: Float32Array, x: number, y: number, w: number, h = w) =>
    engine.updateTextureData(texture.getInternalTexture()!, data, x, y, w, h)
  const water = contactWater(write)
  function upload(tile: Drawn, slot: number) {
    const at = corner(slot)
    write(tile.heights, ...at, side)
    atlas.update(slot, tile)
    return at
  }
  const restoreAxis = () => {
    water.restore()
    if (axis) write(axis.values, axisColumn, below, axisWidth, axis.values.length / axisWidth)
  }
  restoreAxis()
  write(map, 0, below, span)
  return {
    texture,
    axis,
    restoreAxis,
    placeWater: water.place,
    contactRange: (x: number, z: number) => complete ? atlas.range(x, z) : undefined,
    release(tile: Drawn) {
      const slot = held.of.get(tile)
      if (slot !== undefined) atlas.update(slot)
      if (tile.source && tile.level >= 0) {
        const x = (tile.x << tile.level) + span / 2, z = (tile.z << tile.level) + span / 2
        // Releasing a live slot (including context loss) requires a full
        // rewrite even if the new allocator returns exactly the same codes.
        if (map[z * span + x] === 1 + (slot ?? -1) + tile.level * 1024) complete = false
      }
      held.release(tile)
      tile.source = undefined
    },
    /** A moving tile keeps its slot. On a sparse step the spring supplies
     * every vertex that can move, in increasing row-major order. */
    refresh(tile: Drawn, sparse?: Uint16Array) {
      const slot = held.of.get(tile)
      if (slot === undefined || sparse?.length === 0) return
      // A changed edge can contain the extreme height for a cube face.
      atlas.update(slot, tile)
      const [x, y] = corner(slot)
      if (!sparse) return write(tile.heights, x, y, side)
      const first = Math.floor(sparse[0] / side)
      const end = Math.floor(sparse[sparse.length - 1] / side) + 1
      // A north or south seam is already contiguous. For a tall vertical
      // seam pack the one column, leaving WebGL's unpack state alone.
      if (end - first > side / 2) {
        const i = sparse[0] % side
        let k = 1
        while (k < sparse.length && sparse[k] % side === i) k++
        if (k === sparse.length) {
          for (let j = first; j < end; j++) column[j - first] = tile.heights[j * side + i]
          return write(column.subarray(0, end - first), x + i, y + first, 1, end - first)
        }
      }
      if (!first && end === side) return write(tile.heights, x, y, side)
      write(tile.heights.subarray(first * side, end * side), x, y + first, side, end - first)
    },
    /** Says which tiles are drawn from now on. */
    show(tiles: readonly Drawn[]) {
      water.show(tiles)
      for (const t of held.take(tiles)) t.source = upload(t, held.of.get(t)!)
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
