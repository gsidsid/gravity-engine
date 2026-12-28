import { habits, most, pack, type Far, type Tree } from './far.ts'

export type Request = { world: number; trees: { id: number; tree: Tree; cached?: boolean }[]; measured?: boolean }
/** The first reply holds the habits of all species as well. */
export type Reply = { ids: number[]; grown: (Far | null)[]; ms: number; habits?: Uint8Array }
const self_ = self as unknown as { onmessage: (e: MessageEvent<Request>) => void; postMessage: (m: Reply, t: Transferable[]) => void }
const scratch = new Uint32Array(most * 4)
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
  const transfer: Transferable[] = []
  const grown = data.trees.map(({ tree, cached }) => {
    // Always acknowledge in order, including an entirely cached batch.
    if (cached) return null
    const g = pack(tree, data.world, scratch)
    // Both packers overwrite every word up to count, including the trunk.
    // Scratch stays here. Each reply gets its own transferable prefix.
    g.table = scratch.slice(0, 4 * g.count)
    transfer.push(g.table.buffer as ArrayBuffer, g.body.buffer as ArrayBuffer)
    return g
  })
  self_.postMessage({ ids: data.trees.map((o) => o.id), grown, ms: performance.now() - t }, transfer)
}
