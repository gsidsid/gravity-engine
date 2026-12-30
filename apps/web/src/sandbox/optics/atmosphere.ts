import { EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Pipeline } from '../light/pipeline'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { airShader } from './atmosphere.wgsl.ts'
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
  const wrapper = new EffectWrapper({
    engine: camera.getEngine(),
    name: 'Flight atmosphere',
    shaderLanguage: ShaderLanguage.WGSL,
    fragmentShader: airShader(hasDeck),
    uniformNames: [
      ...(hasDeck ? liftUniforms : ['clipRange', 'sun']),
      ...exhaustUniforms,
      'cameraWorld',
      'projection',
      'positionLocal',
      'weatherDrift',
      'weather',
      'tint',
      'seaLevel',
      'surveyed',
      'shown',
      'altitudeMix',
      ...(hasDeck ? ['inside'] : []),
      'beat',
    ],
    samplerNames: ['plate', 'sceneDepth', 'bottom', 'bank', ...(hasDeck ? ['turbulence'] : [])],
  })
  const room = () => (hasDeck ? deckFor(scene) : undefined)
  const amount = () => field.amount * smooth(0.12, 1.2, light.frame.haze[2])
  light.veil = {
    wrapper,
    active: () => amount() > 0.001 || !!room() || !!propulsionFor(scene)?.count,
    apply(effect: Effect) {
      field.bind(effect)
      const p = camera.getProjectionMatrix().m
      effect.setFloat4('projection', 0.5 * p[0], 0.5 * p[5], 0.5 - 0.5 * p[8], 0.5 - 0.5 * p[9])
      effect.setMatrix('cameraWorld', camera.getWorldMatrix())
      effect.setFloat2('clipRange', camera.minZ, camera.maxZ)
      effect.setFloat('altitudeMix', amount())
      effect.setFloat('shown', light.frame.shown)
      effect.setFloat('beat', scene.getFrameId() % 64)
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
    wrapper.dispose()
  }
}
