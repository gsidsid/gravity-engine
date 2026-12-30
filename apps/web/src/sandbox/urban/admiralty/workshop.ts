import { streetWorker } from '../../view/streetWorker'
import type { Prepared } from '../../port/prepared'
import { patient, wait, type Slices } from '../../view/slices'
import type { StreetModel } from '../../view/streetModels'
import type { Works } from '../../port/kit'
import type { paving } from '../pavement/courts'
import type { RoadModel } from '../fleet'
import type { Drawing } from './drawing'

// A bespoke court needs its local leases only, never the whole city.
export type Court = Parameters<typeof paving> extends [Works, ...infer T] ? T : never
export type Order = Drawing | StreetModel | RoadModel | { paving: Court }

/** One close-up at a time. The current draw remains authoritative until
 * its complete replacement is installed. No latent GPU work on disposal. */
export class Workshop {
  private worker?: Worker
  private idle?: ReturnType<typeof setTimeout>
  private disabled = false
  get active() { return !!this.worker?.onmessage }

  private close() {
    clearTimeout(this.idle)
    if (this.worker) {
      this.worker.onmessage = null
      this.worker.onerror = this.worker.onmessageerror = null
      this.worker.terminate()
    }
    this.worker = undefined
  }

  dispose() {
    this.disabled = true
    this.close()
  }

  *build(drawing: Order): Slices<Prepared | undefined> {
    if (this.disabled || !patient() || typeof Worker === 'undefined') return
    // Street assembly owns first refusal each frame. A vehicle already
    // in progress must finish before another owner installs its handler.
    // Remain outside the cleanup block until this job owns the worker.
    while (this.active) {
      yield wait
      if (this.disabled || !patient()) return
    }
    clearTimeout(this.idle)
    try {
      const worker = this.worker ??= streetWorker()
      let result: Prepared | undefined
      worker.onmessage = (event: MessageEvent<Prepared>) => { result = event.data }
      worker.onerror = worker.onmessageerror = () => this.dispose()
      worker.postMessage(drawing)
      const limit = performance.now() + 12_000
      this.idle = setTimeout(() => this.dispose(), 12_000)
      while (this.worker === worker && !result) {
        if (!patient() || performance.now() >= limit) {
          this.dispose()
          return
        }
        yield wait
      }
      if (this.worker !== worker) return
      worker.onmessage = null
      clearTimeout(this.idle)
      this.idle = setTimeout(() => this.close(), 5_000)
      return result
    } catch {
      this.dispose()
    } finally {
      // A suspended generator may be cancelled while a draw is in flight.
      // Never let that late reply satisfy the next design request.
      if (this.worker?.onmessage) this.close()
    }
  }
}
