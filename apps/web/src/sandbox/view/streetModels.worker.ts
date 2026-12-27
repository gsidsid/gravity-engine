/// <reference lib="webworker" />
import { Works } from '../port/kit'
import { prepareWorks } from '../port/prepared'
import { finish } from './slices'
import { drawStreet, type StreetModel } from './streetModels'

self.onmessage = ({ data: { id, design } }: MessageEvent<{ id: number, design: StreetModel }>) => {
  const works = new Works()
  drawStreet(works, design)
  const part = finish(prepareWorks(works, false, true))
  const arrays = [...Object.values(part.data), ...Object.values(part.data.light ?? {}), part.panel]
  const transfer: ArrayBuffer[] = []
  for (const a of arrays) if (ArrayBuffer.isView(a)) transfer.push(a.buffer as ArrayBuffer)
  self.postMessage({ id, part }, { transfer })
}
