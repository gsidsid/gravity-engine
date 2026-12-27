import type { Prepared } from '../../port/prepared'
import { patient, wait, type Slices } from '../../view/slices'
import type { Drawing } from './drawing'

/** One close-up at a time. The current draw remains authoritative until
 * its complete replacement is installed. No latent GPU work on disposal. */
export class Workshop {
  private worker?: Worker
  private idle?: ReturnType<typeof setTimeout>
  private disabled = false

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

  *build(drawing: Drawing): Slices<Prepared | undefined> {
    if (this.disabled || !patient() || typeof Worker === 'undefined') return
    clearTimeout(this.idle)
    try {
      const worker = this.worker ??= new Worker(new URL('./assembly.worker.ts', import.meta.url), { type: 'module' })
      let result: Prepared | undefined
      worker.onmessage = (event: MessageEvent<Prepared>) => { result = event.data }
      worker.onerror = worker.onmessageerror = () => this.dispose()
      worker.postMessage(drawing)
      const limit = performance.now() + 12_000
      while (this.worker === worker && !result) {
        if (!patient() || performance.now() >= limit) {
          this.dispose()
          return
        }
        yield wait
      }
      if (this.worker !== worker) return
      worker.onmessage = null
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
