import { buffers, planar, type Eye, type Order, type Packet, type Place, type Woods } from './plantingLane.ts'
import { maskSize, maskExtent } from './groundcover.ts'

const snap = (n: number) => Math.round(n / 8) * 8
export function pose(eye: Eye): Place {
  const x = snap(eye.x), y = snap(eye.y), z = snap(eye.z)
  const { angle, low, sun } = eye
  const context = [angle, low, sun.x, sun.y, sun.z].join(' ')
  return { x, y, z, angle, low, sun, context, key: [x, y, z, context].join(' ') }
}
const distance = (a: Eye, b: Eye) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
// Quarter-radian heading bins wrap across +/- pi. The all-round and
// directional selections are different layers, not adjacent bins.
function turn(a: Eye, b: Eye) {
  if (a.angle === b.angle) return 0
  if (a.angle === null || b.angle === null) return Infinity
  const bins = Math.abs(a.angle - b.angle)
  return Math.min(bins, Math.abs(8 * Math.PI - bins))
}
function light(a: Eye, b: Eye) {
  return Math.hypot(a.sun.x - b.sun.x, a.sun.y - b.sun.y, a.sun.z - b.sun.z)
}
function cut(a: Eye, b: Eye) {
  return a.low !== b.low || turn(a, b) > 2 || light(a, b) > .035 || distance(a, b) >= maskExtent / 2
}
function improves(next: Place, visible: Place, eye: Eye) {
  const ahead = distance(next, eye), behind = distance(visible, eye)
  if (ahead !== behind) return ahead < behind
  // A continuous pan or changing daylight can make progress while the
  // camera is stationary. Never backtrack when the player stops or turns.
  return turn(next, eye) < turn(visible, eye) ||
    (turn(next, eye) === turn(visible, eye) && light(next, eye) < light(visible, eye))
}

// At most one outstanding transfer. Demand replaces the pending pose,
// never a queue of camera positions. A prediction must match a real
// request before it can replace anything the player sees.
export function delivery(
  send: (p: Place, spare?: Packet) => void,
  initial?: Packet,
  lead = true,
) {
  let live = initial, spare: Packet | undefined, done: Packet | undefined, guess: Packet | undefined
  // A short zoom excursion can cross the floor cutoff twice in a few
  // frames. Reuse only previously requested results, including the
  // complete sun and layer key. Never detach the last texture on a climb.
  const saved: Packet[] = []
  let parked = false
  let flight: { p: Place; epoch: number; demanded: boolean } | undefined
  let forecast: Place | undefined, last: Eye | undefined, demand = initial?.p
  let epoch = 0, shown = 0, disposed = false
  const counts = { posts: 0, speculated: 0, hits: 0, ignored: 0, drops: 0, superseded: 0, returns: 0, published: 0 }
  function release(packet?: Packet) {
    if (packet) spare = packet
  }
  function remember(packet?: Packet) {
    if (!packet) return
    if (packet.p.key === live?.p.key || saved.some(b => b.p.key === packet.p.key)) release(packet)
    else saved.push(packet)
  }
  function pump() {
    if (disposed || flight || !demand) return
    const exact = (shown === epoch && live?.p.key === demand.key) || done?.p.key === demand.key
    const p = exact ? forecast : demand
    if (!p || (exact && (guess?.p.key === p.key || saved.some(b => b.p.key === p.key)))) return
    counts.posts++
    if (exact) counts.speculated++
    flight = { p, epoch, demanded: !exact }
    // At most four packets including the one in transit. A change of
    // direction trades an old return for fresh work in the same pool.
    const held = Number(!!live) + Number(!!done) + Number(!!guess) + saved.length
    const recycle = spare ?? (held >= 4 ? saved.shift() : undefined)
    spare = undefined
    send(p, recycle)
  }
  function clear() {
    epoch++
    if (flight) flight.demanded = false
    saved.length = 0
    parked = false
    live = spare = done = guess = undefined
    forecast = demand = last = undefined
  }
  return {
    counts, clear,
    get busy() { return !!flight },
    get live() { return live },
    get retained() { return [live, done, guess, spare, ...saved].filter(Boolean) },
    suspend() {
      epoch++
      parked = true
      remember(done)
      release(guess)
      done = guess = undefined
      forecast = demand = last = undefined
    },
    receive(packet: Packet) {
      if (disposed) return
      if (!flight || flight.p.key !== packet.p.key) throw Error('Unexpected planting reply')
      if (flight.epoch !== epoch) {
        counts.ignored++
        if (flight.demanded && packet.p.key !== demand?.key) remember(packet)
        else if (demand) release(packet)
      } else if (flight.demanded) {
        release(done)
        done = packet
      } else if (packet.p.key === forecast?.key) {
        release(guess)
        guess = packet
      } else {
        counts.drops++
        release(packet)
      }
      flight = undefined
      pump()
    },
    submit(eye: Eye, present?: (packet: Packet) => void) {
      if (disposed) throw Error('Closed delivery')
      const requested = pose(eye)
      const jump = !!last && cut(eye, last)
      if (jump) {
        epoch++
        remember(done)
        done = undefined
        release(guess)
        guess = undefined
      }
      if (live?.p.key === requested.key) {
        if (parked) {
          present?.(live)
          counts.published++
          counts.returns++
          parked = false
        }
        shown = epoch
      } else if (saved.length) {
        const i = saved.findIndex(b => b.p.key === requested.key)
        if (i >= 0) {
          release(done)
          done = saved.splice(i, 1)[0]
          counts.returns++
        }
      }
      if (flight && flight.p.key !== requested.key && demand?.key !== requested.key) counts.superseded++
      demand = requested
      if (flight?.epoch === epoch && flight.p.key === demand.key) flight.demanded = true
      if (guess) {
        if (guess.p.key === demand.key) {
          release(done)
          done = guess
          counts.hits++
        } else {
          release(guess)
          counts.drops++
        }
        guess = undefined
      }
      if (done) {
        // With continuous movement a requested, newer bed can fill the
        // gap until the latest one arrives. A reversal must not go back.
        if (done.p.key === demand.key || (!cut(done.p, eye) &&
            (!live || shown !== epoch || (live.p.key !== demand.key && improves(done.p, live.p, eye))))) {
          // Replace *all* references, including the context-restore copy,
          // before returning the old backing store to the worker.
          present?.(done)
          counts.published++
          const previous = live
          live = done
          if (jump || parked) remember(previous)
          else release(previous)
          parked = false
          shown = epoch
        } else release(done)
        done = undefined
      }
      forecast = undefined
      if (lead && !jump && last) {
        const next = pose({ ...eye, x: 2 * eye.x - last.x, y: 2 * eye.y - last.y, z: 2 * eye.z - last.z })
        if (next.key !== demand.key) forecast = next
      }
      last = eye
      pump()
      return live
    },
    dispose() {
      disposed = true
      clear()
      flight = undefined
    },
  }
}

