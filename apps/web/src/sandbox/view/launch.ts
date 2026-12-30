import { preflight } from './preflight.ts'

/** The cover allows the renderer to compile a layout or generate assets
 * without also lighting a scene. Only a confirmed complete picture may
 * release it. Ordinary flight does not wait or read the queue. */
export function launchFence(
  queue: Pick<GPUQueue, 'onSubmittedWorkDone'>,
  afterFrame: (callback: () => void) => void,
  paint: (previousMs?: number) => boolean = () => false,
) {
  const opening = preflight()
  let generation = 0, pending = false, ready = false
  let feedback: number | undefined

  function submitted(complete: boolean, materials = false) {
    if (pending) return false
    if (complete && ready) return true
    const token = generation
    pending = true
    afterFrame(() => {
      if (token !== generation) return
      const start = materials ? performance.now() : 0
      const finish = (success: boolean) => {
        if (token !== generation) return
        pending = false
        ready = complete && success
        // This includes callback delay. Use it only to size the next
        // generation job, never as a measurement of GPU execution time.
        if (materials && success) feedback = performance.now() - start
      }
      queue.onSubmittedWorkDone().then(() => finish(true), () => finish(false))
    })
    return false
  }

  return {
    reset() {
      generation++
      pending = ready = false
      feedback = undefined
      opening.reset()
    },
    pending: () => pending,
    camera(now: number, assembling: boolean, port: boolean, populated: boolean, cockpit: boolean) {
      if (pending) return false
      const sample = feedback
      feedback = undefined
      if (paint(sample)) return submitted(false, true)
      return !assembling || opening.draw(now, port, populated, cockpit)
    },
    submitted(complete: boolean) { return submitted(complete) },
  }
}
