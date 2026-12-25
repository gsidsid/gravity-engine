import type { Plan, Observation, Intent, Response } from './model'

export function current(q: Intent, reply: Response) {
  return (
    q.generation === reply.generation && q.request === reply.request && q.revision === reply.revision
  )
}

// This cursor only plays back a private branch. It has no authority channel.
export function createSession(
  publish: (frame: Observation, plan: Plan) => void,
  status: (message: string) => void,
) {
  let live: Worker | undefined, plot: Worker | undefined
  let closed = false
  let generation = 0,
    request = 0,
    cursor = 0,
    period = 0,
    speed = 0,
    origin = 0,
    timer = 0,
    revision = ''
  let queued: number | undefined,
    pending: Intent | undefined,
    plan: Plan,
    baseline: Observation | undefined
  const spawn = () => new Worker(new URL('./orbit.worker.ts', import.meta.url), { type: 'module' })
  function intent(at: number, samples: number, source: Intent['source']): Intent {
    return {
      type: 'sample',
      revision,
      generation,
      request: ++request,
      at_us: String(Math.round(at)),
      plan,
      samples,
      source,
    }
  }
  function stop() {
    clearInterval(timer)
    speed = 0
    queued = undefined
  }
  function fail(reason: string) {
    stop()
    plot?.terminate()
    plot = undefined
    live?.terminate()
    live = undefined
    baseline = undefined
    pending = undefined
    status(reason)
  }
  function sample(at: number) {
    if (!baseline || !live) return
    if (pending) {
      queued = at
      return
    }
    pending = intent(at, 0, 'playback')
    live.postMessage(pending)
  }
  function seek(at: number) {
    stop()
    if (!baseline) return
    cursor = Math.min(period, Math.max(0, at))
    sample(cursor)
  }
  function play(rate: number) {
    stop()
    if (!baseline || rate <= 0) return
    origin = performance.now()
    speed = rate
    const from = cursor
    timer = window.setInterval(() => {
      if (pending) return
      cursor = (from + (performance.now() - origin) * 1000 * speed) % period
      sample(cursor)
    }, 1000 / 30)
  }
  function configure(next: Plan, at_us = 0) {
    if (closed) return
    stop()
    generation++
    pending = undefined
    plot?.terminate()
    live?.terminate()
    live = undefined
    plan = next
    revision = JSON.stringify(next)
    baseline = undefined
    status('Computing path')
    const worker = (plot = spawn())
    const q = intent(at_us, 512, 'forecast')
    worker.onmessage = ({ data }: MessageEvent<Response>) => {
      if (worker !== plot || !current(q, data)) return
      if ('error' in data) return fail(data.error)
      baseline = data
      period = Number(data.period_us)
      cursor = Number(data.at_us)
      publish(data, plan)
      if (worker !== plot) return
      status('')
      // Transfer the completed forecast worker to playback; an edit always
      // gets an isolated worker and cancels any prior forecast.
      live = worker
      plot = undefined
      worker.onmessage = ({ data }: MessageEvent<Response>) => {
        if (!pending || !current(pending, data) || worker !== live) return
        pending = undefined
        if (queued !== undefined) {
          const at = queued
          queued = undefined
          sample(at)
          return
        }
        if ('error' in data) return fail(data.error)
        publish(data, plan)
      }
    }
    worker.onmessageerror = worker.onerror = () => {
      if (worker === plot || worker === live) fail('Worker unavailable')
    }
    worker.postMessage(q)
  }
  return {
    configure,
    seek,
    play,
    stop,
    playing: () => speed > 0,
    dispose() {
      closed = true
      stop()
      pending = undefined
      baseline = undefined
      live?.terminate()
      plot?.terminate()
      live = plot = undefined
    },
  }
}
