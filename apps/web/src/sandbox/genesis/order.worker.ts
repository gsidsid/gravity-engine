import type { Eye } from './order.ts'
import { branchSurvey, type Lead, type Selection, type Survey } from './branchSurvey.ts'

export type Ask = { trees: Float32Array; survey: Survey } | { eye: Eye; lead?: Lead }
const queue = self as unknown as {
  onmessage: (e: MessageEvent<Ask>) => void
  postMessage: (m: Selection, t: Transferable[]) => void
}

let survey: ReturnType<typeof branchSurvey>
queue.onmessage = ({ data }) => {
  if ('trees' in data) {
    survey = branchSurvey(data.trees, data.survey)
    return
  }
  const wanted = survey(data.eye, data.lead)
  queue.postMessage(wanted, [wanted.ids.buffer as ArrayBuffer])
}
