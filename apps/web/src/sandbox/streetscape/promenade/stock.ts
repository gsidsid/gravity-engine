import type { Climate } from './pavilion'
import type { Parts, Piece } from './workshop'

export type Order = { piece: Piece; weather: Climate; form: number; url?: string }

// The coffee bar has no climate-specific geometry or paint.
export const stockKey = (piece: Piece, weather: Climate, form: number) =>
  (piece === 'bar' ? piece : weather + '-' + piece) + '-' + form

/** Three signed-delta streams reference the position, normal and paint of
 * the canonical body. A fourth stream restores the original winding. */
export function unpack(venue: Piece, bytes: ArrayBuffer, body?: Parts): Parts {
  if (bytes.byteLength < 8) throw new Error('Incomplete venue')
  const [n, corners] = new Uint32Array(bytes, 0, 2)
  const src = new Uint8Array(bytes, 8)
  if (!n || corners % 3 || n > corners || (body ? 3 : 56) * n + corners > src.length)
    throw new Error('Incomplete venue')
  const buffer = new ArrayBuffer((n * 14 + corners) * 4)
  const pos = new Float32Array(buffer, 0, 3 * n)
  const norm = new Float32Array(buffer, 12 * n, 3 * n)
  const color = new Float32Array(buffer, 24 * n, 4 * n)
  const uv = new Float32Array(buffer, 40 * n, 2 * n)
  const uv2 = new Float32Array(buffer, 48 * n, 2 * n)
  const idx = new Uint32Array(buffer, 56 * n, corners)
  let cursor = 0
  function restore(count: number, limit: number, write: (i: number, v: number) => void) {
    let vertex = 0
    for (let i = 0; i < count; i++) {
      let bits = 0
      for (let shift = 0; ; shift += 7) {
        if (cursor >= src.length) throw new Error('Incomplete venue')
        const b = src[cursor++]
        if (shift === 28 && b > 15) throw new Error('Invalid venue index')
        bits |= (b & 127) << shift
        if (b < 128) break
      }
      vertex += (bits >>> 1) ^ -(bits & 1)
      if (vertex < 0 || vertex >= limit) throw new Error('Invalid venue index')
      write(i, vertex)
    }
  }
  if (body) {
    const vertices = body.pos.length / 3
    restore(n, vertices, (i, v) => {
      for (let k = 0; k < 3; k++) pos[3 * i + k] = body.pos[3 * v + k]
    })
    restore(n, vertices, (i, v) => {
      for (let k = 0; k < 3; k++) norm[3 * i + k] = body.norm[3 * v + k]
    })
    restore(n, vertices, (i, v) => {
      for (let k = 0; k < 4; k++) color[4 * i + k] = body.color[4 * v + k]
      for (let k = 0; k < 2; k++) {
        uv[2 * i + k] = body.uv[2 * v + k]
        uv2[2 * i + k] = body.uv2[2 * v + k]
      }
    })
  } else {
    cursor = n * 56
    new Uint8Array(buffer, 0, cursor).set(src.subarray(0, cursor))
  }
  restore(corners, n, (i, v) => { idx[i] = v })
  if (cursor !== src.length) throw new Error('Trailing venue data')
  return { venue, pos, norm, color, uv, uv2, idx }
}
