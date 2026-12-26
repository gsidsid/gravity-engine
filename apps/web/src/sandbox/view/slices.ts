/** Long work that pauses at every `yield`, so that a view can draw between two
 * pieces of it. The result is the same however the pieces are spread. */
export type Slices<T> = Generator<void, T, void>

/** What a builder leaves behind. */
export type Built<F extends (...input: never[]) => Slices<unknown>> =
  ReturnType<F> extends Slices<infer T> ? T : never

/** Do all of it at once. */
export function finish<T>(work: Slices<T>): T {
  for (;;) {
    const piece = work.next()
    if (piece.done) return piece.value
  }
}

/** Do pieces until `spare` milliseconds have passed. True once all is done. */
export function advance(work: Slices<unknown>, spare: number, available?: () => boolean): boolean {
  const end = performance.now() + spare
  do if (work.next().done) return true
  while (performance.now() < end && (!available || available()))
  return false
}
