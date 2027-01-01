import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { facesOf, gatherLights, roomLights, type Face, type WindowLight } from './rooms'
import { verticalPanes } from '../renderer/profile'
import { gather } from './coarse'
import { finish } from '../view/slices.ts'

const known = new WeakMap<object, Face[]>()
/** The walls of windows of a mesh, tagged for the shader on the first call. */
export function glaze(mesh: AbstractMesh) {
  const key = (mesh as { geometry?: object | null }).geometry ?? mesh
  const faces = known.get(key)
  if (faces) return faces
  const position = mesh.getVerticesData('position'),
    uv = mesh.getVerticesData('uv')
  if (!position || !uv) return []
  return finish(installGlazing(mesh as Mesh, uv, facesOf(position, uv)))
}

/** The room survey can arrive with the building. Keep its unrounded
 * faces for lighting and the original shader data for the windows.
 * Only publish a cached result after both streams are installed. */
export function* installGlazing(mesh: Mesh, uv: ArrayLike<number>, { faces, edges, rises }: ReturnType<typeof facesOf>) {
  if (edges && rises) {
    if (mesh.metadata?.streetInstances && mesh.name.startsWith('Urban • profile ') &&
        !mesh.isVerticesDataPresent('motorPhase') && verticalPanes(uv, faces, edges, rises)) {
      mesh.setVerticesData('profilePane', edges, false, 4)
    } else {
      mesh.setVerticesData('pane', edges, false, 4)
      yield
      mesh.setVerticesData('paneRise', rises, false, 3)
    }
  }
  known.set(mesh.geometry ?? mesh, faces)
  return faces
}

/** A projected building may keep only one triangle of a window, or use
 * the same corner several times. Copy the original edges and room seed by
 * source index. Rediscovering quads in the new order loses those windows. */
export function inheritGlazing(original: Mesh, reduced: Mesh, vertices: Uint32Array) {
  const walls = glaze(original), retained: Face[] = []
  known.set(reduced.geometry ?? reduced, retained)
  if (!walls.length) return
  const kind = original.isVerticesDataPresent('profilePane') ? 'profilePane' : 'pane'
  const edges = original.getVerticesData(kind)!
  const keep = new Uint8Array(edges.length/4)
  for (const i of vertices) keep[i] = 1
  // facesOf marks exactly four consecutive corners for each surveyed sheet.
  let sheet = 0
  for (let i=0; i<keep.length; i++) {
    if (!edges[4*i+3]) continue
    if (keep[i] || keep[i+1] || keep[i+2] || keep[i+3]) retained.push(walls[sheet])
    sheet++
    i+=3
  }
  if (!retained.length) return
  reduced.setVerticesData(kind,gather(edges,4,vertices),false,4)
  if (kind==='pane')
    reduced.setVerticesData('paneRise',gather(original.getVerticesData('paneRise')!,3,vertices),false,3)
}

/** All lit windows of the port on show, joined in cubes of `size` metres. */
export function windowLights(meshes: readonly AbstractMesh[], size = 12) {
  const lights: WindowLight[] = []
  for (const mesh of meshes) {
    if (mesh.material?.name !== glazed) continue
    const faces = glaze(mesh)
    if (!faces.length) continue
    const copies = (mesh as Mesh).thinInstanceCount
      ? (mesh as Mesh).thinInstanceGetWorldMatrices()
      : [undefined]
    for (const copy of copies) {
      const m = copy?.m
      const turn = (v: readonly number[], w: number) =>
        m
          ? ([0, 1, 2].map(
              (i) => v[0] * m[i] + v[1] * m[4 + i] + v[2] * m[8 + i] + w * m[12 + i],
            ) as Face['up'])
          : ([...v] as Face['up'])
      const offset = m ? instanceSeed(m[12], m[13], m[14]) : 0
      for (const face of faces)
        lights.push(
          ...roomLights(
            {
              ...face,
              corner: turn(face.corner, 1),
              across: turn(face.across, 0),
              up: turn(face.up, 0),
            },
            offset,
          ),
        )
    }
  }
  return gatherLights(lights, size)
}
const instanceSeed = (x: number, y: number, z: number) => {
  const a = ((Math.floor(x + 0.5) % 211) + 211) % 211,
    b = ((Math.floor(y + z + 0.5) % 199) + 199) % 199
  return (a * 13 + b * 29) % 401
}
const glazed = 'Terminal • shell and glazing'
