import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { Scene } from '@babylonjs/core/scene'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'

// Borrow the current exterior probe when present. A hotel, station or
// passenger must never capture its own scene or keep an obsolete probe.
export function sceneReflection(scene: Scene) {
  const bound = new WeakMap<ShaderMaterial, BaseTexture>()
  function reflection(mat: ShaderMaterial) {
    const state = scene.metadata
    const map: BaseTexture | undefined =
      state?.gravityRadianceTarget === 'vessel' ? state.gravityRadiance : undefined
    const texture = map?.isCube && map.isReady() ? map : undefined
    if (texture === bound.get(mat)) return
    mat.setDefine('PROBE', !!texture)
    if (texture) {
      mat
        .setTexture('probe', texture)
        .setFloat('probeMip', Math.log2(Math.max(1, texture.getSize().width)))
      bound.set(mat, texture)
    } else {
      mat.removeTexture('probe')
      bound.delete(mat)
    }
  }
  return reflection
}
