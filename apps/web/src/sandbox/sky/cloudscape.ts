import type { Triple } from '../simulation/schema'
import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.multiRender.js'
import { gpu } from '../../gpu/device.ts'
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import { Matrix, type Vector3, type Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import { Effect } from '@babylonjs/core/Materials/effect'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { cloudHistory, historyVertex, planetHistory, skyLayer } from './history.wgsl.ts'
import type { Scene } from '@babylonjs/core/scene'
import { drawSkyPass, skyTrial } from './target.ts'
import { cloudBlock, cloudContinuity, cloudGrid, cloudTurns } from './handoff.ts'

export { createCloudscape, type Cloudscape } from './noise.ts'

export const cloudUniforms = [
  'cloudBody',
  'cloudStyle',
  'cloudLook',
  'cloudLean',
  'cloudKind',
  'cloudMiddle',
  'cloudCell',
  'cloudBend',
  'cloudSteps',
  'tick',
  'planetKm',
]
export const cloudSamplers = ['cloudBase', 'cloudFine', 'cloudMap']

/** What the drawn sky tells the light below it. */
export type CloudCover = {
  /** Local cloud rays join the material image before the native resolve. */
  raster?: { readonly width: number; readonly height: number }
  map: BaseTexture
  /** Base and top in km, share of the sky, evenness. */ body: Vector4
  /** Tall, span, bite, water. */ style: Vector4
  /** Rolls, anvil, veil, standing waves. */ kind: Vector4
  /** The lens in the chart that the wind moves, and its height, km. */ lens: Vector3
  /** The clouds as this frame's camera sees them, once they are drawn. */ view?: CloudView
  /** The middle of the planet from the lens, metres, and the height of the lens. */ planet?: Vector4
  /** East, up and south expressed in the spinning planet's frame. */
  axes?: readonly [Triple, Triple, Triple]
  /** The planet with its air and clouds, where it takes over from the drawn ground:
   * from the first of these distances, and alone beyond the second, km. */ land?: {
    camera: Camera
    light: BaseTexture
    toScreen: Matrix
    reach: readonly [number, number]
    /** How much of that counts already. */ amount: number
  }
}
export type CloudView = {
  camera: Camera
  /** Light, and the share of what lies behind that comes through. */ light: BaseTexture
  /** Mean distance in km, times the share that the cloud covers. In green what the
   * high ice covers, and in blue the weighted distance to the cloud front. */ away: BaseTexture
  /** World directions to the picture. */ toScreen: Matrix
}
const covers = new WeakMap<Scene, CloudCover>()
export const cloudCoverOf = (scene: Scene) => covers.get(scene)
export const setCloudCover = (scene: Scene, cover: CloudCover) => covers.set(scene, cover)

/** Where the lens is among its clouds: `axes` are those of the clouds as directions
 * of the picture, `lens` a place along them in the unit of the distances. */
export type CloudPlace = { axes?: readonly (readonly number[])[]; lens: readonly number[]; arriving?: boolean; clear?: boolean }

/** Golden steps along the rays, spread evenly over the frames in which a point is
 * new, and those of its neighbours between them. */
export const paced = (count: number, all = cloudBlock * cloudBlock) => Math.floor(count / all) + (count % all) / all / 0.61803399

// Each layer carries its own history. The local and orbital cloud passes
// share a reconstruction program while the terrain uses a four-phase grid.
export function createCloudPicture(
  scene: Scene,
  fragmentShader: string,
  uniforms: string[],
  samplers: string[],
  layer: keyof typeof skyLayer,
) {
  const veiled = layer === 'local'
  const name = veiled ? 'cloud picture' : layer === 'planet' ? 'planet picture' : 'orbital banks'
  const block = layer === 'planet' ? 2 : cloudBlock
  const turns = cloudTurns(block)
  const engine = gpu(scene.getEngine())
  const attachments = engine.buildTextureLayout([true, true])
  const quad = new EffectRenderer(engine)
  const wrapper = new EffectWrapper({
    engine,
    name,
    fragmentShader,
    shaderLanguage: ShaderLanguage.WGSL,
    uniformNames: [...uniforms, 'fromScreen'],
    samplerNames: samplers,
    useShaderStore: false,
  })
  const surface = layer === 'planet'
  const history = surface ? 'gravityPlanetHistory' : 'gravityCloudHistory'
  Effect.RegisterShader(history, surface ? planetHistory : cloudHistory, historyVertex, ShaderLanguage.WGSL)
  const keeper = new EffectWrapper({
    engine,
    name: `${name}, kept`,
    fragmentShader: history,
    vertexShader: history,
    shaderLanguage: ShaderLanguage.WGSL,
    uniformNames: ['fromScreen', 'before', 'turned', 'went', 'turn', 'known', 'layer', 'continuity'],
    samplerNames: ['newLight', 'newBeside', 'oldLight', 'oldBeside'],
    useShaderStore: true,
  })
  let part: RenderTargetWrapper | undefined,
    whole: RenderTargetWrapper[] = [],
    count = 0,
    drawn = 0,
    seen: { camera: Camera; frame: number; place: CloudPlace } | undefined
  const [texture, away] = ['Clouds', 'Distance of the clouds'].map((name) => {
    const map = new BaseTexture(scene)
    map.name = name
    map.wrapU = map.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
    return map
  })
  const toScreen = new Matrix(),
    fromScreen = new Matrix(),
    before = new Matrix(),
    aside = new Matrix(),
    turned = new Float32Array(9),
    went = [0, 0, 0],
    previous = new Float64Array(3)
  const target = (width: number, height: number) =>
    engine.createMultipleRenderTarget(
      { width, height },
      {
        generateDepthBuffer: false,
        generateMipMaps: false,
        textureCount: 2,
        types: [Constants.TEXTURETYPE_HALF_FLOAT, Constants.TEXTURETYPE_HALF_FLOAT],
        formats: [Constants.TEXTUREFORMAT_RGBA, Constants.TEXTUREFORMAT_RGBA],
        samplingModes: [Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURE_BILINEAR_SAMPLINGMODE],
        label: name,
      },
      false,
    )
  function release() {
    // The render targets own their attachments. Detach the two sampled
    // aliases before resizing or releasing the history pair.
    texture._texture = away._texture = null
    part?.dispose()
    for (const t of whole) t.dispose()
    part = undefined
    whole = []
    seen = undefined
  }
  const axis = (place: CloudPlace, i: number, k: number) => place.axes?.[i][k] ?? (i === k ? 1 : 0)
  return {
    texture,
    away,
    prepare: skyTrial(scene, engine, quad, wrapper, target, attachments),
    /** World directions to the picture, as it was drawn. */ toScreen,
    draw(camera: Camera, place: CloudPlace, set: (effect: Effect) => void) {
      if (!wrapper.effect.isReady() || !keeper.effect.isReady()) return false
      // Keep the 3x3 temporal sequence, including the last partial row
      // on odd cameras. Only the local layer feeds the reduced surface.
      // Orbital banks and the land chart keep independent histories.
      const grid = veiled && camera === scene.activeCamera ? cloudCoverOf(scene)?.raster : undefined
      const [w, h] = cloudGrid(grid?.width ?? engine.getRenderWidth(true),
        grid?.height ?? engine.getRenderHeight(true), block)
      if (part?.width !== w || part.height !== h) {
        release()
        part = target(w, h)
        whole = [0, 1].map(() => target(block * w, block * h))
      }
      const frame = scene.getFrameId()
      const old = seen?.camera === camera && frame - seen.frame <= 2 ? seen.place : undefined
      before.copyFrom(toScreen)
      camera.getViewMatrix().getRotationMatrixToRef(toScreen)
      toScreen.multiplyToRef(camera.getProjectionMatrix(), toScreen)
      const phase = count++
      // Keep the first clear picture for the return across the horizon.
      // Later clear frames advance the camera and phase but never swap
      // buffers. A different camera or a resize starts its own history.
      if (place.clear && old?.clear) {
        seen = { camera, frame, place }
        return false
      }
      const turn = turns[phase % turns.length],
        beside = phase % (2 * turns.length) < turns.length ? 0.5 : -0.5
      const m = toScreen.asArray()
      const nudge = turn.map((v, i) => block - 1 - 2 * v + (i ? -beside : beside))
      for (let i = 0; i < 16; i += 4)
        aside.setRowFromFloats(
          i / 4,
          m[i] + (nudge[0] * m[i + 3]) / (block * w),
          m[i + 1] + (nudge[1] * m[i + 3]) / (block * h),
          m[i + 2],
          m[i + 3],
        )
      aside.invertToRef(fromScreen)
      const sample = part, last = whole[1 - (drawn & 1)], next = whole[drawn & 1]
      const into = (to: RenderTargetWrapper, by: EffectWrapper) => {
        engine.bindFramebuffer(to)
        engine.bindAttachments(attachments)
        quad.setViewport()
        quad.applyEffectWrapper(by)
        return by.effect
      }
      // Publish the new history slot only after both stages have drawn.
      seen = undefined
      drawSkyPass(engine, scene, camera, quad, () => {
        let effect = into(sample, wrapper)
        set(effect)
        effect.setMatrix('fromScreen', fromScreen)
        quad.draw()
        effect = into(next, keeper)
        toScreen.invertToRef(fromScreen)
        effect.setMatrix('fromScreen', fromScreen).setMatrix('before', before)
        went.fill(0)
        if (old)
          for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
              let dot = 0
              for (let k = 0; k < 3; k++) dot += axis(old, k, i) * axis(place, k, j)
              turned[3 * j + i] = dot
            }
            for (let k = 0; k < 3; k++) went[i] += axis(old, k, i) * (place.lens[k] - old.lens[k])
          }
        effect.setMatrix3x3('turned', turned).setFloat3('went', went[0], went[1], went[2])
        // The first weather chart changes every pixel at once. Keep half
        // the previous colour at every phase while it arrives, or adjacent
        // rows carry different amounts of cloud for up to nine frames.
        const known = old && !place.clear ? (place.arriving ? 0.5 : 1) : 0
        effect.setInt2('turn', turn[0], turn[1]).setFloat('known', known).setInt('layer', skyLayer[layer])
        if (veiled && known === 1 && !old?.clear) {
          effect.setFloat('continuity', cloudContinuity(went, previous))
          previous.set(went)
        } else {
          effect.setFloat('continuity', 0)
          previous.fill(0)
        }
        effect._bindTexture('newLight', sample.textures![0])
        effect._bindTexture('newBeside', sample.textures![1])
        effect._bindTexture('oldLight', last.textures![0])
        effect._bindTexture('oldBeside', last.textures![1])
        quad.draw()
      })
      drawn++
      texture._texture = next.textures![0]
      away._texture = next.textures![1]
      seen = { camera, frame, place: { axes: place.axes?.map((a) => [...a]), lens: [...place.lens], clear: place.clear } }
      return true
    },
    dispose() {
      release()
      texture.dispose()
      away.dispose()
      wrapper.dispose()
      keeper.dispose()
      quad.dispose()
    },
  }
}
