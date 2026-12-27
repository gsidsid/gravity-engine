import { goTo } from '../simulation/body.ts'
import { finish } from '../view/slices.ts'
import { prepare, type Request } from './sowing.ts'

self.onmessage = ({ data }: MessageEvent<Request>) => {
  goTo(data.data)
  const crop = finish(prepare(data))
  const transfer = [crop.shade.buffer, ...crop.patches.map((p) => p.trees.buffer)]
  if ('atlas' in crop) transfer.push(crop.atlas.buffer)
  self.postMessage(crop, { transfer })
}
