import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import { Constants } from '@babylonjs/core/Engines/constants.js'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import type { PostProcess } from '@babylonjs/core/PostProcesses/postProcess'

type Size = { width: number; height: number }

// Babylon normally keeps every size of a post-process input for another
// 100 activations. With HDR and a live window resize that can be dozens
// of full-size images. Keep one input per active stage and a single scene
// target, even as the extractor takes over the first slot in the camera.
export function frameTargets(engine: AbstractEngine, format: number, size: Size) {
  function input(name: string, dimensions: Size, scene = false) {
    let target: RenderTargetWrapper | undefined
    let owner: PostProcess | undefined
    function detach() {
      owner?.restoreDefaultInputTexture()
      owner = undefined
    }
    function release() {
      detach()
      target?.dispose()
      target = undefined
    }
    function bind(pass?: PostProcess) {
      const { width, height } = dimensions
      if (!pass || target?.width !== width || target.height !== height) release()
      if (!pass) return
      if (!target) {
        target = engine.createRenderTargetTexture({ width, height }, {
          label: name, type: format, samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
          generateDepthBuffer: scene, generateMipMaps: false, generateStencilBuffer: false,
        })
        if (scene && engine.version >= 2 && engine.getCaps().depthTextureExtension) {
          target.createDepthStencilTexture(0, false, false, 1, Constants.TEXTUREFORMAT_DEPTH24)
        }
      }
      owner = pass
      pass.inputTexture = target
      // All intermediate draws cover the target and never discard.
      pass.autoClear = scene
    }
    return { bind, detach, release, get owner() { return owner }, get depth() { return target?.depthStencilTexture ?? null } }
  }
  const world = input('Flight colour and depth', size, true)
  const inputs = new Map<PostProcess, ReturnType<typeof input>>()
  return {
    register(pass: PostProcess, dimensions: Size) {
      inputs.set(pass, input(pass.name, dimensions))
    },
    prepare(passes: PostProcess[], extractor?: PostProcess) {
      const first = extractor ?? passes[0]
      if (world.owner !== first) world.detach()
      for (const [pass, buffer] of inputs) {
        buffer.bind(pass !== first && passes.includes(pass) ? pass : undefined)
      }
      // Bind this last so a colour stage becoming the head cannot clear
      // the scene assignment while releasing its old input.
      world.bind(first)
    },
    get depth() { return world.depth },
    dispose() {
      world.release()
      for (const buffer of inputs.values()) buffer.release()
      inputs.clear()
    },
  }
}
