import { groups, order, type Eye } from './order.ts'
import { branchSurvey, type Lead, type Selection, type Survey } from './branchSurvey.ts'

/** Trees come once, then a message for each new view. */
export type Ask = { trees?: Float32Array; spans?: Uint8Array; far?: number; eye?: Eye; survey?: Survey; lead?: Lead }
const self_ = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage: (m: Float32Array | Selection, t: Transferable[]) => void }
let trees = new Float32Array(0),
  spans: Uint8Array | undefined,
  bounds: Float64Array | undefined,
  survey: ReturnType<typeof branchSurvey> | undefined,
  far = 0
self_.onmessage = ({ data }) => {
  if (data.trees) {
    trees = data.trees as Float32Array<ArrayBuffer>
    spans = data.spans
    far = data.far!
    bounds = groups(trees)
    if (data.survey) survey = branchSurvey(trees, data.survey)
  }
  if (!data.eye) return
  if (survey) {
    const wanted = survey(data.eye, data.lead)
    self_.postMessage(wanted, [wanted.ids.buffer as ArrayBuffer])
  }
  const out = order(trees, data.eye, far, spans, bounds)
  self_.postMessage(out, [out.buffer as ArrayBuffer])
}
