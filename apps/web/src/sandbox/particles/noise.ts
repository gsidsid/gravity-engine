import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import type { Scene } from '@babylonjs/core/scene'
import { turbulence } from './turbulence'

const made = new WeakMap<Scene, RawTexture3D>()
export function turbulenceOf(scene: Scene) {
  let texture = made.get(scene)
  if (!texture) {
    const { size, data } = turbulence()
    texture = new RawTexture3D(
      data, size, size, size, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
    )
    texture.name = 'Turbulence'
    texture.wrapU = texture.wrapV = texture.wrapR = Constants.TEXTURE_WRAP_ADDRESSMODE
    made.set(scene, texture)
  }
  return texture
}
