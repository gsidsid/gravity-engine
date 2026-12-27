import { goTo } from '../simulation/body.ts'
import { finish } from '../view/slices.ts'
import { prepare, type Request } from './sowing.ts'

self.onmessage = ({ data }: MessageEvent<Request>) => {
  goTo(data.data)
  const crop = finish(prepare(data))
  const transfer = [crop.shade.buffer, ...crop.patches.map((p) => p.trees.buffer)]
  for (const p of crop.patches) if (p.bank) transfer.push(p.bank.buffer)
  for (const sheet of [crop.atlas, crop.alpha, crop.shoots]) if (sheet) transfer.push(sheet.buffer)
  self.postMessage(crop, { transfer })
}
