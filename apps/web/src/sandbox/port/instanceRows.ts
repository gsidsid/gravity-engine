import type { Mesh } from '@babylonjs/core/Meshes/mesh'

/** Upload [first, end) from the same mutable array passed to thinInstanceSetBuffer.
 * Babylon's partial updater keeps a short prefix as the entire rebuild source,
 * or clears it on an offset write. Write to the current allocation directly
 * so the vertex buffer still points to all rows, including the hidden ones. */
export function writeRows(
  mesh: Mesh,
  kind: 'world0' | 'stamp' | 'cityDrawing',
  rows: Float32Array,
  first: number,
  end: number,
) {
  if (end <= first) return
  const stream = mesh.getVertexBuffer(kind, true)
  const buffer = stream?.getBuffer()
  if (!stream || !buffer) return
  const start = first * stream.byteStride
  const source = start ? rows.subarray(start / rows.BYTES_PER_ELEMENT) : rows
  mesh.getEngine().updateDynamicVertexBuffer(buffer, source, start, (end - first) * stream.byteStride)
}
