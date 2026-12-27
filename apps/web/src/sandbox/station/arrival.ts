import { buildHulls, type Hulls } from './hulls'

/** Begin in parallel with the ship, while the launch panel is up. A worker
 * that fails to start or stalls cannot strand a saved approach. */
export function prepareStation() {
  if (typeof Worker === 'undefined' || !(navigator.hardwareConcurrency >= 4)) return
  let worker: Worker | undefined
  let deadline: ReturnType<typeof setTimeout> | undefined
  let ready: Hulls | undefined
  let closed = false
  function stop() {
    clearTimeout(deadline)
    worker?.terminate()
    worker = undefined
  }
  try {
    worker = new Worker(new URL('./hulls.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return
  }
  worker.onmessage = ({ data }: MessageEvent<Hulls>) => {
    if (!worker) return
    stop()
    ready = data
  }
  worker.onerror = worker.onmessageerror = stop
  return {
    take() {
      if (closed) return
      if (worker) {
        // The first graphics context can occupy the main thread for seconds.
        // Only time out an order once the renderer is free to receive it.
        deadline ??= setTimeout(stop, 2000)
        return
      }
      closed = true
      const hulls = ready ?? buildHulls()
      ready = undefined
      return hulls
    },
    dispose() {
      closed = true
      stop()
      ready = undefined
    },
  }
}
