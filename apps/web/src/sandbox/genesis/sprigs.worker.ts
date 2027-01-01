import { sprigAsset } from './sprigAsset.ts'
import { flightSprigs } from './sprigStock.ts'

const self_ = self as unknown as {
  onmessage: () => void
  postMessage: (m: Uint8Array, t: Transferable[]) => void
}
self_.onmessage = async () => {
  const data = await flightSprigs(sprigAsset)
  self_.postMessage(data, [data.buffer])
}
