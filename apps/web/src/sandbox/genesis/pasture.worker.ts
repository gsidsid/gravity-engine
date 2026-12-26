import { sow, survey, type Order, type Survey } from './pasture.ts'

export type Task = { sow: Order } | { survey: Survey }
const self_ = self as unknown as {
  onmessage: (e: MessageEvent<Task>) => void
  postMessage: (m: unknown, t: Transferable[]) => void
}
self_.onmessage = ({ data }) => {
  const t = performance.now()
  if ('sow' in data) {
    const plot = sow(data.sow)
    self_.postMessage({ plot, ms: performance.now() - t }, [
      plot.blades,
      plot.mesh,
      plot.indices.buffer,
    ])
  } else {
    const chart = survey(data.survey)
    self_.postMessage({ chart, ms: performance.now() - t }, [chart.pixels.buffer])
  }
}
