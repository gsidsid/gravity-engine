import { advance, patient, resumeOnReply, wait, type Slices } from './slices'

/** The first builder owns each turn until it has to wait for a worker.
 * Spend that gap on independent geometry. Keep the same parent budget and
 * notify the scheduler only when both builders are genuinely blocked. */
export function* alongside<A, B>(first: Slices<A>, second: Slices<B>, retire?: (value: A) => void): Slices<[A, B]> {
  if (!patient()) return [yield* first, yield* second]
  let wake: (() => void) | undefined
  function lane<T>(work: Slices<T>) {
    let blocked = false, done = false, value: T
    function* collect(): Slices<void> { value = yield* work }
    const steps = collect()
    const pause = () => { blocked = true }
    const resume = () => {
      if (!blocked) return
      blocked = false
      const notify = wake
      wake = undefined
      notify?.()
    }
    return {
      take() {
        if (blocked || done) return false
        done = advance(steps, 0, pause, resume)
        return true
      },
      get done() { return done },
      get result() { return value },
      retry() { blocked = false },
      close() { blocked = false; if (!done) steps.return() },
    }
  }
  const a = lane(first), b = lane(second)
  let installed = false
  try {
    while (!a.done || !b.done) {
      if (a.take() || b.take()) {
        yield
      } else {
        wake = resumeOnReply()
        yield wait
        wake = undefined
        a.retry()
        b.retry()
      }
    }
    installed = true
    return [a.result, b.result]
  } finally {
    wake = undefined
    if (!installed && a.done) retire?.(a.result)
    try { a.close() } finally { b.close() }
  }
}
