import { gpu } from '../../gpu/device.ts'
import type { WebGPUHardwareTexture } from '@babylonjs/core/Engines/WebGPU/webgpuHardwareTexture.js'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { Scene } from '@babylonjs/core/scene'
import { rockCache, type Tile } from '../genesis/rockcache.ts'
import type { Seen } from '../genesis/patches.ts'
import { known, plain, type Air } from '../genesis/skin.ts'
import { row } from './rubble.ts'
import { sharedSurvey } from './shared.ts'

/** The rocks of a place, and what the climate does to them. */
export type Rocks = { names: string[]; air: Air }

/** Stones narrower than this on screen look right from the colour of their
 * corners alone. */
const narrow = 40
/** Ice towers have no rock face. seracs.rs gives them this number. */
const ice = 4

/** The camera in the frame of stone `k`, and its distance from the middle. */
export function facingStone(stones: Float32Array, k: number, eye: readonly number[]) {
  const s = k * row
  const [x, y, z] = [0, 1, 2].map((a) => eye[a] - stones[s + a])
  // The other way round, so the vector part changes sign.
  const [a, b, c, w] = [-stones[s + 4], -stones[s + 5], -stones[s + 6], stones[s + 7]]
  const u = b * z - c * y + w * x,
    v = c * x - a * z + w * y,
    t = a * y - b * x + w * z
  return {
    far: Math.hypot(x, y, z),
    eye: [x + 2 * (b * t - c * v), y + 2 * (c * u - a * t), z + 2 * (a * v - b * u)] as const,
  }
}

/** Keeps the shared texture of rock faces for tiles of loose stones. */
// The shared worker descriptor includes mineral families and climate.
// Keep tile IDs and GPU patch tables distinct across both windows.
const acquireFaces = sharedSurvey((scene: Scene, rocks: Rocks, seed: number) => {
  const engine = gpu(scene.getEngine())
  const cache = rockCache(engine, {
    rocks: rocks.names.map((name) => ({ make: known[name] ?? plain, air: rocks.air })),
    seed,
  })
  // The cache owns the native textures and their single, non-mipped levels.
  // Sampling the sRGB tone view already returns linear-light values.
  const wrap = (texture: GPUTexture, mode: number) => {
    const internal = engine.wrapWebGPUTexture(texture, false)
    // Babylon wraps an external texture without creating a sampling view.
    const hardware = internal._hardwareTexture as WebGPUHardwareTexture
    hardware.createView()
    internal.format = Constants.TEXTUREFORMAT_RGBA
    internal.type = texture.format === 'rgba32float' ? Constants.TEXTURETYPE_FLOAT : Constants.TEXTURETYPE_UNSIGNED_BYTE
    internal.samplingMode = mode
    const result = new BaseTexture(scene, internal)
    result.gammaSpace = false
    result.wrapU = result.wrapV = Texture.CLAMP_ADDRESSMODE
    return result
  }
  const tone = wrap(cache.tone, Constants.TEXTURE_BILINEAR_SAMPLINGMODE),
    form = wrap(cache.form, Constants.TEXTURE_BILINEAR_SAMPLINGMODE)
  let last = 0
  const raw = (b: DataBuffer) => b.underlyingResource as GPUBuffer
  return {
    tone,
    form,
    rehearse: cache.rehearse,
    /** `rows` is the table on the graphics card, `stones` the same numbers. */
    add(
      stones: Float32Array,
      ranges: Uint32Array,
      vertices: DataBuffer,
      indices: DataBuffer,
      rows: BaseTexture,
    ) {
      const id = ++last,
        count = stones.length / row
      const list: Tile['stones'] = Array.from({ length: count }, (_, k) => ({
        first: ranges[2 * k],
        count: ranges[2 * k + 1],
        rock: stones[k * row + 10],
        box: [stones[k * row + 20], stones[k * row + 21], stones[k * row + 22]],
      }))
      const patches = cache.add(id, {
        vertices: raw(vertices),
        indices: raw(indices),
        indexFormat: indices.is32Bits ? 'uint32' : 'uint16',
        table: rows.getInternalTexture()!._hardwareTexture!.underlyingResource as GPUTexture,
        stones: list,
      })
      const texture = wrap(patches, Constants.TEXTURE_NEAREST_SAMPLINGMODE)
      return {
        id,
        texture,
        /** Stones of this tile that are in view and wide enough. `eye` from the
         * origin of the tile, `gap` the least distance to the tile, `inside`
         * tells whether a ball from that origin is in view. */
        look(
          eye: readonly number[],
          gap: number,
          pixel: number,
          inside: (x: number, y: number, z: number, half: number) => boolean,
          out: Seen[],
        ) {
          for (let k = 0; k < count; k++) {
            // The widest come first.
            const width = stones[k * row + 11]
            if (width < narrow * pixel * gap) break
            if (stones[k * row + 10] === ice) continue
            const s = k * row
            if (!list[k].count || !inside(stones[s], stones[s + 1], stones[s + 2], width)) continue
            const at = facingStone(stones, k, eye),
              pixels = (2 * stones[k * row + 3]) / (pixel * Math.max(at.far, 0.1))
            if (pixels > narrow) out.push({ tile: id, stone: k, pixels, eye: at.eye })
          }
        },
        drop() {
          cache.drop(id)
          texture.dispose()
        },
      }
    },
    /** Draw a share of the faces that are missing. */
    frame(seen: readonly Seen[]) {
      return cache.frame(seen)
    },
    dispose() {
      cache.dispose()
      tone.dispose()
      form.dispose()
    },
  }
})

export function createFaces(scene: Scene, rocks: Rocks, seed: number) {
  const {value,release}=acquireFaces(scene,rocks,seed)
  return {...value,dispose:release}
}
export type Faces = ReturnType<typeof createFaces>
