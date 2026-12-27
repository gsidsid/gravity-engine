/// <reference lib="webworker" />
import { Works } from '../../port/kit'
import { prepareWorks } from '../../port/prepared'
import { finish } from '../../view/slices'
import { fittedTerminal } from '../terminal'
import type { Order } from './fittings'

self.onmessage = ({ data: { theme, role } }: MessageEvent<Order>) => {
  const works = new Works()
  fittedTerminal(works, theme, role)
  const part = finish(prepareWorks(works, false, true))
  const transfer: ArrayBuffer[] = []
  let bytes = 0
  for (const a of [...Object.values(part.data), ...Object.values(part.data.light ?? {}), part.panel]) {
    if (!ArrayBuffer.isView(a)) continue
    bytes += a.buffer.byteLength
    transfer.push(a.buffer as ArrayBuffer)
  }
  if (bytes > 4 * 1024 * 1024) self.postMessage(undefined)
  else self.postMessage(part, { transfer })
}
