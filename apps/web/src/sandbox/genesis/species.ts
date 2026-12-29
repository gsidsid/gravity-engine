import { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer.js'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { species } from './kinds.ts'

const tables = new WeakMap<Scene, UniformBuffer>()

/** Every survey, distance band and lighting variant reads one immutable
 * table. A new scene after device loss owns a fresh copy. */
export function plantKinds(scene: Scene) {
  let buffer = tables.get(scene)
  if (!buffer) {
    const bank = new UniformBuffer(scene.getEngine(), Array.from(species.data), false, species.name)
    bank.create()
    tables.set(scene, bank)
    scene.onDisposeObservable.addOnce(() => {
      tables.delete(scene)
      bank.dispose()
    })
    buffer = bank
  }
  return buffer
}

export function bindPlantKinds(material: ShaderMaterial) {
  material.setUniformBuffer(species.name, plantKinds(material.getScene()))
}
