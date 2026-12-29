/**
 * During launch wait for a complete picture, then present it again with
 * controls exposed. Babylon submits at endFrame, after the render callback.
 * No waits or readbacks are scheduled during ordinary flight.
 */
export function launchFence(queue: Pick<GPUQueue, 'onSubmittedWorkDone'>, afterFrame: (callback: () => void) => void) {
  let generation = 0
  let pending = false
  let ready = false
  return {
    reset() {
      generation++
      pending = ready = false
    },
    pending: () => pending,
    submitted(complete: boolean) {
      if (pending) return false
      if (complete && ready) return true
      const token = generation
      pending = true
      afterFrame(() => {
        if (token !== generation) return
        const finish = (success: boolean) => {
          if (token !== generation) return
          pending = false
          ready = complete && success
        }
        queue.onSubmittedWorkDone().then(() => finish(true), () => finish(false))
      })
      return false
    },
  }
}
