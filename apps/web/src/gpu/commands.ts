import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'

/**
 * One queue, two points in the frame. Upload work always precedes all
 * views. Everything reading a draw, including a view published to another
 * camera, stays on the graphics timeline. Encoders rotate at submission,
 * which can happen several times between animation callbacks.
 */
export function afterDraws(engine: WebGPUEngine): GPUCommandEncoder {
  engine._endCurrentRenderPass()
  return engine._renderEncoder
}

export function compute(
  engine: WebGPUEngine, descriptor: GPUComputePassDescriptor, dispatch: (pass: GPUComputePassEncoder) => void,
  phase: 'graphics' | 'upload' = 'graphics',
) {
  const encoder = phase === 'upload' ? engine._uploadEncoder : afterDraws(engine)
  const pass = encoder.beginComputePass(descriptor)
  try {
    dispatch(pass)
  } finally {
    pass.end()
  }
}

// Uploads with two different values in one submission must never alias.
// An encoder is replaced by flushFramebuffer even for a partial frame.
export const submission = (engine: WebGPUEngine) => engine._submissionCount
