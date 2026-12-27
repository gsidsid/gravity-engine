import type { PortTheme } from '../../berths/reserve'
import type { Prepared } from '../../port/prepared'
import type { Role } from './models'

export type Order = { theme: PortTheme; role: Role; room: number }
type Parcel = Prepared & { bytes: number }

// All berths of a role share their shell. Allow one job per active city,
// with at most 12 MiB of prepared geometry. The install remains synchronous
// when a jump, slow worker or unsupported host beats preparation.
export class QuayFittings {
  private readonly ready = new Map<Role, Parcel>()
  private readonly queued = new Set<Role>()
  private current?: { worker: Worker; role: Role; timer: ReturnType<typeof setTimeout> }
  private stopped = false
  private readonly theme: PortTheme

  constructor(theme: PortTheme) {
    this.theme = theme
  }

  private cancel() {
    this.queued.clear()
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
    const start = typeof role === 'number' ? 2200 : 1500
    if (required || distance2 > (start + 500) ** 2) {
      this.queued.delete(role)
      if (this.current?.role === role) this.cancel()
      const part = this.ready.get(role)
      this.ready.delete(role)
      return required ? part : undefined
    }
    // Terminals get 0.75 s at 2,140 m/s before the 600 m install.
    // Send smaller fittings through the same worker closer to the berth.
    if (this.stopped || this.ready.has(role) || distance2 > start ** 2 || typeof Worker === 'undefined') return
    if (!this.current) this.request(role)
    else if (this.current.role !== role) this.queued.add(role)
  }

  private request(role: Role, reuse?: Worker) {
    try {
      const worker = reuse ?? new Worker(new URL('./fittings.worker.ts', import.meta.url), { type: 'module' })
      const failed = () => {
        if (this.current !== job) return
        this.cancel()
        this.stopped = true
      }
      const job = this.current = { worker, role, timer: setTimeout(failed, 5000) }
      worker.onerror = worker.onmessageerror = failed
      worker.onmessage = ({ data }: MessageEvent<Parcel | undefined>) => {
        if (this.current !== job) return
        if (!data) return failed()
        this.ready.set(role, data)
        const next = [...this.queued].find(key => typeof key === 'number') ?? this.queued.values().next().value
        if (next === undefined) return this.cancel()
        this.queued.delete(next)
        clearTimeout(job.timer)
        this.request(next, worker)
      }
      let room = 12 * 1024 * 1024
      for (const part of this.ready.values()) room -= part.bytes
      worker.postMessage({ theme: this.theme, role, room } satisfies Order)
    } catch {
      this.cancel()
      this.stopped = true
    }
  }
}
