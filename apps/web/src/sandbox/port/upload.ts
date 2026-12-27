import '@babylonjs/core/Meshes/thinInstanceMesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { prepareWorks, type Prepared } from './prepared'
import { bakeShell, installShell } from '../vessel/upload'
import { finish } from '../view/slices'
import type { Works } from './kit'
import { transfer } from './relief'

// Apart from kit.ts, so that a thread which only plans a port does not load
// the renderer.

/** Bake ahead on another thread, while others are built. */
export function bakeWorks(works: Works) {
  works.fit()
  bakeShell(works.g)
}

export function uploadWorks(...input: Parameters<typeof worksMesh>) {
  return finish(worksMesh(...input))
}

/** The same, with pauses. */
export function* worksMesh(
  works: Works,
  m: StandardMaterial,
  root: TransformNode,
  name: string,
  pavement = false,
) {
  return installWorks(yield* prepareWorks(works, pavement), m, root, name)
}

export function installWorks(
  { data, optical, panel, pavement, relief }: Prepared,
  m: StandardMaterial,
  root: TransformNode,
  name: string,
) {
  const scene = root.getScene()
  const mesh = installShell(
    data,
    name + (pavement ? ' • pavement' : ' • launch facilities'),
    root,
    scene,
    m,
  )
  if (relief) transfer(mesh, relief)
  if (optical) mesh.hasVertexAlpha = true
  if (panel) mesh.setVerticesData('portFace', panel, false, 4)
  mesh.isPickable = false
  return mesh
}
