/// <reference lib="webworker" />
import { Works } from '../../port/kit'
import { prepareWorks } from '../../port/prepared'
import { finish } from '../../view/slices'
import { drawSection, type Drawing } from './drawing'

self.onmessage = ({ data }: MessageEvent<Drawing>) => {
  const works = new Works()
  finish(drawSection(works, data))
  const part = finish(prepareWorks(works, false, true))
  const arrays = [...Object.values(part.data), ...Object.values(part.data.light ?? {}), part.panel]
  const transfer: ArrayBuffer[] = []
  for (const a of arrays) if (ArrayBuffer.isView(a)) transfer.push(a.buffer as ArrayBuffer)
  self.postMessage(part, { transfer })
}
