/// <reference lib="webworker" />
import { Works } from '../port/kit'
import { prepareWorks } from '../port/prepared'
import { finish } from './slices'
import { drawStreet } from './streetModels'
import { drawSection } from '../urban/admiralty/drawing'
import { lock } from '../urban/lock'
import { harbour } from '../urban/harbour'
import type { Drawing } from './streetWarm'

// Only the dedicated startup library has a cumulative allocation limit.
// The live queue admits and releases its own drawings as they are used.
let sent = 0
self.onmessage = ({ data: { id, design, limit } }: MessageEvent<{ id: number, design: Drawing, limit?: number }>) => {
  if (limit !== undefined && sent > limit) return
  const works = new Works()
  if ('section' in design) finish(drawSection(works, { ...design, level: 0, rise: 0 }))
  else if ('basin' in design) (design.layer === 0 ? lock : harbour)(works, design.theme, design.basin, false)
  else drawStreet(works, design)
  const part = finish(prepareWorks(works, false, true))
  const arrays = [...Object.values(part.data), ...Object.values(part.data.light ?? {}), part.panel]
  const transfer: ArrayBuffer[] = []
  for (const a of arrays) if (ArrayBuffer.isView(a)) transfer.push(a.buffer as ArrayBuffer)
  if (limit !== undefined) {
    for (const buffer of transfer) sent += buffer.byteLength
    if (sent > limit) {
      self.postMessage({ id })
      return
    }
  }
  self.postMessage({ id, part }, { transfer })
}
