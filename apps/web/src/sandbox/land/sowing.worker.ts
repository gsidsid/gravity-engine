import { goTo } from '../simulation/body.ts'
import { finish } from '../view/slices.ts'
import { combine, prepare, type Crop, type Job, type Reply } from './sowing.ts'
import { forecast, type Course } from './seedAhead.ts'
import { crownGaps, floodedWoods } from './clearPool.ts'

function buffers(crop: Crop) {
  const transfer = [crop.shade.buffer, ...crop.patches.map((p) => p.trees.buffer)]
  for (const p of crop.patches) if (p.bank) transfer.push(p.bank.buffer)
  for (const sheet of [crop.atlas, crop.alpha, crop.shoots, crop.gaps]) if (sheet) transfer.push(sheet.buffer)
  return transfer
}

function unreadable(): never {
  throw new Error('Cannot read planting lane')
}
self.addEventListener?.('messageerror', unreadable)

// Only the existing survey copy remains in scope. In particular this
// receiver must not close over the climate, peer crops or prior patches.
function afterPlanting(site: Job['data']) {
  let prepare: ReturnType<typeof forecast> | undefined
  self.onmessage = ({ data }: MessageEvent<Course>) => {
    const cells = (prepare ??= forecast(site))(data)
    self.postMessage(cells, { transfer: [cells.buffer] })
  }
}

self.onmessage = ({ data }: MessageEvent<Job>) => {
  goTo(data.data)
  const crop = finish(prepare(data))
  const { output, inputs } = data
  if (output) {
    output.postMessage(crop, buffers(crop))
    self.postMessage({ planted: !!crop.patches.length } satisfies Reply)
    return
  }
  afterPlanting(data.data)
  const pools = data.pools && floodedWoods(data.data.seat?.cover)
  if (!inputs) {
    if (pools && crop.patches.length) crop.gaps = crownGaps(crop.shade, crop.size)
    self.postMessage(crop, { transfer: buffers(crop) })
    return
  }
  if (crop.patches.length) self.postMessage({ planted: true } satisfies Reply)
  const crops = [crop]
  let remaining = inputs.length
  inputs.forEach((port, index) => {
    port.onmessageerror = unreadable
    port.onmessage = ({ data }: MessageEvent<Crop>) => {
      port.close()
      crops[index + 1] = data
      if (--remaining) return
      const joined = finish(combine(crops))
      if (pools && joined.patches.length) joined.gaps = crownGaps(joined.shade, joined.size)
      self.postMessage({ joined } satisfies Reply, { transfer: buffers(joined) })
    }
  })
}
