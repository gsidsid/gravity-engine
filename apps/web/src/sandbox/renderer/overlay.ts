import { Constants } from '@babylonjs/core/Engines/constants.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import type { Scene } from '@babylonjs/core/scene.js'

/** Two-sided luminous or translucent surfaces share the scene depth test
 * without replacing its opaque depth, normals or material response. */
export function overlay(
  name: string,
  scene: Scene,
  shader: { vertexSource: string; fragmentSource: string },
  layout: { attributes: string[]; uniforms: string[]; samplers?: string[]; defines?: string[] },
  blend: number = Constants.ALPHA_ONEONE,
) {
  const material = new ShaderMaterial(name, scene, shader, {
    ...layout, shaderLanguage: ShaderLanguage.WGSL, needAlphaBlending: true,
  })
  material.disableDepthWrite = true
  material.backFaceCulling = false
  material.alphaMode = blend
  return material
}
