// During a GPU-process restart Chromium can briefly resolve requestAdapter
// with null. Babylon 9.40 also rejects with this string if the adapter
// disappears between the probe and its own request.
const noAdapter = 'Could not retrieve a WebGPU adapter (adapter is null or undefined).'
const backoff = [0, 100, 250, 500, 1000, 1500, 2000, 2000, 2000]

function pending<T>(task: Promise<T>, signal: AbortSignal, discard?: (value: T) => void) {
  return new Promise<T>((resolve, reject) => {
    const cancel = () => reject(signal.reason)
    signal.addEventListener('abort', cancel, { once: true })
    task.then(value => {
      if (signal.aborted) discard?.(value)
      else resolve(value)
    }).catch(reject).finally(() => signal.removeEventListener('abort', cancel))
    if (signal.aborted) cancel()
  })
}

/** Only called after device loss. Starting the first flight never probes or
 * retries. Once a device is requested its normal startup timeout applies. */
export async function recoverGraphics<T extends { dispose(): void }>(
  signal: AbortSignal,
  open: () => Promise<T>,
  probe = () => navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }),
): Promise<T> {
  const absent = new Error('The WebGPU adapter is still unavailable after graphics were interrupted.')
  const deadline = new AbortController()
  const waiting = AbortSignal.any([signal, deadline.signal])
  const timeout = setTimeout(() => deadline.abort(absent), 10_000)
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    for (const delay of backoff) {
      waiting.throwIfAborted()
      if (delay) await pending(new Promise<void>(done => { timer = setTimeout(done, delay) }), waiting)
      waiting.throwIfAborted()
      if (await pending(probe(), waiting) === null) continue
      waiting.throwIfAborted()
      try {
        // requestDevice cannot be canceled. Release any result arriving
        // after unmount, even when the caller has already stopped waiting.
        const engine = await pending(open(), signal, late => late.dispose())
        // The abort may also have run between fulfillment and this turn.
        if (signal.aborted) {
          engine.dispose()
          signal.throwIfAborted()
        }
        return engine
      } catch (error) {
        if (error !== noAdapter) throw error
      }
    }
    throw absent
  } finally {
    clearTimeout(timer)
    clearTimeout(timeout)
  }
}
