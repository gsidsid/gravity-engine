import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { instanceBounds } from '../port/instanceBounds'
import { writeRows } from '../port/instanceRows'

/** The active prefix can change in three ways. A fade edits only stamps,
 * motion edits only poses, and a new or missing part shifts both streams.
 * An unchanged stream starts at Infinity, beyond the visible prefix. */
export function districtRows(mesh: Mesh, matrices: Float32Array, stamps: Float32Array) {
  mesh.thinInstanceCount = 0
  mesh.setEnabled(false)
  const bounds = instanceBounds(mesh)
  return (count: number, poseFrom: number, stampFrom: number) => {
    const resized = count !== mesh.thinInstanceCount
    if (resized) {
      mesh.setEnabled(count > 0)
      mesh.thinInstanceCount = count
    }
    if (poseFrom < count) writeRows(mesh, 'world0', matrices, poseFrom, count)
    if (stampFrom < count) writeRows(mesh, 'stamp', stamps, stampFrom, count)
    // Rebuild the local box on a pose change or count reduction. A chart
    // rebase can then transform that box once for every view.
    if (resized || poseFrom < count) bounds(poseFrom < count)
  }
}
