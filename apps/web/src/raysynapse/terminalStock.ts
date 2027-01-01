import { digest, type DetailAsset } from './detailStock.ts'

export type Drawing = Pick<DetailAsset, 'source' | 'levels'> & { offset: number }
export type TerminalStock = {
  url: string
  bytes: number
  unpacked: number
  payload: string
  drawings: Record<string, Drawing | undefined>
}

export async function terminalIndices(asset: TerminalStock, signal: AbortSignal) {
  const res = await fetch(asset.url, { signal, priority: 'low', redirect: 'error' })
  if (!res.ok || signal.aborted) return
  const bytes = new Uint8Array(await res.arrayBuffer())
  if (bytes.length !== asset.bytes || await digest(bytes) !== asset.payload || signal.aborted) return
  const stream = new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'), { signal })
  const [{ MeshoptDecoder: decoder }, data] =
    await Promise.all([import('meshoptimizer/decoder'), new Response(stream).arrayBuffer()])
  if (data.byteLength !== asset.unpacked || signal.aborted) return
  await decoder.ready
  return ({ offset, levels }: Drawing, vertices: number) => {
    const Index = vertices <= 65535 ? Uint16Array : Uint32Array
    return levels.map(({ bytes, count, error }) => {
      const encoded = new Uint8Array(data, offset, bytes)
      const index = new Index(count)
      decoder.decodeIndexSequence(new Uint8Array(index.buffer), count, index.BYTES_PER_ELEMENT, encoded)
      offset += bytes
      return { index, error }
    })
  }
}

// A street prepared in a worker has typed indices. The incremental
// builder uses numbers. They must give the same topology and materials.
export function terminalSource(positions: Float32Array, indices: ArrayLike<number>, panel: Float32Array) {
  const n = positions.length / 3
  const key = new Int32Array(2 + 4 * n + indices.length)
  key[0] = n
  key[1] = indices.length
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) key[2 + 4 * i + j] = Math.round(1024 * positions[3 * i + j])
    key[5 + 4 * i] = panel[4 * i + 2]
  }
  key.set(indices, 2 + 4 * n)
  return digest(new Uint8Array(key.buffer))
}
