import type { Slices } from '../view/slices.ts'

type Resource = { dispose(): void }
type Claim = (...items: (Resource | undefined)[]) => void

/** The survey root already owns its child meshes. Textures, streams and
 * workers have no owner until their builder returns. If the flight leaves
 * mid-build, unwind them in reverse order before the root is discarded. */
export function assembling<Args extends unknown[], Result>(build: (claim: Claim, ...args: Args) => Slices<Result>) {
  return function* (...args: Args): Slices<Result> {
    const pending: Resource[] = []
    const claim: Claim = (...items) => {
      for (const item of items) if (item) pending.push(item)
    }
    try {
      const result = yield* build(claim, ...args)
      pending.length = 0
      return result
    } finally {
      while (pending.length) pending.pop()!.dispose()
    }
  }
}
