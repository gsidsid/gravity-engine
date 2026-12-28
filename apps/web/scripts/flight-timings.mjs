// Serialized into the recording page. Use at most one TIME_ELAPSED query
// per frame, rotating through the whole frame and each contiguous region.
// An odd period also samples both history buffers and all four ray offsets.
export function flightTimings(timer, { now = () => performance.now(), draws } = {}) {
  const names = ['update', 'opaque', 'trace', 'denoise', 'shade', 'transparent', 'resolve', 'finish']
  let turn = 0, selected, stages, index, since, previous
  function finishStage() {
    const name = names[index]
    const sample = stages[name] = { wallMs: now() - since }
    if (selected === name) timer?.end(sample)
    // Babylon accumulates this counter until an instrumentation client
    // resets it. Take deltas without changing any other client's readings.
    const count = draws?.()
    if (Number.isFinite(count) && count >= previous) sample.draws = count - previous
    previous = count
  }
  return {
    begin() {
      // A skipped draw must not leave a query open across animation turns.
      if (stages) timer?.end()
      stages = {}
      index = 0
      const slot = turn++ % (names.length + 1)
      selected = slot === 0 ? undefined : names[slot - 1]
      if (!selected || selected === names[0]) timer?.begin()
      previous = draws?.()
      since = now()
    },
    mark(name) {
      if (!stages) return
      if (name !== names[index + 1]) throw Error('Unexpected flight stage ' + name + ' after ' + names[index])
      finishStage()
      index++
      if (selected === name) timer?.begin()
      since = now()
    },
    end(frame) {
      if (!stages) return
      if (frame && index === names.length - 1) {
        finishStage()
        if (!selected) timer?.end(frame)
        frame.stages = stages
      } else {
        timer?.end()
        if (frame && index === 0) throw Error('Missing flight stages. Rebuild renderer-fixture.mjs with --timings')
      }
      stages = undefined
    },
    poll() { return timer?.poll() },
    close() { timer?.close() },
  }
}

export function timingSummary(frames) {
  const route = frames.filter(f => f.at >= 0)
  const complete = route.filter(f => f.stages)
  const stats = (values, unit = 'Ms') => {
    const sorted = values.filter(Number.isFinite).sort((a,b) => a-b)
    const at = q => sorted[Math.ceil(q * sorted.length) - 1] ?? null
    return { samples: sorted.length, ['p50'+unit]: at(.5), ['p95'+unit]: at(.95) }
  }
  const stages = {}
  for (const name of Object.keys(complete[0]?.stages ?? {})) {
    stages[name] = {
      wall: stats(complete.map(f => f.stages[name].wallMs)),
      gpu: stats(complete.map(f => f.stages[name].gpuMs)),
      draws: stats(complete.map(f => f.stages[name].draws), ''),
    }
  }
  // Pair timestamps from adjacent submissions before computing quantiles.
  // Between them the HUD, browser, pilot and driver can all do work.
  // Elapsed GPU queries can overlap both parts of this interval.
  const gaps = []
  let worst
  for (let i = 1; i < frames.length; i++) {
    const f = frames[i], previous = frames[i-1].ms
    if (!(f.at >= 0 && previous <= f.frameBeganMs && f.frameBeganMs <= f.ms)) continue
    const gapMs = f.frameBeganMs - previous, intervalMs = f.ms - previous
    gaps.push(gapMs)
    if (!worst || intervalMs > worst.intervalMs) {
      const [largest] = Object.entries(f.stages ?? {}).sort((a,b) => b[1].wallMs - a[1].wallMs)
      worst = { at: f.at, intervalMs, gapMs, wallMs: f.ms - f.frameBeganMs,
        largestStage: largest?.[0], largestStageMs: largest?.[1].wallMs }
    }
  }
  return {
    incomplete: route.length - complete.length,
    output: [...new Set(route.map(f => f.outputWidth + 'x' + f.output))],
    internal: [...new Set(route.map(f => f.width + 'x' + f.internalHeight))],
    wall: stats(route.map(f => f.ms - f.frameBeganMs)),
    gap: stats(gaps), worst,
    gpu: stats(route.map(f => f.gpuMs)),
    stages,
  }
}
