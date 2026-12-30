import { sow, sowFar, strew, type Expanse, type Order } from './pasture.ts'

export type Task =
  { sow: Order } | { afar: Expanse } | { strew: Omit<Order, 'level'> }
const self_ = self as unknown as {
  onmessage: (e: MessageEvent<Task>) => void
  postMessage: (m: unknown, t: Transferable[]) => void
}
self_.onmessage = ({ data }) => {
  const t = performance.now()
  if ('sow' in data) {
    const plot = sow(data.sow)
    self_.postMessage({ plot, ms: performance.now() - t }, [plot.blades])
  } else if ('afar' in data) {
    const plot = sowFar(data.afar)
    self_.postMessage({ plot, ms: performance.now() - t }, [plot.blades])
  } else {
    const strewn = strew(data.strew)
    self_.postMessage({ strewn, ms: performance.now() - t }, [strewn.mesh, strewn.indices.buffer])
  }
}
