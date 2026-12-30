import { pageTrace } from './flight-workers.mjs'

// Observe the actual engine callback through Babylon's requester. An
// extra rAF, especially one scheduled before a long frame, can itself
// advance the browser's next refresh. Never submit work or add fences.
export function pacingTimer(engine, trace, limit) {
  const ticks = trace.ticks = []
  const previous = engine.customAnimationFrameRequester
  const owner = previous?.framesInFlight == null ? engine : previous
  const pending = () => owner.framesInFlight ?? engine._framesInFlight
  const originalLimit = owner.maxFramesInFlight
  if (limit != null) owner.maxFramesInFlight = limit
  trace.queueLimit = owner.maxFramesInFlight
  trace.queueOwner = owner === engine ? 'Babylon' : 'flight'
  const request = previous?.requestAnimationFrame ?? requestAnimationFrame
  let current = {}, last
  // Observe the existing end-of-frame promise in this isolated fixture.
  // Resolution measures when the main thread can learn of completion.
  const queue = engine._device.queue
  const prior = Object.getOwnPropertyDescriptor(queue, 'onSubmittedWorkDone')
  const done = queue.onSubmittedWorkDone
  queue.onSubmittedWorkDone = function () {
    const fence = done.call(this)
    const row = current
    if (row.end == null) {
      last = fence.then(() => { row.completed = performance.now() }, () => { row.failed = true })
    }
    return fence
  }
  const observer = engine.customAnimationFrameRequester = {
    ...previous,
    cancelAnimationFrame: previous?.cancelAnimationFrame ?? cancelAnimationFrame,
    requestAnimationFrame(callback) {
      const requested = performance.now()
      return request(clock => {
        const tick = { requested, clock, at: performance.now(), pending: pending(),
          limit: owner.maxFramesInFlight, hidden: document.hidden }
        ticks.push(tick)
        try { callback(clock) }
        finally { tick.returned = performance.now() }
      })
    },
  }
  const start = engine.onBeginFrameObservable.add(() => {
    current = { begin: performance.now(), tick: ticks.length - 1, pending: pending() }
  })
  const finish = engine.onEndFrameObservable.add(() => {
    current.end = performance.now()
    current.inFlight = pending()
  })
  return {
    begin() {},
    end(frame) { if (frame) frame.pacing = current },
    close() {
      return new Promise(resolve => engine.onEndFrameObservable.addOnce(() => {
        if (engine.customAnimationFrameRequester === observer) engine.customAnimationFrameRequester = previous
        if (prior) Object.defineProperty(queue, 'onSubmittedWorkDone', prior)
        else delete queue.onSubmittedWorkDone
        owner.maxFramesInFlight = originalLimit
        start.remove()
        finish.remove()
        resolve(last)
      }))
    },
  }
}

const origin = 'flight-pacing-origin'
const compositor = ['BeginFrame', 'DrawFrame', 'DroppedFrame', 'FramePresented']
export function startPacingTrace(page) {
  return pageTrace(page, origin, e => compositor.includes(e.name) || e.name === 'FireAnimationFrame',
    ['disabled-by-default-devtools.timeline.frame'])
}

const round = value => Math.round(value * 1000) / 1000

// Thread occupancy includes preemption and waits. Merge nested tasks before
// intersecting the gaps, and only count the page's own renderer main thread.
function taskTrace({ events, start }, first, last) {
  const marker = events.find(e => e.name === origin)
  if (!marker) throw Error('Missing pacing trace clock')
  const zero = marker.ts / 1000 - start
  const tasks = [], draws = [], counts = { FireAnimationFrame: 0 }
  for (const { name, pid, tid, ts, dur, ph } of events) {
    if (pid !== marker.pid) continue
    const a = ts / 1000 - zero
    if (a >= last) continue
    if (a >= first && (compositor.includes(name) || (name === 'FireAnimationFrame' && tid === marker.tid)))
      counts[name] = (counts[name] ?? 0) + 1
    if (a >= first && name === 'DrawFrame') draws.push(a)
    if (tid !== marker.tid || name !== 'RunTask' || ph !== 'X' || !(dur > 0)) continue
    const b = a + dur / 1000
    if (b > first) tasks.push({ a, b })
  }
  if (!tasks.length) throw Error('No renderer main tasks in pacing trace')
  tasks.sort((x, y) => x.a - y.a)
  draws.sort((a, b) => a - b)
  let cursor = 0
  return {
    counts,
    drawIntervals: draws.length > 1 ? quantiles(draws.slice(1).map((t, i) => t - draws[i])) : undefined,
    occupied(from, to) {
      while (cursor < tasks.length && tasks[cursor].b <= from) cursor++
      let total = 0, end = from
      for (let i = cursor; i < tasks.length && tasks[i].a < to; i++) {
        const { a, b } = tasks[i]
        if (b <= end) continue
        total += Math.min(b, to) - Math.max(end, a)
        end = Math.min(to, b)
        if (end >= to) break
      }
      return total
    },
  }
}

