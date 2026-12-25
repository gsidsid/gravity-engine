import type { Axis, Forecast, Origin } from './flight.js'
export interface Record {
  at_us: string
  revision: string
  spent_mg: string
  plan: string
  burn: string
  state: string
  reason: string
}
/** How far the target may be from its predicted position. `within` is only as
 * true as the limits sent with the request. Show the other two as no estimate. */
export type Extrapolation =
  { state: 'unknown' } | { state: 'within'; radius_m: number } | { state: 'unbounded' }
export interface Point {
  own: {
    at_us: string
    frame: string
    position_m: Axis
    velocity_m_s: Axis
    mass_kg: number
    fuel_mg: string
    spent_mg: string
    firing: boolean
    planned: boolean
    deadline_reached: boolean
    records: Record[]
  }
  relative: null | {
    handle: string
    range_m: number
    range_rate_m_s: number | null
    position_m: Axis
    velocity_m_s: Axis
    /** Uncertainty of the original fix. It does not grow with time. */
    measurement_uncertainty_m: number
    extrapolation: Extrapolation
    inside_observation_window: boolean
  }
}
export interface Answer {
  job: string
  model: string
  assumptions: string[]
  trace: {
    source: Origin
    readings: Point[]
    reused: number
    work: number
    retained_bytes: number
    cached_stages: number
  }
}
type Reply = { job: string; error?: string; answer?: Answer }
type Pending = { job: string; resolve: (a: Answer) => void; reject: (reason: Error) => void }
/** One replaceable branch per lane. Calling run again cancels only an
 * unfinished request. A completed lane retains the previous prefix for reuse. */
export class Forecasts {
  private worker?: Worker
  private pending?: Pending
  cancel(reason = 'CANCELLED') {
    this.worker?.terminate()
    this.worker = undefined
    this.pending?.reject(Error(reason))
    this.pending = undefined
  }
  private create() {
    const w = new Worker(new URL('./forecast.worker.ts', import.meta.url), { type: 'module' })
    w.onerror = () => {
      if (w === this.worker) this.cancel('forecast worker failed')
    }
    w.onmessageerror = () => {
      if (w === this.worker) this.cancel('invalid forecast reply')
    }
    w.onmessage = ({ data }: { data: Reply }) => {
      const call = this.pending
      if (this.worker !== w || !call || call.job !== data.job) return
      this.pending = undefined
      if (data.answer?.job === data.job) call.resolve(data.answer)
      else call.reject(Error(data.error ?? 'invalid forecast'))
    }
    return w
  }
  async run(q: Forecast, isRelevant: (s: Origin) => boolean = () => true, timeoutMs = 4000) {
    if (this.pending) this.cancel()
    this.worker ??= this.create()
    const w = this.worker
    const timer = setTimeout(() => {
      if (this.worker === w) this.cancel('FORECAST_TIMEOUT')
    }, timeoutMs)
    try {
      const result = await new Promise<Answer>((resolve, reject) => {
        this.pending = { job: q.request.job, resolve, reject }
        try {
          w.postMessage(q)
        } catch (error) {
          this.pending = undefined
          reject(error)
        }
      })
      if (this.worker !== w || !isRelevant(result.trace.source)) throw Error('STALE_FORECAST')
      return result
    } finally {
      clearTimeout(timer)
    }
  }
}
