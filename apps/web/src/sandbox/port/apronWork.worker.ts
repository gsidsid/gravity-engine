/// <reference lib="webworker" />
import { motor } from '../motorpool/index'
import { finish } from '../view/slices'
import type { ApronModel } from './apronModel'
import type { Parcel } from './apronWork'
import { furnish } from './groundOps'
import { Works } from './kit'
import { prepareWorks } from './prepared'

self.onmessage = ({ data }: MessageEvent<ApronModel>) => {
  const g = new Works()
  if ('motor' in data) motor(g, data.motor, data.options)
  else furnish(g, data.site, data.bay, data.variant, true)
  const part = finish(prepareWorks(g, false, true))
  const buffers = new Set<ArrayBuffer>()
  for (const a of [...Object.values(part.data), ...Object.values(part.data.light ?? {}), part.panel]) {
    if (ArrayBuffer.isView(a)) buffers.add(a.buffer as ArrayBuffer)
  }
  const transfer = [...buffers]
  const bytes = transfer.reduce((n, b) => n + b.byteLength, 0)
  self.postMessage({ part, bytes } satisfies Parcel, { transfer })
}
