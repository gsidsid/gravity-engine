import { EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Pipeline } from '../light/pipeline'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { airShader, hazeColumns } from './atmosphere.wgsl.ts'
import { smooth } from '../view/navigation'
import type { Medium } from '../view/weather'
import { deckFor, liftUniforms } from './deck'
import { exhaustUniforms, propulsionFor } from './propulsion'

export function installAtmosphere(
  light: Pipeline,
  camera: Camera,
  volume: BaseTexture,
  field: Medium,
  hasDeck: boolean,
) {
  const scene = camera.getScene()
  const engine = camera.getEngine()
  const uniforms = [
    'cameraWorld', 'projection', 'positionLocal', 'weatherDrift', 'weather',
    'tint', 'seaLevel', 'surveyed', 'altitudeMix', 'beat',
  ]
  const samplers = ['sceneDepth', 'bottom', 'bank']
  const wrapper = new EffectWrapper({
    engine,
    name: 'Flight atmosphere',
    shaderLanguage: ShaderLanguage.WGSL,
    fragmentShader: airShader(hasDeck),
    uniformNames: [
      ...uniforms, ...exhaustUniforms, 'guided', 'shown',
      ...(hasDeck ? [...liftUniforms, 'inside'] : ['clipRange', 'sun']),
    ],
    samplerNames: ['plate', 'columns', ...samplers, ...(hasDeck ? ['turbulence'] : [])],
  })
  const room = () => (hasDeck ? deckFor(scene) : undefined)
  const amount = () => field.amount * smooth(0.12, 1.2, light.frame.haze[2])
  const bindMedium = (effect: Effect) => {
    field.bind(effect)
    // Use the actual projection of the depth image. Asking the camera
    // here would recompute its aspect for the rounded half-size target.
    const p = scene.getProjectionMatrix().m
    effect.setFloat4('projection', 0.5 * p[0], 0.5 * p[5], 0.5 - 0.5 * p[8], 0.5 - 0.5 * p[9])
    effect.setMatrix('cameraWorld', camera.getWorldMatrix())
    effect.setFloat2('clipRange', camera.minZ, camera.maxZ)
    effect.setFloat('altitudeMix', amount())
    effect.setFloat('beat', scene.getFrameId() % 64)
  }
  const columns = {
    wrapper: new EffectWrapper({
      engine,
      name: 'Flight haze columns',
      shaderLanguage: ShaderLanguage.WGSL,
      fragmentShader: hazeColumns,
      uniformNames: [...uniforms, 'clipRange', 'sun'],
      samplerNames: samplers,
    }),
    apply: bindMedium,
    active: () => amount() > 0.001 && !room(),
  }
  light.veil = {
    wrapper,
    active: () => amount() > 0.001 || !!room() || !!propulsionFor(scene)?.count,
    columns,
    apply(effect, guide) {
      bindMedium(effect)
      effect._bindTexture('columns', guide ?? engine.emptyTexture)
      effect.setFloat('guided', Number(!!guide))
      effect.setFloat('shown', light.frame.shown)
      const plume = propulsionFor(scene)
      if (plume) plume.bind(effect)
      else effect.setFloat4('jetInfo', 0, 0, 0, 0)
      if (hasDeck) {
        const deck = room()
        effect.setFloat('inside', Number(!!deck))
        if (deck) deck.apply(effect)
        else effect.setTexture('turbulence', volume)
      }
    },
  }
  return () => {
    if (light.veil?.wrapper === wrapper) light.veil = undefined
    columns.wrapper.dispose()
    wrapper.dispose()
  }
}
