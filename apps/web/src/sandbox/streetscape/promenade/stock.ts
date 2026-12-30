import type { Climate } from './pavilion'
import type { Parts, Piece } from './workshop'

export type Order = { piece: Piece; weather: Climate; form: number; url?: string }

// The coffee bar has no climate-specific geometry or paint.
export const stockKey = (piece: Piece, weather: Climate, form: number) =>
  (piece === 'bar' ? piece : weather + '-' + piece) + '-' + form

/** A reduced form consists of independent triangles. All six streams are
 * views into a single transferable allocation. No quantization or re-lighting. */
export function unpack(venue: Piece, bytes: ArrayBuffer): Parts {
  const vertices = bytes.byteLength / 60
  if (!vertices || !Number.isInteger(vertices / 3)) throw new Error('Incomplete venue')
  const idx = new Uint32Array(bytes, vertices * 56, vertices)
  for (let i = 0; i < vertices; i++)
    if (idx[i] !== i) throw new Error('Invalid venue index')
  return {
    venue,
    pos: new Float32Array(bytes, 0, vertices * 3),
    norm: new Float32Array(bytes, vertices * 12, vertices * 3),
    color: new Float32Array(bytes, vertices * 24, vertices * 4),
    uv: new Float32Array(bytes, vertices * 40, vertices * 2),
    uv2: new Float32Array(bytes, vertices * 48, vertices * 2),
    idx,
  }
}
