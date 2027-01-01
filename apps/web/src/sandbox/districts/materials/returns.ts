import type { Mesh } from '@babylonjs/core/Meshes/mesh'

type Envelope = Pick<Mesh, 'getVerticesData' | 'getIndices' | 'setVerticesData'>

/**
 * Encode the real perimeter of a planar Shell quad in the undecaled UVs.
 * A Shell face owns its four vertices and emits a fan with a common first
 * index. Reject larger fans, indexed cylinders and smoothed profiles.
 * Never expose their tessellation edges as seams. One upload per rigid
 * prototype, independent of the number of stories and instanced copies.
 */
export function markReturns(mesh: Envelope) {
  const indices = mesh.getIndices()
  const normals = mesh.getVerticesData('normal')
  const finish = mesh.getVerticesData('uv2')
  const source = mesh.getVerticesData('uv')
  if (!indices || !normals || !finish || !source) return
  let uv: Float32Array | undefined
  for (let i = 0; i < indices.length;) {
    const id = indices[i]
    let end = i + 3
    while (end < indices.length && indices[end] === id) end += 3
    const start = i
    i = end
    if (end - start !== 6) continue
    const u = 2 * id,
      n = 3 * id
    if (source[u] !== -1 || source[u + 1] !== -1) continue
    const kind = finish[u + 1]
    if (
      kind !== 0 &&
      kind !== 5 &&
      kind !== 7 &&
      kind !== 14 &&
      kind !== 15 &&
      kind !== 19 &&
      kind !== 21 &&
      kind !== 22 &&
      kind !== 24
    )
      continue
    const first = indices[start + 1] === id + 1
    if (
      indices[start + 1] !== id + (first ? 1 : 2) ||
      indices[start + 2] !== id + (first ? 2 : 1) ||
      indices[start + 4] !== id + (first ? 2 : 3) ||
      indices[start + 5] !== id + (first ? 3 : 2)
    )
      continue
    let flat = true
    for (let c = 1; c < 4 && flat; c++) {
      if (source[u + 2 * c] !== -1 || source[u + 2 * c + 1] !== -1 || finish[u + 2 * c + 1] !== kind)
        flat = false
      for (let k = n; k < n + 3; k++)
        if (Math.abs(normals[k] - normals[k + 3 * c]) > 0.0001) flat = false
    }
    if (!flat) continue
    uv ??= new Float32Array(source)
    // Match the signed coordinates already used on large Shell panels.
    uv[u] = -2
    uv[u + 2] = -3
    uv[u + 4] = -3
    uv[u + 6] = -2
    uv[u + 1] = uv[u + 3] = 0
    uv[u + 5] = uv[u + 7] = 1
  }
  if (uv) mesh.setVerticesData('uv', uv)
}
