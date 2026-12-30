import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'

// WebGPUEngine.createVertexBuffer accepts a byte capacity, but Babylon 9.40
// first converts it into a zero-filled CPU array and uploads that array.
// Pass capacity directly to the same native allocator. Keep all three usage
// flags and Babylon's reference counting, release queue and 4-byte alignment.
// WebGPU itself guarantees zero initialization before a first read.
export function reserveVertices(engine: WebGPUEngine, bytes: number, label?: string) {
  return engine._bufferManager.createBuffer(
    bytes, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST | GPUBufferUsage.STORAGE, label,
  )
}
