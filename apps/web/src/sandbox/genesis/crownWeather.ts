import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import type { IVector4Like } from '@babylonjs/core/Maths/math.like.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import { geometryPass } from '../../gpu/commands.ts'
import { selectSurfaceOutputs } from '../../gpu/surfaces.ts'
import { pipelineOf } from '../light/pipelineRegistry.ts'

// The compiler keeps the derivatives of the physical snow surface live
// even when the uniform branch rejects the snow. Keep the general draw
// available through warmup, a changing survey and the first frost.
export class CrownWeather extends ShaderMaterial {
  private readonly maps = new Map<string, BaseTexture>()
  private prepared = false
  private clear = false

  override setTexture(name: string, texture: BaseTexture) {
    if (!this.prepared) this.maps.set(name, texture)
    return super.setTexture(name, texture)
  }
  override setVector4(name: string, value: IVector4Like) {
    if (name === 'laden') {
      const clear = this.prepared && value.x === 0 && value.y === 0
      if (this.clear !== clear) {
        this.clear = clear
        this.setDefine('CLEAR_CROWNS', clear)
      }
    }
    return super.setVector4(name, value)
  }

  override isReadyForSubMesh(mesh: AbstractMesh, part: SubMesh, copies?: boolean) {
    // Both programs have a material reference. The camera acquires its
    // own reference on a switch, so return the one it just replaced.
    const old = part.effect
    const ours = old && part._drawWrapper.materialContext === this._materialContext
    const ready = super.isReadyForSubMesh(mesh, part, copies)
    if (ours && old !== part.effect) old.dispose()
    return ready
  }

  // Also retain the universal program while the camera uses the short
  // one. A material-level readiness check leaves the submesh intact.
  private pair(mesh: Mesh, copies: boolean) {
    if (!this.isReady(mesh, copies)) return
    const general = this._drawWrapper.effect
    this.setDefine('CLEAR_CROWNS', true)
    try {
      if (this.isReady(mesh, copies) && this._drawWrapper.effect && general)
        return [general, this._drawWrapper.effect]
    } finally {
      this.setDefine('CLEAR_CROWNS', false)
    }
  }

  // All rings of the same material share a layout. Take the instance
  // mode from a real draw, even if the close rings have no residents.
  prepare(meshes: readonly Mesh[]) {
    const scene = this.getScene()
    const watch = scene.onBeforeDrawPhaseObservable.add(() => {
      if (!pipelineOf(scene)?.opaquePixels || scene.metadata?.portCapture) return
      const mesh = meshes.find(m => m.isEnabled() && m.subMeshes[0]?.effect?.isReady())
      if (!mesh) return
      const part = mesh.subMeshes[0]
      if (!part.effect || part._drawWrapper.materialContext !== this._materialContext) return
      const programs = this.pair(mesh, part.effect.defines.includes('#define INSTANCES'))
      if (!programs) return
      const engine = scene.getEngine() as WebGPUEngine
      const textures = Object.fromEntries(Array.from(this.maps, ([name, t]) => [name, t.getInternalTexture()]))
      geometryPass(engine)
      selectSurfaceOutputs(engine, programs[0])
      const descriptors = programs.map(effect => ({ mesh, subMesh: part, effect, cullEnabled: false, textures }))
      watch.remove()
      this.maps.clear()
      void Promise.all(engine.createRenderPipelineAsync(descriptors)).then(() => {
        this.maps.clear()
        this.prepared = true
      }, error => {
        // The full shader already displays this sky correctly.
        console.warn('Keeping the all-weather canopy', error)
      })
    })
    this.onDisposeObservable.addOnce(() => watch.remove())
  }
}
