import { speciesStock } from './habitStock.ts'
import { crownSurvey, harvest, type Harvest, type Part, type Tree } from './far.ts'

export type Request = { world: number; trees: { id: number; tree: Tree; part: Part }[]; measured?: boolean }
/** The first reply holds the habits of all species as well. */
export type Reply = { ids: number[]; grown: Harvest[]; ms: number; habits?: Uint8Array }
const self_ = self as unknown as { onmessage: (e: MessageEvent<Request>) => void; postMessage: (m: Reply, t: Transferable[]) => void }
let begun = false
self_.onmessage = ({ data }) => {
  if (!begun) {
    begun = true
    if (!data.measured) {
      const h = crownSurvey(data.world, speciesStock)
      self_.postMessage({ ids: [], grown: [], ms: 0, habits: h }, [h.buffer as ArrayBuffer])
    }
  }
  if (!data.trees.length) return
  const t = performance.now()
  const transfer: ArrayBuffer[] = []
  const grown = data.trees.map(({ tree, part }) => {
    const result = harvest(tree, data.world, part)
    if (result.table) transfer.push(result.table.buffer as ArrayBuffer)
    if (result.body) transfer.push(result.body.buffer as ArrayBuffer)
    return result
  })
  self_.postMessage({ ids: data.trees.map((o) => o.id), grown, ms: performance.now() - t }, transfer)
}
