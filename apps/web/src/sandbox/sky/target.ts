import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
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

/** A distant camera can need three new pipelines on the same frame. Run
 * one ray of each with its normal bindings, without creating history,
 * advancing the sample sequence or publishing a texture to the camera. */
export function skyTrial(
  scene: Scene, engine: WebGPUEngine, quad: EffectRenderer, wrapper: EffectWrapper,
  target: (w: number, h: number) => RenderTargetWrapper, layout?: number[],
) {
  let submitted = false
  return (camera: Camera, set: (effect: Effect) => void) => {
    if (submitted) return true
    if (!wrapper.effect.isReady()) return false
    const sample = target(1, 1)
    try {
      drawSkyPass(engine, scene, camera, quad, () => {
        engine.bindFramebuffer(sample)
        if (layout) engine.bindAttachments(layout)
        quad.setViewport()
        quad.applyEffectWrapper(wrapper)
        set(wrapper.effect)
        const view = camera.getViewMatrix().getRotationMatrix()
        wrapper.effect.setMatrix('fromScreen', view.multiply(camera.getProjectionMatrix()).invert())
        quad.draw()
      })
      return submitted = true
    } finally {
      sample.dispose()
    }
  }
}
