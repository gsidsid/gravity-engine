// Diagnostic replay only. The clock measures synchronous time on the main
// thread, including browser stalls. Keep work between draws separate from
// work in the update that produced the next picture.
export function installWork(now = () => performance.now(), host = globalThis) {
  let incoming, start, depth = 0
  const children = []
  const empty = () => ({ spans: {}, stands: [], lawn: { replies: 0, workerMs: 0 } })
  const startup = empty()
  let bucket = startup
  host.__flightWork = {
    enter() {
      children[depth++] = 0
      return now()
    },
    leave(name, then) {
      const ms = now() - then
      const self = ms - children[--depth]
      if (depth) children[depth - 1] += ms
      if (!bucket) return
      const row = bucket.spans[name] ??= { calls: 0, ms: 0, self: 0 }
      row.calls++
      row.ms += ms
      row.self += self
    },
    run(name, fn) {
      const time = this.enter()
      try { return fn() } finally { this.leave(name, time) }
    },
    // Query coordinates are texels for gravel and integer keys for rubble.
    // Keep queueing separate from turnaround, which can include cache hits.
    stone(stage, q, owner) {
      if (!bucket || (q.kind !== 'gravel' && q.kind !== 'rubble')) return
      const {x, z, level} = q.tile ?? q
      ;(bucket.stones ??= []).push({stage, at:now(), kind:q.kind, to:q.to ?? 0,
        place:q.world?.place, x, z, level, owner})
    },
    // This measures support beneath the eye. Other points in the view can
    // still sample the old map after the eye leaves it.
    gravel(root, eye, height, map) {
      if (!bucket || bucket === startup) return
      const offset = Math.max(Math.abs(eye.x-map.x), Math.abs(eye.z-map.y))
      ;(bucket.gravel ??= []).push({owner:root.uniqueId, active:root.isEnabled(),
        x:eye.x, z:eye.z, height, map:map.w ? [map.x,map.y,map.z] : null, offset:map.w ? offset : null})
    },
    stand(state) { if (bucket !== startup) bucket?.stands.push(state) },
    bed(value) {
      if (bucket && bucket !== startup) {
        const beds = bucket.beds ??= { requested: 0, ready: 0 }
        beds.requested++
        if (value != null) beds.ready++
      }
      return value
    },
    fields(state) { if (bucket && bucket !== startup) (bucket.fields ??= []).push(state) },
    wood(state) { if (bucket && bucket !== startup) (bucket.wood ??= []).push(state) },
    clumps(swept, queued, forecast, waiting) {
      // Priority 2 is the active lens bound during flight, the full ring
      // after a cut or stop. Keep outstanding speculative work separate.
      if (bucket && bucket !== startup) (bucket.clumps ??= []).push({
        swept, due: Math.max(0, queued - forecast), grown: queued - waiting,
        missing: Math.max(0, waiting - forecast), ahead: Math.min(forecast, waiting),
      })
    },
    wall(type, level, distance) {
      if (!bucket || bucket === startup) return
      const walls = bucket.walls ??= { count: [0, 0, 0], pending: [] }
      walls.count[level]++
      if (level === 0) walls.pending.push({ type, distance })
    },
    daylight(stage, { x, z, unit }, eye, bytes = 0) {
      if (bucket && bucket !== startup) (bucket.daylight ??= []).push({
        stage, x, z, unit, bytes, offset: Math.max(Math.abs(eye.x - x), Math.abs(eye.z - z)),
      })
    },
    candidates(resident, eligible) {
      if (bucket && bucket !== startup) (bucket.candidates ??= []).push({ resident, eligible })
    },
    // Selections before material readiness, occlusion or draw submission.
    placements(fixed, total, rejected, close, regular, steps, retained = false) {
      if (!bucket || bucket === startup) return
      const selections = bucket.placements ??= {}
      const tier = selections[fixed ? 'fixed' : 'tracked'] ??=
        { total: 0, outsideBlocks: 0, close: 0, regular: 0, simplified: 0 }
      tier.total += total
      if (retained) tier.retained = (tier.retained ?? 0) + total
      tier.outsideBlocks += rejected
      tier.close += close
      tier.regular += regular
      for (let i = 0; i < steps.length; i++) tier.simplified += steps[i].used / 16
    },
    fittings(indices, selected) {
      if (!bucket || bucket === startup) return
      const parts = bucket.fittings ??= { blocks: 0, triangles: 0, selected: 0 }
      parts.blocks++
      parts.triangles += indices / 3
      parts.selected += selected / 3
    },
    lawn(ms) {
      if (!bucket || !Number.isFinite(ms)) return
      bucket.lawn.replies++
      bucket.lawn.workerMs += ms
    },
  }
  return (engine, trace) => ({
    begin() {
      if (depth || start !== undefined) throw Error('Unbalanced work at frame start')
      if (bucket === startup) trace.startup = startup
      else incoming = bucket
      bucket = empty()
      start = now()
      trace.beginMs ??= start
    },
    end(frame) {
      if (start === undefined) return
      if (depth) throw Error('Unbalanced work at frame end')
      const elapsedMs = now() - start
      if (frame) frame.work = { elapsedMs, draw: bucket, incoming }
      start = undefined
      bucket = empty()
    },
    close() {
      return new Promise(resolve => engine.onEndFrameObservable.addOnce(() => {
        trace.endMs = now()
        trace.tail = bucket
        bucket = undefined
        resolve()
      }))
    },
  })
}

export function workSummary(frames) {
  const run = frames.filter(r => r.at >= 0)
  if (!run.length || run.some(r => !r.work)) return { unavailable: 'Missing main-thread intervals' }
  const mean = values => values.reduce((a, b) => a + b, 0) / values.length
  const p95 = values => values.sort((a, b) => a - b)[Math.ceil(.95 * values.length) - 1]
  const work = run.map(r => r.work)
  const rows = kind => {
    const all = work.map(r => r[kind]?.spans ?? {})
    const labels = new Set(all.flatMap(Object.keys))
    return [...labels].map(name => {
      const hits = all.map(row => row[name])
      const own = hits.map(s => s?.self ?? 0)
      return {
        name, frames: hits.filter(Boolean).length,
        calls: hits.reduce((n, s) => n + (s?.calls ?? 0), 0),
        meanMs: mean(hits.map(s => s?.ms ?? 0)), meanSelfMs: mean(own), p95SelfMs: p95(own),
      }
    }).sort((a, b) => b.meanSelfMs - a.meanSelfMs)
  }
  const draw = rows('draw')
  if (!draw.some(r => r.name === 'scene' && r.frames === run.length))
    return { unavailable: 'Renderer fixture is missing measured scene draws' }
  return {
    unit: 'Main-thread elapsed ms, including stalls. Self excludes nested scopes. Means and p95 include frames with no calls. Incoming contains callbacks and submission work since the previous draw. Worker-reported lawn times in raw frames may overlap.',
    frames: run.length, meanFrameMs: mean(work.map(r => r.elapsedMs)),
    p95FrameMs: p95(work.map(r => r.elapsedMs)),
    draw, incoming: rows('incoming'),
  }
}
