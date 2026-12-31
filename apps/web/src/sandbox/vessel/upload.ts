import { finish, type Built } from '../view/slices'
import { shellBuffers, type ShellDetail } from './buffers'
export { bakeShell, shellBaked, shellBuffers } from './buffers'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Shell } from './geometry'
import type { StockPart } from './stock.ts'

// Apart from geometry.ts, so that a thread which only plans shapes does not
// load the renderer.

export function uploadShell(...input: Parameters<typeof shellMesh>) {
  return finish(shellMesh(...input))
}

export function uploadPlate(part: Shell | StockPart, name: string, parent: TransformNode,
  scene: Scene, mat: Material, MeshType = Mesh) {
  const data = 'position' in part ? part : finish(shellBuffers(part, 'plates'))
  return installShell(data, 'Kestrel • ' + name, parent, scene, mat, true, MeshType)
}

/** The same, with pauses. */
export function* shellMesh(
  shell: Shell,
  name: string,
  parent: TransformNode,
  scene: Scene,
  mat: Material,
  detail: ShellDetail = 'plain',
  MeshType = Mesh,
) {
  return installShell(yield* shellBuffers(shell, detail), name, parent, scene, mat, true, MeshType)
}

export function installShell(
  data: Omit<Built<typeof shellBuffers>, 'indices'> & { indices: number[] | Uint16Array | Uint32Array },
  name: string,
  parent: TransformNode,
  scene: Scene,
  mat: Material,
  secondary = true,
  MeshType = Mesh,
) {
  const mesh = new MeshType(name, scene)
  mesh.parent = parent
  for (const kind of ['position', 'normal', 'color', 'uv'] as const)
    mesh.setVerticesData(kind, data[kind])
  if (secondary) mesh.setVerticesData('uv2', data.uv2)
  if (data.plate) mesh.setVerticesData('plate', data.plate, false, 3)
  if (data.light) {
    mesh.setVerticesData('bent', data.light.bent, false, 3)
    mesh.setVerticesData('transfer', data.light.transfer, false, 3)
  }
  mesh.setIndices(data.indices)
  mesh.material = mat
  return mesh
}
