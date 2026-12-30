import type { DetailLevel, DetailSource } from './detailGeometry.ts'

export type DetailAsset = {
  url: string
  source: string
  payload: string
  levels: { bytes: number; count: number; error: number }[]
}

export async function digest(data: Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
}

/** Include the baked sky, paint, atlas cells and plate seams as well as
 * topology. A refit can change the actual hull without changing its name
 * or any buffer length. Never use an index file for a different source. */
export function fingerprint(v: DetailSource) {
  const channels = [v.position, v.normal, v.color, v.uv, v.uv2, ...(v.plate ? [v.plate] : []), v.indices]
  const bytes = new Uint8Array(channels.reduce((sum, data) => sum + data.byteLength, 0))
  let offset = 0
  for (const data of channels) {
    // Cross products of nearly parallel faces can differ by a final
    // rounding bit between Node and Chrome. Match normals to a millionth
    // for this key only. Every live normal keeps its original precision,
    // and positions, paint, seams and triangle indices match bit for bit.
    if (data === v.normal) {
      const normal = new Int32Array(bytes.buffer, offset, data.length)
      for (let i = 0; i < data.length; i++) normal[i] = Math.round(data[i] * 1_000_000)
    } else bytes.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), offset)
    offset += data.byteLength
  }
  return digest(bytes)
}

export async function unpackDetail(asset: DetailAsset, bytes: Uint8Array<ArrayBuffer>): Promise<DetailLevel[]> {
  if (await digest(bytes) !== asset.payload) throw Error('Unexpected RaySynapse detail payload')
  const { MeshoptDecoder } = await import('meshoptimizer/decoder')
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
