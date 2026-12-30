/// <reference lib="webworker" />
import { Works } from '../port/kit'
import { prepareWorks } from '../port/prepared'
import { finish } from './slices'
import { drawStreet } from './streetModels'
import { drawSection } from '../urban/admiralty/drawing'
import { lock } from '../urban/lock'
import { harbour } from '../urban/harbour'
import { paving } from '../urban/pavement/courts'
import type { Order } from '../urban/admiralty/workshop'
import type { Drawing } from './streetWarm'

// Only the dedicated startup library has a cumulative allocation limit.
// The live queue admits and releases its own drawings as they are used.
let sent = 0
type Stock = { id: number, design: Drawing, limit?: number }
self.onmessage = ({ data }: MessageEvent<Stock | Order>) => {
  // Fixed stock carries a queue ID. Live drawings come singly from the
  // workshop, and can include an exact survey rise or address-specific lot.
  const design = 'id' in data ? data.design : data
  const limit = 'id' in data ? data.limit : undefined
  if (limit !== undefined && sent > limit) return
  const works = new Works()
  if ('vehicle' in design) {
    // Only the live single-job workshop handles a traffic request. The
    // startup library does not import the fleet or wait for its code.
    void import('../urban/fleet').then(({ roadModel }) => {
      roadModel(works, design)
      publish(works)
    }).catch(error => queueMicrotask(() => { throw error }))
    return
  }
  if ('section' in design) finish(drawSection(works, 'level' in design ? design : { ...design, level: 0, rise: 0 }))
  else if ('paving' in design) paving(works, ...design.paving)
  else if ('basin' in design) (design.layer === 0 ? lock : harbour)(works, design.theme, design.basin, false)
  else drawStreet(works, design)
  publish(works, 'id' in data ? data.id : undefined, limit)
}

function publish(works: Works, id?: number, limit?: number) {
  const part = finish(prepareWorks(works, false, true))
  const arrays = [...Object.values(part.data), ...Object.values(part.data.light ?? {}), part.panel]
  const transfer: ArrayBuffer[] = []
  for (const a of arrays) if (ArrayBuffer.isView(a)) transfer.push(a.buffer as ArrayBuffer)
  if (limit !== undefined && id !== undefined) {
    for (const buffer of transfer) sent += buffer.byteLength
    if (sent > limit) {
      self.postMessage({ id })
      return
    }
  }
  self.postMessage(id !== undefined ? { id, part } : part, { transfer })
}
