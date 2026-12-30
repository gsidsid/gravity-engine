import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import type { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { prepareWorld } from '../../gpu/device.ts'

/** Forward inspections and paving surfaces bind a chart's live transform. */
export class SiteMaterial extends StandardMaterial {
  override bindForSubMesh(world: Matrix, mesh: Mesh, part: SubMesh) {
    prepareWorld(mesh)
    super.bindForSubMesh(world, mesh, part)
  }
}
