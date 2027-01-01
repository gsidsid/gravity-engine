import { digest } from '../../raysynapse/detailStock.ts'
import { baseBytes, baseSprigs, closeSprigs, sprigs } from './sprigs.ts'

export type SprigAsset = { url: string; bytes: number; payload: string }

async function fields(asset: SprigAsset, signal: AbortSignal) {
  const response = await fetch(asset.url, { signal, priority: 'low', redirect: 'error' })
  if (!response.ok || signal.aborted) return
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.length !== asset.bytes || await digest(bytes) !== asset.payload || signal.aborted) return
  const stream = new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'), { signal })
  const planes = new Uint8Array(await new Response(stream).arrayBuffer())
  if (planes.length === baseBytes && !signal.aborted) return planes
}

/** A species sheet is shared by all trees and does not depend on this
 * flight's weather or planting. Draw the large close-up tiles locally
 * while the more expensive common fields are on the way. */
export async function flightSprigs(asset?: SprigAsset) {
  if (!asset || !globalThis.crypto?.subtle || typeof DecompressionStream === 'undefined') return sprigs()
  const request = new AbortController()
  const download = fields(asset, request.signal).catch(() => undefined)
  const data = closeSprigs()
  // Bound additional waiting after drawing. Even a missing archive must
  // leave the same leaf shapes and appearance on the far side of a cut.
  const timer = setTimeout(() => request.abort(), 200)
  const packed = await download
  clearTimeout(timer)
  if (!packed) return baseSprigs(data)

  // Delta-coded planes wrap at 256. Keep the soft coverage byte and
  // signed leaf-centre offsets independent, including on empty texels.
  const count = baseBytes / 4
  let r = 0, g = 0, b = 0, a = 0
  for (let j = 0, k = 0; j < count; j++, k += 4) {
    data[k] = r += packed[j]
    data[k + 1] = g += packed[j + count]
    data[k + 2] = b += packed[j + 2 * count]
    data[k + 3] = a += packed[j + 3 * count]
  }
  return data
}
