import { Works } from '../port/kit'
import type { Prepared } from '../port/prepared'
import { finish } from './slices'
import { drawStreet } from './streetModels'
import { drawSection } from '../urban/admiralty/drawing'
import { lock } from '../urban/lock'
import { harbour } from '../urban/harbour'
import { paving } from '../urban/pavement/courts'
import type { Order } from '../urban/admiralty/workshop'
import type { Drawing } from './streetWarm'

// Shared by the release survey and the building worker. They must agree
// about both the vertex order and where the early library fills up.
export function drawStock(design: Drawing | Order) {
  const works = new Works()
  if ('section' in design) finish(drawSection(works, 'level' in design ? design : { ...design, level: 0, rise: 0 }))
  else if ('paving' in design) paving(works, ...design.paving)
  else if ('basin' in design) (design.layer === 0 ? lock : harbour)(works, design.theme, design.basin, false)
  else drawStreet(works, design)
  return works
}

export function stockBuffers(part: Prepared) {
  const arrays = [...Object.values(part.data), ...Object.values(part.data.light ?? {}), part.panel]
  const transfer: ArrayBuffer[] = []
  for (const a of arrays) if (ArrayBuffer.isView(a)) transfer.push(a.buffer as ArrayBuffer)
  return transfer
}
