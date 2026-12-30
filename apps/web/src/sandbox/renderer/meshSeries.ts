import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'

/** A publisher can include this mesh in another draw during the current
 * camera pass. Leave geometry, readiness, picking and other passes alone. */
export class SeriesMesh extends Mesh {
  private pass = -1
  private frame = -1

  set skip(value: boolean) {
    const engine = this.getEngine()
    this.pass = value ? engine.currentRenderPassId : -1
    this.frame = value ? engine.frameId : -1
  }
  get skip() {
    if (this.pass < 0) return false
    const engine = this.getEngine()
    return engine.currentRenderPassId === this.pass && engine.frameId === this.frame
  }

  override render(subMesh: SubMesh, enableAlphaMode: boolean, replacement?: AbstractMesh): Mesh {
    if (this.skip && !replacement) return this
    return super.render(subMesh, enableAlphaMode, replacement)
  }
}
