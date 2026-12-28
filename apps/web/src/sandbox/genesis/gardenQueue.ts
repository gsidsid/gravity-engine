import type { Grown, Order } from './pack.ts'

// One serial worker serves several groves and the shared plant stock.
// IDs and slot numbers are local to each owner. Cancel by request identity
// and preserve FIFO for survivors, including stock awaiting its first draw.
export function gardenQueue(post: (order: Order) => void) {
  type Job = { order: Order; done: (result: Grown) => void }
  const waiting = new Set<Job>()
  const flying: Job[] = []
  let closed = false
  let cancelled = 0
  function pump() {
    // One working, one ready for the interval before the next reply.
    while (flying.length < 2 && waiting.size) {
      const job = waiting.values().next().value!
      waiting.delete(job)
      flying.push(job)
      post(job.order)
    }
  }
  return {
    get queued() { return waiting.size },
    get sent() { return flying.length },
    get cancelled() { return cancelled },
    ask(order: Order, done: Job['done']) {
      if (closed) return () => false
      const job = { order, done }
      waiting.add(job)
      pump()
      // Once posted, a request owns its slot until its reply is consumed.
      return () => {
        if (!waiting.delete(job)) return false
        cancelled++
        return true
      }
    },
    receive(result: Grown) {
      const job = flying.shift()
      if (!job) return false
      job.done(result)
      pump()
      return true
    },
    dispose() {
      closed = true
      waiting.clear()
      flying.length = 0
    },
  }
}
