/// <reference lib="webworker" />
import { prepareWorks } from '../port/prepared'
import { supplySky } from '../vessel/buffers'
import { finish } from './slices'
import { drawStock, stockBuffers } from './streetStock'
import type { Order } from '../urban/admiralty/workshop'
import type { Drawing } from './streetWarm'

// Only the dedicated startup library has a cumulative allocation limit.
// The live queue admits and releases its own drawings as they are used.
let sent = 0
type Stock = { id: number, design: Drawing, limit?: number, sky?: Float32Array }
self.onmessage = ({ data }: MessageEvent<Stock | Order>) => {
  // Fixed stock carries a queue ID. Live drawings come singly from the
  // workshop, and can include an exact survey rise or address-specific lot.
  const design = 'id' in data ? data.design : data
  const limit = 'id' in data ? data.limit : undefined
  if (limit !== undefined && sent > limit) return
  const works = drawStock(design)
  if ('id' in data && 'family' in design) supplySky(works.g, data.sky)
  const part = finish(prepareWorks(works, false, true))
  const transfer = stockBuffers(part)
  if (limit !== undefined && 'id' in data) {
    for (const buffer of transfer) sent += buffer.byteLength
    if (sent > limit) {
      self.postMessage({ id: data.id })
      return
    }
  }
  self.postMessage('id' in data ? { id: data.id, part } : part, { transfer })
}
