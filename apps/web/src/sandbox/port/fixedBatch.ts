import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { instanceBounds } from './instanceBounds'
import { writeRows } from './instanceRows'

/** Each visible slot identifies an immutable pose in the surveyed yard.
 * Compare one row number instead of sixteen float words. A change writes
 * one contiguous range, even if several visibility islands changed. */
export function fixedBatch(mesh: Mesh, source: Float32Array, matrix: Float32Array, populated: boolean) {
  mesh.thinInstanceSetBuffer('matrix', matrix, 16, false)
  const bounds = instanceBounds(mesh)
  const rows = new Int32Array(matrix.length / 16)
  if (populated) {
    for (let i = 0; i < rows.length; i++) rows[i] = i * 16
  } else rows.fill(-1)

  const buffer = () => mesh.getVertexBuffer('world0', true)?.getBuffer()
  let allocation = buffer()
  let valid = allocation ? rows.length : 0
  let first = rows.length, end = 0

  function put(at: number, from: number) {
    const row = at / 16
    if (rows[row] === from) return
    rows[row] = from
    for (let i = 0; i < 16; i++) matrix[at + i] = source[from + i]
    first = Math.min(first, row)
    end = Math.max(end, row + 1)
  }

  function upload() {
    const count = mesh.thinInstanceCount
    if (!count) return
    const current = buffer()
    if (allocation !== current) {
      allocation = current
      valid = 0
    }
    const start = Math.min(first, valid)
    const stop = count > valid ? count : Math.min(count, end)
    if (stop > start) writeRows(mesh, 'world0', matrix, start, stop)
    // A camera detach can restore more CPU rows than are currently visible.
    // On a later expansion re-upload any unsubmitted part of that suffix.
    valid = end > count ? count : Math.max(count, valid)
    first = rows.length
    end = 0
    bounds(stop > start)
  }
  return { put, upload }
}
