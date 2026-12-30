import type { Climate } from './pavilion'
import type { Parts, Piece } from './workshop'

export type Order = { piece: Piece; weather: Climate; form: number; url?: string }

// The coffee bar has no climate-specific geometry or paint.
export const stockKey = (piece: Piece, weather: Climate, form: number) =>
  (piece === 'bar' ? piece : weather + '-' + piece) + '-' + form

/** The release encoder welds identical corners and writes index deltas.
 * Restore them in place so all six views share one transferable buffer. */
export function unpack(venue: Piece, bytes: ArrayBuffer): Parts {
  const start = 8
  if (bytes.byteLength < start) throw new Error('Incomplete venue')
  const [vertices, corners] = new Uint32Array(bytes, 0, 2)
  if (!vertices || vertices > corners || corners % 3 ||
      bytes.byteLength !== start + vertices * 56 + corners * 4)
    throw new Error('Incomplete venue')
  const idx = new Uint32Array(bytes, start + vertices * 56, corners)
  for (let i = 0; i < corners; i++) {
    if (i) idx[i] += idx[i - 1]
    if (idx[i] >= vertices) throw new Error('Invalid venue index')
  }
  return {
    venue,
    pos: new Float32Array(bytes, start, vertices * 3),
    norm: new Float32Array(bytes, start + vertices * 12, vertices * 3),
    color: new Float32Array(bytes, start + vertices * 24, vertices * 4),
    uv: new Float32Array(bytes, start + vertices * 40, vertices * 2),
    uv2: new Float32Array(bytes, start + vertices * 48, vertices * 2),
    idx,
  }
}
