/// <reference lib="webworker" />
import { Works } from '../port/kit'
import { prepareWorks } from '../port/prepared'
import { finish } from './slices'
import { drawStreet } from './streetModels'
import { drawSection } from '../urban/admiralty/drawing'
import { lock } from '../urban/lock'
import { harbour } from '../urban/harbour'
import type { Drawing } from './streetWarm'

self.onmessage = ({ data: { id, design } }: MessageEvent<{ id: number, design: Drawing }>) => {
  const works = new Works()
  if ('section' in design) finish(drawSection(works, { ...design, level: 0, rise: 0 }))
  else if ('basin' in design) (design.layer === 0 ? lock : harbour)(works, design.theme, design.basin, false)
  else drawStreet(works, design)
  const part = finish(prepareWorks(works, false, true))
  const arrays = [...Object.values(part.data), ...Object.values(part.data.light ?? {}), part.panel]
  const transfer: ArrayBuffer[] = []
  for (const a of arrays) if (ArrayBuffer.isView(a)) transfer.push(a.buffer as ArrayBuffer)
  self.postMessage({ id, part }, { transfer })
}
