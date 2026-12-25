import { pack, type Far, type Tree } from './far.ts'

export type Request = { world: number; trees: { id: number; tree: Tree }[] }
export type Reply = { ids: number[]; grown: Far[]; ms: number }
const self_ = self as unknown as { onmessage: (e: MessageEvent<Request>) => void; postMessage: (m: Reply, t: Transferable[]) => void }
self_.onmessage = ({ data }) => {
  const t = performance.now()
  const grown = data.trees.map((o) => pack(o.tree, data.world))
  self_.postMessage({ ids: data.trees.map((o) => o.id), grown, ms: performance.now() - t }, grown.flatMap((g) => [g.table.buffer, g.body.buffer] as ArrayBuffer[]))
}
