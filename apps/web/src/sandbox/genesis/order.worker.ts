import { groups, order, type Eye } from './order.ts'

/** Trees come once, then a message for each new view. */
export type Ask = { trees?: Float32Array; spans?: Uint8Array; far?: number; eye?: Eye }
const self_ = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage: (m: Float32Array, t: Transferable[]) => void }
let trees = new Float32Array(0),
  spans: Uint8Array | undefined,
  bounds: Float64Array | undefined,
  far = 0
self_.onmessage = ({ data }) => {
  if (data.trees) {
    trees = data.trees as Float32Array<ArrayBuffer>
    spans = data.spans
    far = data.far!
    bounds = groups(trees)
  }
  if (!data.eye) return
  const out = order(trees, data.eye, far, spans, bounds)
  self_.postMessage(out, [out.buffer as ArrayBuffer])
}
