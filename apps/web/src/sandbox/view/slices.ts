/** Long work that pauses at every `yield`, so that a view can draw between two
 * pieces of it. The result is the same however the pieces are spread. */
export type Slices<T> = Generator<void | typeof wait, T, void>
/** Yielded instead of nothing by work that has to wait for another thread.
 * Retry on the next frame or when the worker sends its result. */
export const wait = 'wait'
let waits = false
let signal: (() => void) | undefined
/** A worker may let the current scheduler know its result has arrived.
 * Capture the callback only for the duration of a real wait. */
export const resumeOnReply = () => signal
/** Whether the work that runs now is done in pieces and so may wait. */
export const patient = () => waits
function next<T>(work: Slices<T>, may: boolean, notify?: () => void) {
  const before = waits, previous = signal
  signal = notify
  waits = may
  try {
    return work.next()
  } finally {
    waits = before
    signal = previous
  }
}

/** What a builder leaves behind. */
export type Built<F extends (...input: never[]) => Slices<unknown>> =
  ReturnType<F> extends Slices<infer T> ? T : never

/** Do all of it at once. */
export function finish<T>(work: Slices<T>): T {
  for (;;) {
    const piece = next(work, false)
    if (piece.done) return piece.value
  }
}

/** Do pieces until `spare` milliseconds have passed. True once all is done. */
export function advance(work: Slices<unknown>, spare: number, waiting?: () => void, notify?: () => void): boolean {
  const end = performance.now() + spare
  do {
    const piece = next(work, true, notify)
    if (piece.done) return true
    if (piece.value === wait) {
      waiting?.()
      return false
    }
  } while (performance.now() < end)
  return false
}

/** Items from `take`, each asked for by calling the result. A few are taken ahead,
 * so that another thread can work on them. While that isn't `done` with the first
 * one, more are taken, up to `most`, as this thread has nothing better to do. */
export function inAdvance<T>(take: () => T | undefined, done: (item: T) => boolean, least = 6, most = 60) {
  const line: T[] = []
  let more = true
  return function* (): Slices<T | undefined> {
    while (more && line.length <= (!patient() ? 0 : line.length && !done(line[0]) ? most : least)) {
      const item = take()
      if (item === undefined) more = false
      else line.push(item)
      yield
    }
    return line.shift()
  }
}
