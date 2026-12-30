/** Damage on the surface of a ship. One material draws every ship and piece of a design at
 * once: each has a row in a texture that says which parts it has and what happened to them. */
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'

import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { hullFragment, hullVertex, MARKS } from './wear.wgsl.ts'

export { MARKS }
export const width = (parts: number) => parts + 2 * MARKS

export class Wear extends MaterialPluginBase {
  rows?: BaseTexture
  constructor(material: PBRMaterial) {
    super(material, 'Wear', 140, undefined, true, true)
  }
  override getClassName() {
    return 'Wear'
  }
  override isReadyForSubMesh() {
    return !!this.rows?.isReady()
  }
  override getSamplers(names: string[]) {
    names.push('wearRows')
  }
  override getAttributes(names: string[], _scene: Scene, _mesh: AbstractMesh) {
    names.push('wearPart', 'wearRow')
  }
  override bindForSubMesh(_: UniformBuffer, _scene: Scene, _engine: AbstractEngine, sub: SubMesh) {
    if (this.rows) sub.effect?.setTexture('wearRows', this.rows)
  }
  override isCompatible(language: ShaderLanguage) {
    return language === ShaderLanguage.WGSL
  }
  override getCustomCode(stage: string): Record<string, string> {
    return stage === 'vertex' ? hullVertex : hullFragment
  }
}