/** A retained survey worker is optional. A failed handoff or silent worker
 * falls back to the regular sliced generator. */
export function plantingPlan(worker: Worker, patches: Woods, now = () => performance.now()) {
  const stats = { active: false, outstanding: 0, published: 0, fallback: 0, requests: 0, hits: 0, returns: 0,
    reason: '', maxWaitMs: 0, turns: 0 }
  let stopped = false, sent = 0, remaining = 0
  const page = globalThis.document
  let timer: ReturnType<typeof setTimeout> | undefined
  function reset() {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    stats.turns = 0
  }
  // A long draw can hold the main thread for seconds with a valid reply
  // already queued. Require three distinct foreground updates separated
  // by actual task boundaries before declaring this request unanswered.
  // Ordinary frames and paused views schedule no watchdog work.
  function check() {
    if (!line.busy || page?.hidden) return
    const age = now() - sent
    stats.maxWaitMs = Math.max(stats.maxWaitMs, age)
    if (age < 1000 || timer !== undefined) return
    if (stats.turns >= 3) return fail('timeout')
    timer = setTimeout(() => {
      timer = undefined
      if (!page?.hidden && stats.active && line.busy) stats.turns++
    }, 0)
  }
  const line = delivery((p, spare) => {
    const roots = planar(patches, p)
    sent = now()
    stats.outstanding = 1
    stats.requests++
    try {
      worker.postMessage({ p, roots, spare } satisfies Order, [roots.buffer, ...buffers(spare)])
    } catch { fail('post') }
  })
  function fail(reason: string) {
    if (stopped) return
    stats.reason = reason
    stats.fallback++
    dispose()
  }
  const unreadable = () => fail('messageerror')
  function dispose() {
    if (stopped) return
    stopped = true
    stats.active = false
    stats.outstanding = 0
    if (timer !== undefined) clearTimeout(timer)
    page?.removeEventListener?.('visibilitychange', reset)
    line.dispose()
    worker.onmessage = worker.onerror = null
    worker.removeEventListener('messageerror', unreadable)
    worker.terminate()
  }
  page?.addEventListener?.('visibilitychange', reset)
  worker.onerror = () => fail('worker')
  worker.addEventListener('messageerror', unreadable)
  worker.onmessage = ({ data }: MessageEvent<Packet>) => {
    if (stopped) return
    try {
      reset()
      stats.maxWaitMs = Math.max(stats.maxWaitMs, now() - sent)
      const { mask, records, ends } = data
      if (!(mask instanceof Uint8Array) || mask.length !== maskSize * maskSize * 2 ||
        !(records instanceof Float32Array) || !Array.isArray(ends) || ends.length !== 4 ||
        ends.some((end, i) => !Number.isInteger(end) || end % 8 || end < (ends[i - 1] ?? 0) || end > records.length))
        return fail('payload')
      stats.outstanding = 0
      line.receive(data)
    } catch { fail('reply') }
  }
  return {
    dispose, stats,
    clear() { reset(); remaining = 0; line.clear(); stats.active = false },
    above() {
      if (stats.active) {
        reset()
        line.suspend()
        remaining = 24
        stats.active = false
      } else if (remaining && --remaining === 0) line.clear()
    },
    update(eye: Eye, show: (packet: Packet) => void) {
      if (stopped) return false
      stats.active = true
      line.submit(eye, show)
      stats.published = line.counts.published
      stats.hits = line.counts.hits
      stats.returns = line.counts.returns
      check()
      return !stopped
    },
  }
}
