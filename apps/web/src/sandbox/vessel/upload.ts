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

type ShellData = Omit<Built<typeof shellBuffers>, 'indices'> & { indices: number[] | Uint16Array | Uint32Array }

export function installShell(
  data: ShellData,
  name: string,
  parent: TransformNode,
  scene: Scene,
  mat: Material,
  secondary = true,
  MeshType = Mesh,
) {
  const mesh = new MeshType(name, scene)
  mesh.parent = parent
  finish(bindShell(mesh, data, secondary))
  mesh.material = mat
  return mesh
}

/** The caller owns the mesh until the last stream is bound. A live upload
 * can spend its remaining frame budget one GPU buffer at a time. */
export function* bindShell(mesh: Mesh, data: ShellData, secondary: boolean) {
  for (const kind of ['position', 'normal', 'color', 'uv'] as const) {
    mesh.setVerticesData(kind, data[kind])
    yield
  }
  if (secondary) {
    mesh.setVerticesData('uv2', data.uv2)
    yield
  }
  if (data.plate) {
    mesh.setVerticesData('plate', data.plate, false, 3)
    yield
  }
  if (data.light) {
    mesh.setVerticesData('bent', data.light.bent, false, 3)
    yield
    mesh.setVerticesData('transfer', data.light.transfer, false, 3)
    yield
  }
  mesh.setIndices(data.indices)
}
