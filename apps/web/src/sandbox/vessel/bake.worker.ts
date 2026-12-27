/// <reference lib="webworker" />
import { bakeOrder } from './occlusion.ts'
import type { Bake } from './bakery.ts'

self.onmessage = ({ data: q }: MessageEvent<Bake>) => {
  const result = bakeOrder(q)
  const { sky, light } = result
  const arrays = [sky, ...(light ? [light.bent, light.transfer] : [])]
  self.postMessage(result, {
    transfer: arrays.map((a) => a.buffer as ArrayBuffer),
  })
}
