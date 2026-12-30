import '@babylonjs/core/Meshes/thinInstanceMesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Material } from '@babylonjs/core/Materials/material'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Shell } from './exterior/series'
import { prepareWorks, type Prepared } from './prepared'
import { bakeShell, installShell } from '../vessel/upload'
import { finish } from '../view/slices'
import type { Works } from './kit'
import { transfer } from './relief'

// Apart from kit.ts, so that a thread which only plans a port does not load
// the renderer.

/** Both terminal views read finishes from the primary streams. An isolated
 * inspection can also request contact heights for a machined assembly. */
export type ShellMaterial =
  StandardMaterial | (Material & { readonly terminalSurface: true; readonly inspection?: boolean })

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
  m: ShellMaterial,
  root: TransformNode,
  name: string,
  pavement = false,
) {
  return installWorks(yield* prepareWorks(works, pavement), m, root, name)
}

export function installWorks(
  { data, optical, panel, pavement, relief, bands }: Prepared,
  m: ShellMaterial,
  root: TransformNode,
  name: string,
  surveyed = false,
) {
  const scene = root.getScene()
  // The lit shell reads its material from uv + portFace. prepareWorks has
  // already copied the stock IDs out of uv2 and replaced them with detail
  // coordinates. Only skip that buffer on this exact material, preserving
  // the skyline vertex atlas and the ordinary detail-map path.
  const native = m && 'terminalSurface' in m
  const secondary = surveyed || !native
  const mesh = installShell(
    data,
    name + (pavement ? ' • pavement' : ' • launch facilities'),
    root,
    scene,
    m,
    secondary,
    native && 'series' in m && m.series ? Shell : undefined,
  )
  if (relief && (!native || m.inspection)) transfer(mesh, relief)
  if (optical) mesh.hasVertexAlpha = true
  if (bands) mesh.metadata = { ...mesh.metadata, fittingBands: bands }
  if (panel) mesh.setVerticesData('portFace', panel, false, 4)
  mesh.isPickable = false
  return mesh
}
