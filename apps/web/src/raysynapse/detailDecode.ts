// This module runs in the detail worker. Keep the decoder on its static
// import graph. A dynamic import in a chunk shared with the web client
// can trigger Vite's module-preload code, which needs a document.
import { MeshoptDecoder } from 'meshoptimizer/decoder'
import type { DetailLevel } from './detailGeometry.ts'
import { digest, type DetailAsset } from './detailStock.ts'

export async function unpackDetail(asset: DetailAsset, bytes: Uint8Array<ArrayBuffer>): Promise<DetailLevel[]> {
  if (await digest(bytes) !== asset.payload) throw Error('Unexpected RaySynapse detail payload')
  await MeshoptDecoder.ready
  let offset = 0
  return asset.levels.map(level => {
    const index = new Uint32Array(level.count)
    const src = bytes.subarray(offset, offset + level.bytes)
    MeshoptDecoder.decodeIndexSequence(new Uint8Array(index.buffer), index.length, 4, src)
    offset += level.bytes
    return { index, error: level.error }
  })
}
