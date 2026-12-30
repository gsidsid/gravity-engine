import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { gather, lump, paintOf } from '../light/coarse.ts'
import type { Slices } from '../view/slices'

// What a whole object of the yards becomes when it covers few pixels. A few
// boxes keep its outline, its openings and its paint.

const kinds = [
  ['normal', 3],
  ['color', 4],
  ['uv', 2],
  ['uv2', 2],
] as const

// Matrix and stamp consume two streams. A facade has five ordinary vertex
// fields, leaving one binding for wall coordinates on an eight-slot device.
// Equipment and rails have no facade. Zeroes keep their exact same layout
// instead of linking another pipeline for Babylon's missing attributes.
export function wallStreams(mesh: Mesh, data: Float32Array = new Float32Array(mesh.getTotalVertices() * 5)) {
  const engine = mesh.getScene().getEngine()
  const buffer = new Buffer(engine, data, false, 5)
  for (const [kind, offset, size] of [['wallSpan', 0, 3], ['wallAt', 3, 2]] as const) {
    mesh.setVerticesBuffer(new VertexBuffer(engine, buffer, kind, {
      stride: 5, size, offset, takeBufferOwnership: offset === 0,
    }), true, data.length / 5)
  }
}

/** A copy with cells of `cell` metres. `scale` turns the units of the mesh into
 * metres, along each axis, as its instances do. */
export function* distant(mesh: Mesh, scale: readonly number[], cell: number): Slices<Mesh> {
  const place = mesh.getVerticesData('position')!
  const metres = Float32Array.from(place, (v, i) => v * scale[i % 3])
  const index = mesh.getIndices()!
  const form = lump(metres, mesh.getVerticesData('normal')!, index, cell)
  const colour = mesh.getVerticesData('color')
  const paint = yield* paintOf(metres, index, form, cell, (v) =>
    colour ? [0, 1, 2].reduce((sum, k) => sum * 256 + Math.round(colour[v * 4 + k] * 32), 0) : 0,
  )
  const far = new Mesh(mesh.name + ' • far', mesh.getScene())
  far.setVerticesData('position', gather(place, 3, form.place))
  for (const [kind, size] of kinds) {
    const data = mesh.getVerticesData(kind)
    if (data)
      far.setVerticesData(
        kind,
        gather(data, size, kind === 'normal' ? form.source : paint),
        false,
        size,
      )
  }
  const walls = mesh.getVertexBuffer('wallSpan')?.getData()
  if (walls instanceof Float32Array) wallStreams(far, gather(walls, 5, paint))
  far.setIndices(form.index)
  far.parent = mesh.parent
  far.material = mesh.material
  far.isPickable = false
  far.metadata = mesh.metadata
  return far
}
