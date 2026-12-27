import type { PortTheme } from '../../berths/reserve'
import type { Prepared } from '../../port/prepared'

type Role = 0 | 1 | 2
export type Order = { theme: PortTheme; role: Role }

// All berths of a role share their shell. Allow one job per active city,
// with at most three 4 MiB replies. The 600 m install remains synchronous
// when a jump, slow worker or unsupported host beats preparation.
export class QuayFittings {
  private readonly ready = new Map<Role, Prepared>()
  private current?: { worker: Worker; role: Role; timer: ReturnType<typeof setTimeout> }
  private stopped = false
  private readonly theme: PortTheme

  constructor(theme: PortTheme) {
    this.theme = theme
  }

  private cancel() {
    if (!this.current) return
    const { worker, timer } = this.current
    this.current = undefined
    clearTimeout(timer)
    worker.onmessage = worker.onerror = worker.onmessageerror = null
    worker.terminate()
  }

  dispose() {
    this.cancel()
    this.stopped = true
    this.ready.clear()
  }

  approach(role: Role, distance2: number, required: boolean): Prepared | undefined {
    if (required || distance2 > 3200 ** 2) {
      if (this.current?.role === role) this.cancel()
      const part = this.ready.get(role)
      this.ready.delete(role)
      return required ? part : undefined
    }
    // Almost a second of lead at 2,140 m/s, with 500 m of hysteresis.
    if (this.stopped || this.current || this.ready.has(role) || distance2 > 2700 ** 2 ||
        typeof Worker === 'undefined') return
    try {
      const worker = new Worker(new URL('./fittings.worker.ts', import.meta.url), { type: 'module' })
      const failed = () => {
        if (this.current?.worker !== worker) return
        this.cancel()
        this.stopped = true
      }
      this.current = { worker, role, timer: setTimeout(failed, 5000) }
      worker.onerror = worker.onmessageerror = failed
      worker.onmessage = ({ data }: MessageEvent<Prepared | undefined>) => {
        if (this.current?.worker !== worker) return
        if (!data) return failed()
        this.cancel()
        this.ready.set(role, data)
      }
      worker.postMessage({ theme: this.theme, role } satisfies Order)
    } catch {
      this.cancel()
      this.stopped = true
    }
  }
}
