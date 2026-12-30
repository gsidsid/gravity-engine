import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'

type Request = {
  id: number
  handle: number
  frame: FrameRequestCallback
  clock: number
  held: boolean
}

/** One request per browser pulse. If the queue is full, keep the request
 * until the oldest frame retires. Start ready frames after paint as well.
 * Drawing inside the next rAF can overwrite a just-resumed canvas image
 * before the browser composites it. */
export function frameQueue(engine: WebGPUEngine, fail: (reason: unknown) => void) {
  const page = engine.getHostWindow()
  const limit = engine.maxFramesInFlight
  if (!page || engine.customAnimationFrameRequester || engine.activeRenderLoops.length ||
      !Number.isInteger(limit) || limit <= 0)
    throw Error('Flight requires its own bounded browser animation loop')

  const host = page, queue = engine._device.queue, pulse = new MessageChannel()
  let request: Request | undefined, pending = 0, serial = 0, stopped = false

  function run(id: number) {
    if (!request || request.id !== id) return
    // A tab can be hidden after rAF but before the GPU notification.
    if (host.document.hidden) {
      request.held = false
      arm(request)
      return
    }
    const { frame, clock } = request
    request = undefined
    try { frame(clock) } catch (error) { fail(error) }
  }

  function arm(next: Request) {
    next.handle = host.requestAnimationFrame(clock => {
      if (request !== next) return
      next.clock = clock
      next.held = pending >= owner.maxFramesInFlight
      if (!next.held) pulse.port2.postMessage(next.id)
    })
  }
  pulse.port1.onmessage = event => run(event.data)
  const owner = {
    maxFramesInFlight: limit,
    get framesInFlight() { return pending },
    requestAnimationFrame(frame: FrameRequestCallback) {
      if (request || stopped) throw Error('Unexpected concurrent flight animation request')
      request = { id: ++serial, frame, handle: 0, clock: 0, held: false }
      arm(request)
      return request.id
    },
    cancelAnimationFrame(id: number) {
      if (request?.id !== id) return
      host.cancelAnimationFrame(request.handle)
      request = undefined
    },
  }

  function released() {
    pending--
    if (request?.held && pending < owner.maxFramesInFlight) run(request.id)
  }
  function rejected(reason: unknown) {
    pending--
    if (!stopped) fail(reason)
  }

  // Move the cap from Babylon's polling loop to this requester. A single
  // completion per flush both bounds the queue and wakes a held request.
  engine.customAnimationFrameRequester = owner
  engine.maxFramesInFlight = 0
  const end = engine.onEndFrameObservable.add(() => {
    pending++
    void queue.onSubmittedWorkDone().then(released, rejected)
  })
  return () => {
    if (stopped) return
    stopped = true
    end.remove()
    if (request) owner.cancelAnimationFrame(request.id)
    pulse.port1.close()
    pulse.port2.close()
    if (engine.customAnimationFrameRequester === owner) engine.customAnimationFrameRequester = null
    engine.maxFramesInFlight = limit
  }
}
