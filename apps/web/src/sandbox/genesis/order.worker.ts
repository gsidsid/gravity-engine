import { lone, order, type Cover, type Eye } from './order.ts'

/** Trees come once, then a message for each new view. */
export type Ask = { trees?: Float32Array; cover?: Cover; far?: number; eye?: Eye }
/** `all` comes once: every tree, for a moment without a list for the view. */
export type Answer = { all?: Float32Array; list?: Float32Array }
const self_ = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage: (m: Answer, t: Transferable[]) => void }
let trees = new Float32Array(0),
  alone = new Uint8Array(0),
  far = 0
self_.onmessage = ({ data }) => {
  if (data.trees) {
    trees = data.trees as Float32Array<ArrayBuffer>
    far = data.far!
    alone = data.cover ? lone(trees, data.cover) : new Uint8Array(trees.length >> 2)
    const all = Float32Array.from(alone, (a, i) => i + a / 8)
    self_.postMessage({ all }, [all.buffer as ArrayBuffer])
  }
  if (!data.eye) return
  const list = order(trees, data.eye, far, alone)
  self_.postMessage({ list }, [list.buffer as ArrayBuffer])
}
