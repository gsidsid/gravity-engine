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
import { cloudHistory, historyVertex, skyLayer } from './history.wgsl.ts'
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
  map: BaseTexture
  /** Base and top in km, share of the sky, evenness. */ body: Vector4
  /** Tall, span, bite, water. */ style: Vector4
  /** Rolls, anvil, veil, standing waves. */ kind: Vector4
  /** The lens in the chart that the wind moves, and its height, km. */ lens: Vector3
  /** The clouds as this frame's camera sees them, once they are drawn. */ view?: CloudView
  /** The middle of the planet from the lens, metres, and the height of the lens. */ planet?: Vector4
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

/** What the second picture of the low sky says, in km and times the share `body`
 * that is covered: the mean distance of all cloud on a ray first, and third where
 * the first of it begins. A ray often passes a near cloud and then a far one, so
 * the mean alone says of neither where it is. */
export const cloudFace = `
// Where the cloud is that hides most, as seen from the lens.
float cloudFace(vec3 far,float body){
  float front=far.b/body;
  return max(.001,front+.7*min(max(0.,far.r/body-front),.3+.05*front));
}
// Share of the cloud on a ray that lies before something at a distance.
float cloudBefore(vec3 far,float body,float at){
  float front=far.b/body;
  return 1.-exp(-1.3*max(0.,at-front)/max(.04+.01*front,far.r/body-front));
}`

/** What of the picture of the clouds lies before something at a distance. */
export const cloudOnto = `
${cloudFace}
// The ice map holds the whole column, without a depth per strand. Clip
// it to the part traversed before the surface, using the same curved ray
// as iceOver. The nearest point to the planet bounds a grazing ray.
float iceBefore(float eye,float up,float at){
  float turn=-up*planetKm,t=min(at,turn);
  float top=min(eye,iceTop),bottom=max(iceFrom,eye+.5*up*turn);
  float hit=eye+t*(up+.5*t/planetKm);
  return max(0.,top-max(hit,bottom))/max(.001,top-bottom);
}
// Their light and transmittance up to the hit, in km. A downward
// picture holds the low clouds already dimmed by the high ice.
vec4 cloudOnto(vec4 bank,vec3 far,vec3 ice,float up,float eye,float at){
  float much=far.g,body=1.-bank.a-much;
  // A slope that rises into a cloud sinks into it softly.
  float before=body>.002?cloudBefore(far,body,at):0.;
  vec4 low=vec4(max(bank.rgb-much*ice,vec3(0.)),body)*before;
  if(up<0.&&much>0.)low+=vec4(ice,1.)*(much*iceBefore(eye,up,at));
  // Inside a cloud the ship stays in sight of a lens that follows it.
  low*=smoothstep(.08,.6,at);
  return vec4(low.rgb,1.-low.a);
}`

// The three layers differ in how they trace fresh rays. One WGSL
// reconstruction program carries them across frames with separate histories.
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
  const history = 'gravityCloudHistory'
  Effect.RegisterShader(history, cloudHistory, historyVertex, ShaderLanguage.WGSL)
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
      const [w, h] = cloudGrid(engine.getRenderWidth(true), engine.getRenderHeight(true), block)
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
