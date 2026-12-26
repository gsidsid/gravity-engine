import { order, type Eye } from './order.ts'

/** Trees come once, then a message for each new view. */
export type Ask = { trees?: Float32Array; alone?: Uint8Array; far?: number; eye?: Eye }
const self_ = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage: (m: Float32Array, t: Transferable[]) => void }
let trees = new Float32Array(0),
  alone = new Uint8Array(0),
  far = 0
self_.onmessage = ({ data }) => {
  if (data.trees) {
    trees = data.trees as Float32Array<ArrayBuffer>
    far = data.far!
    alone = (data.alone as Uint8Array<ArrayBuffer>) ?? new Uint8Array(trees.length >> 2)
  }
  if (!data.eye) return
  const out = order(trees, data.eye, far, alone)
  self_.postMessage(out, [out.buffer as ArrayBuffer])
}
