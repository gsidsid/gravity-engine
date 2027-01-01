import type { Scene } from '@babylonjs/core/scene.js'
import type { ApronModel } from './apronModel'
import type { Prepared } from './prepared'

export type Parcel = { part: Prepared; bytes: number }
type Ticket = { model: ApronModel; priority: number; bytes: number; ready?: Parcel }

// Hold at most one working set of nearby prototypes. A second landing
// site may be in preparation on the same scene. It shares this budget.
const limit = 24 * 1024 * 1024
const workshops = new WeakMap<Scene, ApronWork>()
export function apronWork(scene: Scene) {
  const prior = workshops.get(scene)
  if (prior) return prior
  const work = new ApronWork()
  workshops.set(scene, work)
  scene.onDisposeObservable.addOnce(() => work.dispose())
  return work
}

/** A yard owns the tickets for its models. Cancel them when it goes
 * away. Only a live demand can consume the reply, even across a seek. */
export class ApronWork {
  private worker?: Worker
  private timer?: ReturnType<typeof setTimeout>
  private stopped = false
  private queued = false
  private busy?: Ticket
  private installed = -1
  private readonly tickets = new Map<ApronModel, Ticket>()
  private readonly sizes = new WeakMap<ApronModel, number>()
  private bytes = 0

  private close() {
    clearTimeout(this.timer)
    if (this.worker) {
      this.worker.onmessage = this.worker.onerror = this.worker.onmessageerror = null
      this.worker.terminate()
      this.worker = undefined
    }
    this.busy = undefined
  }

  dispose() {
    this.close()
    this.stopped = true
    this.tickets.clear()
    this.bytes = 0
  }

  forget(model: ApronModel) {
    const ticket = this.tickets.get(model)
    if (!ticket) return
    this.tickets.delete(model)
    if (ticket.ready) this.bytes -= ticket.ready.bytes
    if (!this.tickets.size && this.busy) this.close()
  }

  /** Use the existing braking forecast and allow about one second
   * of travel before the actual detail radius. A late job leaves the
   * ordinary mesh in the draw list, including wheels and drive state.
   * Null admits one local rebuild if the worker itself is unavailable. */
  approach(model: ApronModel, radius: number, distance2: number, required: boolean, frame: number): Prepared | null | undefined {
    if (this.stopped || typeof Worker === 'undefined') {
      if (!required || this.installed === frame) return
      this.installed = frame
      return null
    }
    let ticket = this.tickets.get(model)
    if (!required && distance2 > (radius + (ticket ? 120 : 90)) ** 2) {
      if (ticket) this.forget(model)
      return
    }
    const distance = Math.sqrt(distance2)
    // Work on a close subject first, then the smallest gap to promotion.
    const priority = required ? distance - 1000 : distance < radius ? distance : 250 + distance - radius
    if (!ticket) {
      ticket = { model, priority, bytes: this.sizes.get(model) ?? 0 }
      this.tickets.set(model, ticket)
    } else ticket.priority = priority
    if (ticket.ready) {
      // Even a completed buffer needs a GPU upload. Braking can promote
      // a dozen different masters together. Spread these across frames.
      if (!required || this.installed === frame) return
      this.installed = frame
      this.forget(model)
      return ticket.ready.part
    }
    if (!this.busy && !this.queued) {
      // Finish scanning the whole yard before choosing the closest job.
      this.queued = true
      queueMicrotask(() => {
        this.queued = false
        this.next()
      })
    }
  }

  // If the first bake did not fit, wait for space or a closer approach.
  // In particular, a stationary camera must not repeatedly bake and
  // discard the next model just outside a full cache.
  private fits(ticket: Ticket) {
    let remaining = limit - this.bytes
    if (remaining >= ticket.bytes) return true
    for (const t of this.tickets.values()) {
      if (t.ready && t.priority > ticket.priority) remaining += t.ready.bytes
      if (remaining >= ticket.bytes) return true
    }
    return false
  }

  private next() {
    if (this.stopped || this.busy) return
    let order: Ticket | undefined
    for (const t of this.tickets.values()) {
      if (!t.ready && (!order || t.priority < order.priority) && this.fits(t)) order = t
    }
    if (!order) return
    clearTimeout(this.timer)
    const job = this.busy = order
    const failed = () => {
      if (this.busy !== job) return
      this.dispose()
    }
    try {
      const worker = this.worker ??= new Worker(new URL('./apronWork.worker.ts', import.meta.url), { type: 'module' })
      worker.onerror = worker.onmessageerror = failed
      this.timer = setTimeout(failed, 12_000)
      worker.onmessage = ({ data }: MessageEvent<Parcel>) => {
        if (this.busy !== job) return
        if (!data?.part || !(data.bytes > 0 && data.bytes <= limit)) return failed()
        clearTimeout(this.timer)
        this.busy = undefined
        if (this.tickets.get(job.model) === job) {
          this.sizes.set(job.model, data.bytes)
          job.bytes = data.bytes
          // A cold approach can arrive after another ticket has become
          // more important. Never evict a nearer drawing for a farther one.
          while (this.bytes + data.bytes > limit) {
            let last: Ticket | undefined
            for (const t of this.tickets.values()) {
              if (t.ready && t.priority > job.priority && (!last || t.priority > last.priority)) last = t
            }
            if (!last) break
            this.forget(last.model)
          }
          if (this.bytes + data.bytes <= limit) {
            job.ready = data
            this.bytes += data.bytes
          }
        }
        this.timer = setTimeout(() => this.close(), 5_000)
        this.next()
      }
      worker.postMessage(job.model)
    } catch { failed() }
  }
}
