import { patient, resumeOnReply, wait, type Slices } from '../view/slices.ts'
import type { bakeSlices } from './occlusion.ts'

type Encoding = Parameters<typeof bakeSlices>[5]
type Light = ReturnType<typeof bakeSlices> extends Slices<infer L> ? L : never
/** Doubles, so that a bake elsewhere is the bake here to the last bit. */
export type Bake = {
  id: number
  pos: Float64Array
  tri: Uint32Array
  norm: Float64Array
  rgba?: Float64Array
  span: number
  encoding?: Encoding
}
/** `sky` is the fourth channel of the colours. */
export type Baked = { id: number; sky: Float64Array; light: Light }
export type Ticket = { done?: { sky: Float64Array | Float32Array; light: Light }; failed?: boolean; resume?: () => void }

/** Seconds without work after which the threads end. */
const idle = 5
let threads: Worker[] = [],
  turn = 0,
  count = 0,
  rest: ReturnType<typeof setTimeout> | undefined
const open = new Map<number, Ticket>()

function hire() {
  clearTimeout(rest)
  if (threads.length) return
  const size = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) >> 1))
  threads = Array.from({ length: size }, () => {
    const worker = new Worker(new URL('./bake.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Baked>) => {
      const ticket = open.get(data.id)
      if (ticket) {
        ticket.done = data
        ticket.resume?.()
      }
      open.delete(data.id)
      if (!open.size) rest = setTimeout(leave, 1000 * idle)
    }
    // Whoever waits bakes it here instead.
    worker.onerror = () => {
      for (const ticket of open.values()) {
        ticket.failed = true
        ticket.resume?.()
      }
      open.clear()
      leave()
    }
    return worker
  })
}
function leave() {
  for (const worker of threads) worker.terminate()
  threads = []
}

/** Bake on another thread, if the work that asks can wait for it. The arrays
 * must stay as they are until the ticket is used. */
export function order(
  pos: number[],
  tri: number[],
  norm: number[],
  rgba: number[],
  span: number,
  encoding?: Encoding,
): Ticket | undefined {
  if (!patient() || typeof Worker === 'undefined') return
  hire()
  const ticket: Ticket = {},
    id = count++
  open.set(id, ticket)
  const bake: Bake = {
    id,
    pos: new Float64Array(pos),
    tri: new Uint32Array(tri),
    norm: new Float64Array(norm),
    // Only the coloured bounce needs albedo. The sky is returned in
    // its own channel and merged into the original paint by collect().
    rgba: encoding ? new Float64Array(rgba) : undefined,
    span,
    encoding,
  }
  const transfer = [bake.pos.buffer, bake.tri.buffer, bake.norm.buffer]
  if (bake.rgba) transfer.push(bake.rgba.buffer)
  threads[turn++ % threads.length].postMessage(bake, transfer)
  return ticket
}

/** Wait for a bake and write its share of the sky into the colours. False if
 * it never comes. */
export function* collect(ticket: Ticket, rgba: number[]): Slices<{ light: Light } | false> {
  while (!ticket.done && !ticket.failed) {
    // Work that is suddenly wanted at once can't.
    if (!patient()) return false
    ticket.resume = resumeOnReply()
    try { yield wait } finally { ticket.resume = undefined }
  }
  if (!ticket.done) return false
  const { sky, light } = ticket.done
  for (let i = 0; i < sky.length; i++) rgba[4 * i + 3] = sky[i]
  return { light }
}
