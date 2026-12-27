import { sprigs } from './sprigs.ts'

const self_ = self as unknown as {
  onmessage: () => void
  postMessage: (m: Uint8Array, t: Transferable[]) => void
}
self_.onmessage = () => {
  const data = sprigs()
  self_.postMessage(data, [data.buffer])
}
