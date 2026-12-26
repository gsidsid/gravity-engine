import { order, type Eye } from './order.ts'

/** Trees come once, then a message for each new view. */
export type Ask = { trees?: Float32Array; far?: number; eye?: Eye }
const self_ = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage: (m: Float32Array, t: Transferable[]) => void }
let trees = new Float32Array(0),
  far = 0
self_.onmessage = ({ data }) => {
  if (data.trees) [trees, far] = [data.trees as Float32Array<ArrayBuffer>, data.far!]
  if (!data.eye) return
  const out = order(trees, data.eye, far)
  self_.postMessage(out, [out.buffer as ArrayBuffer])
}
