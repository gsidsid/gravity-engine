import type { Prepared } from '../port/prepared'
import { patient, resumeOnReply, wait, type Slices } from './slices'
import type { StreetModel } from './streetModels'
import { primeWalls } from './streetWarm'
import { primeStreetSky, type SkyBook } from './streetSky'
import { primePaths } from '../urban/paths'

type Ticket = { part?: Prepared, resume?: () => void }
// The ordinary geometry bakers are still busy. Use at most one additional
// thread across overlapping settlements, and none on a small machine.
let busy = false
const ahead = 8

export function primeStreets(theme: StreetModel['theme']) {
  if (!busy) {
    primeWalls(theme)
    if (typeof Worker !== 'undefined') primeStreetSky(theme)
  }
}

// The port and air traffic still have to assemble. Prepare CPU drawings
// during that interval without advancing any mesh, material or reveal. On
// smaller hosts borrow only one thread and never wait for it to catch up.
export function primeArrival(root: Parameters<typeof primePaths>[0], plan: Parameters<typeof primePaths>[1],
  theme: StreetModel['theme']) {
  if (busy || !plan.capital || root.isDisposed() ||
      root.getScene().getEngine().getRenderingCanvas()?.dataset.launch !== 'preparing') return
  const cores = globalThis.navigator?.hardwareConcurrency ?? 0
  if (cores >= 6) {
    primePaths(root, plan, theme)
    return
  }
  const memory = (globalThis.navigator as { deviceMemory?: number } | undefined)?.deviceMemory
  if (cores < 3 || !memory || memory < 4) return
  let early = true
  primeWalls(theme, { root, done() {
    if (early && !root.isDisposed()) primePaths(root, plan, theme, true)
  } })
  // Once the ordinary builders have taken their path queue, a new one
  // would duplicate local work and have no consumer.
  return () => { early = false }
}

export class StreetQueue {
  private worker?: Worker
  private cursor = 0
  private pending = 0
  private readonly designs: StreetModel[]
  private readonly sky?: SkyBook
  private readonly tickets = new Map<StreetModel, Ticket>()
  private readonly inline = new Set<StreetModel>()

  constructor(designs: StreetModel[], sky?: SkyBook) {
    this.designs = designs
    this.sky = sky
    if (!designs.length || busy || !patient() || typeof Worker === 'undefined' ||
      (globalThis.navigator?.hardwareConcurrency ?? 0) < 6) return
    try {
      const worker = this.worker = new Worker(new URL('./streetModels.worker.ts', import.meta.url), { type: 'module' })
      busy = true
      worker.onmessage = ({ data: { id, part } }: MessageEvent<{ id: number, part: Prepared }>) => {
        const ticket = this.tickets.get(designs[id])
        if (!ticket || ticket.part) return
        ticket.part = part
        this.pending--
        const resume = ticket.resume
        ticket.resume = undefined
        this.fill()
        resume?.()
      }
      worker.onerror = worker.onmessageerror = () => this.failed()
      this.fill()
    } catch {
      this.failed()
    }
  }

  private fill() {
    try {
      while (this.worker && this.cursor < this.designs.length && this.tickets.size < ahead) {
        const id = this.cursor, design = this.designs[id]
        // A street wall can take tens of milliseconds to finish. Never
        // queue a second one behind it when other bakers are available.
        if (this.pending >= (design.level ? 1 : 4)) return
        this.cursor++
        if (this.inline.delete(design)) continue
        this.pending++
        this.tickets.set(design, {})
        // A subarray would clone the backing store for the entire city.
        // Transfer just this drawing without detaching the live book.
        const sky = this.sky?.get(design)?.slice()
        if (sky) this.worker.postMessage({ id, design, sky }, [sky.buffer])
        else this.worker.postMessage({ id, design })
      }
    } catch {
      this.failed()
    }
  }

  /** If the scene reaches a drawing first, use the ordinary bake pool.
   * Never let that same model start on the extra worker later. */
  claim(design?: StreetModel) {
    if (!design || !this.worker) return false
    if (this.tickets.has(design)) return true
    this.inline.add(design)
    return false
  }

  ready(design?: StreetModel) {
    return !!design && !!this.tickets.get(design)?.part
  }

  // Consume a result only when its turn comes. Upload order also determines
  // lighting and the one model that will replace each distant silhouette.
  *take(design: StreetModel): Slices<Prepared | undefined> {
    const ticket = this.tickets.get(design)
    if (!ticket) return
    const end = performance.now() + 12_000
    while (this.worker && !ticket.part) {
      if (!patient() || performance.now() >= end) {
        this.dispose()
        return
      }
      ticket.resume = resumeOnReply()
      try { yield wait } finally { ticket.resume = undefined }
    }
    this.tickets.delete(design)
    this.fill()
    return ticket.part
  }

  private failed() {
    // Only the model at the head can be blocking the caller. A worker
    // error needs the same wakeup as a reply so the fallback can start.
    const resume = Array.from(this.tickets.values()).find(t => t.resume)?.resume
    this.dispose()
    resume?.()
  }

  dispose() {
    if (!this.worker) return
    this.worker.onmessage = this.worker.onerror = this.worker.onmessageerror = null
    this.worker.terminate()
    this.worker = undefined
    this.tickets.clear()
    this.inline.clear()
    busy = false
  }
}
