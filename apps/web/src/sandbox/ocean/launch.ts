import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { geometryPass } from '../../gpu/commands.ts'
import { gpu } from '../../gpu/device.ts'
import { selectSurfaceOutputs } from '../../gpu/surfaces.ts'
import { cameraReady } from '../../gpu/warmup.ts'
import { prepareWaveMips } from './mipmaps.ts'

/** A float shelf can change a pipeline key on a core WebGPU device.
 * Use the same textures as the sheet, including an arriving survey. */
export class SeaMaterial extends ShaderMaterial {
  private readonly charts = new Map<string, BaseTexture>()

  override setTexture(name: string, texture: BaseTexture) {
    this.charts.set(name, texture)
    return super.setTexture(name, texture)
  }

  bindings() {
    return Object.fromEntries(Array.from(this.charts, ([name, t]) => [name, t.getInternalTexture()]))
  }
}

/** One static, uninstanced sheet. Compile its real opaque camera layout
 * without enabling it, filling in any vertices or issuing a dry draw. */
export function seaLaunch(mesh: Mesh, water: SeaMaterial, light: { readonly opaquePixels: number }) {
  const scene = mesh.getScene(), part = mesh.subMeshes[0]
  let drawn = false, ready = false, failure: unknown
  const first = mesh.onAfterRenderObservable.add(() => {
    // Babylon also sends this notification when an asynchronous pipeline
    // omitted the mesh. Neither that frame nor the grouped hold qualifies.
    if (!light.opaquePixels || scene.metadata?.portCapture || !cameraReady(gpu(scene.getEngine()))) return
    drawn = true
    first.remove()
    prepare.remove()
  })
  const prepare = scene.onBeforeDrawPhaseObservable.add(() => {
    if (!light.opaquePixels || mesh.isEnabled()) return
    const engine = gpu(scene.getEngine())
    if (!engine.asynchronousPipelineCreation || !water.isReadyForSubMesh(mesh, part, false) || !part.effect) return
    // The attachments are installed lazily at pass creation. Deriving this
    // pipeline on the default framebuffer would leave a miss at the coast.
    geometryPass(engine)
    selectSurfaceOutputs(engine, part.effect)
    const pending = engine.createRenderPipelineAsync({
      mesh, subMesh: part, effect: part.effect, cullEnabled: water.backFaceCulling, textures: water.bindings(),
    })
    prepare.remove()
    void Promise.all([...pending, prepareWaveMips(engine._device)])
      .then(() => { ready = true }, error => { failure = error })
  })
  return {
    get drawn() { return drawn },
    get prepared() {
      if (failure) throw failure
      return ready || drawn
    },
    dispose() { first.remove(); prepare.remove() },
  }
}
