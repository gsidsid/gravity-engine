import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture'
import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import { below, chart, corner, height, slotting, span, width } from './footing'
import { quads, type TileKey } from './tile'

/** A tile with its heights, row by row. */
export type Drawn = TileKey & { heights: Float32Array }
export type Footings = ReturnType<typeof footings>
/** The heights that plants and stones stand on, 12 MB on the graphics card. */
export function footings(scene: Scene) {
  const engine = scene.getEngine() as Engine
  const texture = RawTexture.CreateRTexture(
    null as never,
    width,
    height,
    scene,
    false,
    false,
    Texture.NEAREST_SAMPLINGMODE,
    Constants.TEXTURETYPE_FLOAT,
  )
  texture.name = 'Basin • drawn ground'
  const held = slotting<Drawn>()
  const side = quads + 1
  const map = new Float32Array(span * span)
  const write = (data: Float32Array, x: number, y: number, n: number) =>
    engine.updateTextureData(texture.getInternalTexture()!, data, x, y, n, n)
  write(map, 0, below, span)
  return {
    texture,
    release: (tile: object) => held.release(tile as Drawn),
    /** A moving tile keeps its slot. Its neighbours and chart are unchanged. */
    refresh(tile: Drawn) {
      const slot = held.of.get(tile)
      if (slot !== undefined) write(tile.heights, ...corner(slot), side)
    },
    /** Says which tiles are drawn from now on. */
    show(tiles: readonly Drawn[]) {
      for (const t of held.take(tiles)) write(t.heights, ...corner(held.of.get(t)!), side)
      const shown = tiles.map((t) => ({ level: t.level, x: t.x, z: t.z, slot: held.of.get(t) ?? -1 }))
      write(chart(shown, map), 0, below, span)
    },
  }
}
