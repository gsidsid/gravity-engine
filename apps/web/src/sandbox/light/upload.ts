import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'

/** Write a contiguous span in a CPU-backed RGBA32F table. For multiple
 * rows include their two partial ends, so there is only one transfer and
 * rows retain the source stride. A single row can be cropped exactly. */
export function writeTexels(map: RawTexture, data: Float32Array, first: number, count: number) {
  if (!count) return
  const texture = map.getInternalTexture()!
  const stride = texture.width
  const y = Math.floor(first / stride)
  const rows = Math.ceil((first + count) / stride) - y
  const start = rows === 1 ? first : y * stride
  const width = rows === 1 ? count : stride
  // The flight renderer checks its backend at startup. Geometry lifecycle
  // tests record the same typed updates on Babylon's headless engine.
  const engine = texture.getEngine() as WebGPUEngine
  engine.updateTextureData(texture, data.subarray(start * 4, (start + width * rows) * 4),
    start - y * stride, y, width, rows)
}
