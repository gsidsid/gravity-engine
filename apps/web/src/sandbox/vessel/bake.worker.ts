/// <reference lib="webworker" />
import { bakeVisibility } from './occlusion.ts'
import type { Bake, Baked } from './bakery.ts'

self.onmessage = ({ data: q }: MessageEvent<Bake>) => {
  const light = bakeVisibility(q.pos, q.tri, q.norm, q.rgba, q.span, q.encoding)
  const sky = new Float64Array(q.rgba.length / 4)
  for (let i = 0; i < sky.length; i++) sky[i] = q.rgba[4 * i + 3]
  const arrays = [sky, ...(light ? [light.bent, light.transfer] : [])]
  self.postMessage({ id: q.id, sky, light } satisfies Baked, {
    transfer: arrays.map((a) => a.buffer as ArrayBuffer),
  })
}
