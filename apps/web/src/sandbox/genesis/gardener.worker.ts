import { pack, type Order } from './pack.ts'

const self_ = self as unknown as { onmessage: (e: MessageEvent<Order>) => void; postMessage: (m: unknown, t: Transferable[]) => void }
self_.onmessage = ({ data }) => {
  const t = performance.now()
  const grown = pack(data)
  self_.postMessage({ ...grown, ms: performance.now() - t }, grown.leaves ? [grown.data, grown.leaves.table.buffer, grown.leaves.bounds.buffer] : [grown.data])
}
