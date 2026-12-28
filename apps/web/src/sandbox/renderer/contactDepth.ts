import type { Engine } from '@babylonjs/core/Engines/engine'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { Scene } from '@babylonjs/core/scene'

type Queue = { length: number; data: SubMesh[] }

/** The launch triangle and the actual patch must exercise the same mask,
 * uniforms and render state. Both callers require colour writes on entry. */
export function drawContactDepth(scene: Scene, engine: Engine, part: SubMesh, material: ShaderMaterial) {
  scene.resetCachedMaterial()
  try {
    material.setInt('contactDepthOnly', 1)
    engine.setColorWrite(false)
    engine.applyStates()
    part.render(false)
  } finally {
    material.setInt('contactDepthOnly', 0)
    engine.setColorWrite(true)
    engine.applyStates()
    // Force a normal bind even when the next part uses this effect.
    scene.resetCachedMaterial()
    engine.wipeCaches(true)
  }
}

/** Seed the main depth buffer with the live contact mesh. One draw hides
 * the overlapping parent grid and the vegetation behind a rise. Use the
 * same vertex program, height ledger, offsets, aperture and stream as the
 * later colour draw. A proxy or a previous frame would leave holes on turns. */
export class ContactDepth {
  private readonly patches = new Map<AbstractMesh, readonly ShaderMaterial[]>()
  draws = 0

  track(mesh: AbstractMesh, materials: readonly ShaderMaterial[]) {
    this.patches.set(mesh, materials)
    mesh.onDisposeObservable.addOnce(() => this.patches.delete(mesh))
  }

  seed(scene: Scene, engine: Engine, opaque: Queue | undefined) {
    if (!this.patches.size || !opaque?.length || !engine.getColorWrite() ||
        scene.metadata?.portCapture || scene._viewHistoryIsReadOnly) return
    // The opaque queue has already passed the live camera's visibility
    // tests. During chart handoff never accidentally draw a disabled patch,
    // or a synthetic launch triangle which shares its material.
    for (let i = 0; i < opaque.length; i++) {
      const part = opaque.data[i], materials = this.patches.get(part.getMesh())
      if (!materials || !part.indexCount) continue
      const material = part.getMaterial() as ShaderMaterial | null
      if (!material || !materials.includes(material) || material.disableDepthWrite) continue
      drawContactDepth(scene, engine, part, material)
      this.draws++
    }
  }
}
