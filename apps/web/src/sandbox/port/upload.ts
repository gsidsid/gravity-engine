import '@babylonjs/core/Meshes/thinInstanceMesh'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Material } from '@babylonjs/core/Materials/material'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Shell } from './exterior/series'
import { prepareWorks, type Prepared } from './prepared'
import { bakeShell, bindShell } from '../vessel/upload'
import { finish } from '../view/slices'
import type { Works } from './kit'
import { transfer } from './relief'
import { installGlazing } from '../light/glass'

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

export function installWorks(...input: Parameters<typeof installInStages>) {
  return finish(installInStages(...input))
}

/** For live installations root must stay disabled until publication. */
export function* installInStages(
  { data, optical, panel, pavement, relief, bands, localBounds, glazing }: Prepared,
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
  const Type = native && 'series' in m && m.series ? Shell : Mesh
  const mesh = new Type(name + (pavement ? ' • pavement' : ' • launch facilities'), scene)
  let complete = false
  try {
    mesh.isVisible = false
    mesh.parent = root
    // The worker measured the final float positions. Seed only the first
    // upload. Later position changes and instance bounds belong to Babylon.
    const geometry = localBounds && Geometry.CreateGeometryForMesh(mesh)
    if (geometry && localBounds) {
      const [x, y, z, u, v, w] = localBounds
      geometry.useBoundingInfoFromGeometry = true
      geometry._boundingInfo = new BoundingInfo(new Vector3(x, y, z), new Vector3(u, v, w))
    }
    yield* bindShell(mesh, data, secondary)
    if (geometry) {
      geometry.useBoundingInfoFromGeometry = false
      geometry._boundingInfo = null
    }
    if (relief && (!native || m.inspection)) transfer(mesh, relief)
    if (optical) mesh.hasVertexAlpha = true
    if (bands) mesh.metadata = { ...mesh.metadata, fittingBands: bands }
    if (panel) {
      yield
      mesh.setVerticesData('portFace', panel, false, 4)
    }
    if (glazing) {
      if (glazing.edges) yield
      yield* installGlazing(mesh, data.uv, glazing)
    }
    mesh.material = m
    mesh.isPickable = false
    mesh.isVisible = true
    complete = true
    return mesh
  } finally {
    // A turn, world teardown or failed upload can end the job between
    // streams. Release just its own buffers and preserve the shared finish.
    if (!complete && !mesh.isDisposed()) mesh.dispose(false, false)
  }
}
