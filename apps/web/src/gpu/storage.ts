import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import { WebGPUDataBuffer } from '@babylonjs/core/Meshes/WebGPU/webgpuDataBuffer.js'

/** Allocate without synthesizing or uploading an equally large zeroed
 * CPU array. Release with engine._releaseBuffer after the final encode. */
export function storage(engine: WebGPUEngine, label: string, bytes: number, usage = GPUBufferUsage.COPY_DST) {
  const buffer = new WebGPUDataBuffer(engine._device.createBuffer({
    label, size: bytes, usage: usage | GPUBufferUsage.STORAGE,
  }), bytes)
  buffer.engineId = engine.uniqueId
  buffer.references = 1
  return buffer
}
