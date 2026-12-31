/// <reference lib="webworker" />
import type { DetailLevel, DetailSource } from './detailGeometry.ts'
import { unpackDetail } from './detailDecode.ts'
import { fingerprint, type DetailAsset } from './detailStock.ts'

type Job = { id: number; source: DetailSource; station: boolean; stock?: DetailAsset }
async function load({ source, station, stock }: Job): Promise<{ levels: DetailLevel[]; packaged: boolean }> {
  if (stock && await fingerprint(source) === stock.source) {
    const response = await fetch(stock.url)
    if (!response.ok) throw Error('Missing detail asset (' + response.status + ')')
    const levels = await unpackDetail(stock, new Uint8Array(await response.arrayBuffer()))
    return { levels, packaged: true }
  }
  // The heavier compiler is only loaded for development and refits.
  const { detailGeometry } = await import('./detailGeometry.ts')
  return { levels: await detailGeometry(source, station), packaged: false }
}

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  const { id } = data
  try {
    const result = await load(data)
    self.postMessage({ id, ...result }, { transfer: result.levels.map(l => l.index.buffer as ArrayBuffer) })
  } catch (error) {
    self.postMessage({ id, failed: String(error) })
  }
}
