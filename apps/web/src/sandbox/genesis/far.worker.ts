import { habits, pack, type Far, type Tree } from './far.ts'

export type Request = { world: number; trees: { id: number; tree: Tree }[]; measured?: boolean }
/** The first reply holds the habits of all species as well. */
export type Reply = { ids: number[]; grown: Far[]; ms: number; habits?: Uint8Array }
const self_ = self as unknown as { onmessage: (e: MessageEvent<Request>) => void; postMessage: (m: Reply, t: Transferable[]) => void }
let begun = false
self_.onmessage = ({ data }) => {
  if (!begun) {
    begun = true
    if (!data.measured) {
      const h = habits(data.world)
      self_.postMessage({ ids: [], grown: [], ms: 0, habits: h }, [h.buffer as ArrayBuffer])
    }
  }
  if (!data.trees.length) return
  const t = performance.now()
  const grown = data.trees.map((o) => pack(o.tree, data.world))
  self_.postMessage({ ids: data.trees.map((o) => o.id), grown, ms: performance.now() - t }, grown.flatMap((g) => [g.table.buffer, g.body.buffer] as ArrayBuffer[]))
}
