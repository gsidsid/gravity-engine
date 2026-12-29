import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { EffectRenderer } from '@babylonjs/core/Materials/effectRenderer'
import type { Scene } from '@babylonjs/core/scene'

/** Sky passes run between camera target setup and the first opaque draw.
 * Restore the full attachment layout and viewport even when a binding fails. */
export function drawSkyPass(engine: WebGPUEngine, scene: Scene, camera: Camera, quad: EffectRenderer, draw: () => void) {
  const target = engine._currentRenderTarget
  const layout = engine._mrtAttachments
  const viewport = engine.currentViewport ?? camera.viewport
  quad.saveStates()
  try {
    draw()
  } finally {
    quad.restoreStates()
    if (target) {
      engine.bindFramebuffer(target)
      if (target.isMulti) engine.bindAttachments(layout)
    } else engine.restoreDefaultFramebuffer()
    engine.setViewport(viewport)
    scene.resetCachedMaterial()
  }
}
