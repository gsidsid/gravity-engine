import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'

type CameraDevice = Pick<WebGPUEngine, 'asynchronousPipelineCreation' | 'areAllEffectsReady' | 'frameId' |
  '_lastPipelineWaitFrameId'>

/** A mesh may announce a draw before Babylon suppresses it for a pending
 * pipeline. Check after rendering, including the following grouped frame.
 * The async flag has already been reset by then. */
export function cameraDrawsComplete(engine: Pick<CameraDevice, 'frameId' | '_lastPipelineWaitFrameId'>) {
  return engine._lastPipelineWaitFrameId < engine.frameId - 1
}

/**
 * Let the device compile the actual attachment, vertex and blend layouts
 * asynchronously while the opaque launch panel is up. Babylon keeps all
 * passes of a mesh together, including the frame immediately after it waits.
 * The first deliverable film must come from a subsequent complete draw.
 */
export function cameraReady(engine: CameraDevice) {
  return !engine.asynchronousPipelineCreation ||
    (cameraDrawsComplete(engine) && engine.areAllEffectsReady())
}

export function finishCamera(engine: CameraDevice) {
  const complete = cameraReady(engine)
  // One-shot captures and every frame visible to the pilot require all draws.
  engine.asynchronousPipelineCreation = false
  return complete
}