function quantiles(values) {
  const sorted = values.sort((a, b) => a - b)
  const q = p => round(sorted[Math.ceil(sorted.length * p) - 1])
  return { n: sorted.length, mean: round(sorted.reduce((a, b) => a + b, 0) / sorted.length),
    p50: q(.5), p95: q(.95), max: q(1) }
}

export function pacingSummary(frames, ticks, trace) {
  const first = frames.findIndex(f => f.at >= 0)
  if (first < 1 || !ticks?.length) throw Error('Pacing requires a ready lead-in frame and rAF ticks')
  const start = frames[first - 1].pacing?.end, end = frames.at(-1).pacing?.end
  const main = trace && taskTrace(trace, start, end)
  const moving = frames.slice(first)
  let previous = frames[first - 1].pacing
  for (let i = first; i < frames.length; i++) {
    const frame = frames[i]
    const p = frame.pacing, tick = ticks[p?.tick]
    const prior = previous?.tick ?? -1
    if (!tick || p.tick <= prior || ![previous?.end, tick.at, tick.clock, tick.pending, tick.limit, p.begin,
      frame.frameBeganMs, frame.ms, frame.submittedAt, p.end, p.completed].every(Number.isFinite) ||
      p.failed || p.completed < p.end || !(tick.limit > 0) || tick.pending >= tick.limit ||
      previous.end > tick.at || tick.at > p.begin || p.begin > frame.frameBeganMs ||
      frame.frameBeganMs > frame.ms || frame.ms > p.end || frame.submittedAt > p.end)
      throw Error('Unmatched engine, rAF or canvas timing at frame ' + frame.frame)
    const skipped = ticks.slice(prior + 1, p.tick)
    const gap = p.begin - previous.end
    const row = p.ms = {
      period: p.end - previous.end, gap,
      beforeView: frame.frameBeganMs - p.begin, view: frame.ms - frame.frameBeganMs, tail: p.end - frame.ms,
      submitFromViewEnd: frame.submittedAt - frame.ms, rafAge: tick.at - tick.clock,
      beforeEngine: p.begin - tick.at, submitToCallback: p.completed - frame.submittedAt,
      beginToCallback: p.completed - p.begin,
    }
    if (main) {
      row.taskInGap = main.occupied(previous.end, p.begin)
      row.outsideTasks = Math.max(0, gap - row.taskInGap)
    }
    // At cap N, frame i can begin when the notification for i-N has
    // arrived. Exclude the launch overlap before a complete window exists.
    const release = frames[i - tick.limit]?.pacing?.completed
    if (Number.isFinite(release) && release <= p.begin) {
      row.queueFull = Math.max(0, release - previous.end)
      row.afterReady = gap - row.queueFull
    }
    for (const k in row) row[k] = round(row[k])
    p.skipped = skipped.length
    p.full = skipped.filter(t => t.limit > 0 && t.pending >= t.limit).length
    p.hidden = skipped.filter(t => t.hidden).length + Number(tick.hidden)
    previous = p
  }
  function summarize(group) {
    const sum = key => group.reduce((n, f) => n + f.pacing[key], 0)
    const durations = {}
    for (const frame of group) {
      for (const [key, value] of Object.entries(frame.pacing.ms)) (durations[key] ??= []).push(value)
    }
    for (const key in durations) durations[key] = quantiles(durations[key])
    return { frames: group.length, skipped: sum('skipped'), fullWhenSkipped: sum('full'),
      hiddenTicks: sum('hidden'), ms: durations }
  }
  const legs = Map.groupBy(moving.filter(f => f.zoomLeg != null), f => f.zoomLeg)
  return {
    units: 'Engine period in ms = gap + beforeView + view + tail. Submit offset is signed. Callback means CPU notification of GPU completion including scheduling delay. Gap = queueFull until cap allows + afterReady. Skip counts refer to observed engine rAF ticks. Chrome renderer events do not prove presentation. Task occupancy includes waits.',
    ...summarize(moving), rendererEvents: main?.counts, rendererDrawIntervalsMs: main?.drawIntervals,
    zoom: [...legs].map(([leg, group]) => ({ leg, ...summarize(group) })),
  }
}
