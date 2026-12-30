// Chrome task attribution on a separate diagnostic run. Wall duration is
// occupancy of a task, including preemption and waits. Only thread clocks
// can measure CPU consumption. Capture before the first script loads.
const mark = 'flight-worker-origin'
const round = n => Math.round(n * 1000) / 1000

export async function startWorkers(page) {
  const trace = await pageTrace(page, mark, e => e.ph === 'M' || e.name?.startsWith('flight-job:') ||
    e.name === 'TracingSessionIdForWorker' || e.name === 'EvaluateScript')
  return async frames => {
    const { events, start } = await trace()
    return workerSummary(events, start, frames)
  }
}

export async function pageTrace(page, origin, keep, categories = []) {
  const session = await page.context().newCDPSession(page)
  const events = []
  session.on('Tracing.dataCollected', ({ value }) => {
    for (const e of value) {
      if (e.name === origin || e.name === 'RunTask' || keep(e)) events.push(e)
    }
  })
  await session.send('Tracing.start', { traceConfig: {
    recordMode: 'recordUntilFull', traceBufferSizeInKb: 256 * 1024,
    excludedCategories: ['*'], includedCategories: ['toplevel', 'devtools.timeline',
      'blink.user_timing', 'disabled-by-default-devtools.timeline', ...categories],
  } })
  await page.addInitScript(name => { if (self === top) performance.mark(name) }, origin)
  return async () => {
    try {
      const start = await page.evaluate(name => performance.getEntriesByName(name)[0].startTime, origin)
      const finished = new Promise(resolve => session.once('Tracing.tracingComplete', resolve))
      await session.send('Tracing.end')
      if ((await finished).dataLossOccurred) throw Error('Browser trace incomplete')
      return { events, start }
    } finally { await session.detach() }
  }
}

export function workerSummary(events, start, frames) {
  const sync = events.find(e => e.name === mark)
  if (!sync) throw Error('Missing worker trace clock')
  const zero = sync.ts / 1000 - start
  const names = new Map(), processes = new Map(), workers = new Map(), tasks = [], marks = []
  for (const e of events) {
    const { pid, tid, args, name } = e
    if (name === 'process_name') processes.set(pid, args.name)
    if (pid === sync.pid) {
      if (name?.startsWith('flight-job:')) marks.push(e)
      if (name === 'thread_name') names.set(tid, args.name)
      const d = args?.data
      if (name === 'TracingSessionIdForWorker' || name === 'EvaluateScript' && d?.url?.includes('.worker')) {
        const id = Number(d?.workerThreadId ?? tid)
        if (id !== sync.tid) workers.set(id, d?.url?.split('/').pop().split('?')[0] || 'unnamed')
      }
    }
    if (name === 'RunTask' && e.ph === 'X' && e.dur > 0) tasks.push(e)
  }
  const ends = new Map(), jobs = []
  const open = new Map(), operations = []
  for (const e of marks.sort((a, b) => a.ts - b.ts)) {
    if (e.name !== 'flight-job:end') {
      if (open.has(e.tid)) throw Error('Nested terrain job marker')
      open.set(e.tid, e)
      continue
    }
    const begin = open.get(e.tid)
    if (!begin) throw Error('Unpaired terrain job marker')
    open.delete(e.tid)
    if (e.ts > begin.ts) operations.push({
      id: e.tid, name: begin.name.slice('flight-job:'.length), tdur: e.tts - begin.tts,
      a: begin.ts / 1000 - zero, b: e.ts / 1000 - zero,
    })
  }
  tasks.sort((a, b) => a.ts - b.ts || b.dur - a.dur)
  for (const e of tasks) {
    const { pid, tid, dur, tdur, ts } = e, id = pid + '/' + tid
    // A nested loop can emit another RunTask inside its parent's interval.
    if (ts < (ends.get(id) ?? 0)) continue
    ends.set(id, ts + dur)
    const same = pid === sync.pid
    const worker = same && (workers.has(tid) || /DedicatedWorker/.test(names.get(tid)))
    const name = worker ? workers.get(tid) ?? 'unnamed' :
      same ? tid === sync.tid ? 'main' : 'renderer helpers' : processes.get(pid) ?? 'other process'
    jobs.push({ id, worker, name, a: ts / 1000 - zero, b: (ts + dur) / 1000 - zero, tdur })
  }
  const moving = frames.filter(f => f.at >= 0)
  if (!moving.length || !jobs.some(j => j.worker) || !jobs.some(j => j.name === 'main'))
    throw Error('Missing worker or main thread tasks')
  const phase = (from, to) => {
    const threads = new Map(), stages = new Map(), edges = []
    function add(rows, name, id, a, b, cpu) {
      if (!rows.has(name)) rows.set(name, { ids: new Set(), tasks: 0, occupied: 0, cpu: 0, longest: 0 })
      const row = rows.get(name)
      row.ids.add(id)
      row.tasks++
      row.occupied += b - a
      row.cpu += cpu
      row.longest = Math.max(row.longest, b - a)
    }
    for (const [source, rows] of [[jobs, threads], [operations, stages]]) for (const j of source) {
      if (j.a >= to || j.b <= from) continue
      const a = Math.max(j.a, from), b = Math.min(j.b, to)
      const cpu = j.tdur >= 0 ? j.tdur / 1000 * (b - a) / (j.b - j.a) : NaN
      add(rows, j.name, j.id, a, b, cpu)
      if (j.worker) {
        edges.push([a, 1], [b, -1])
        add(rows, 'all workers', j.id, a, b, cpu)
      }
    }
    let prior = from, live = 0
    const msByWorkerCount = [0]
    for (const [at, delta] of edges.sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
      msByWorkerCount[live] = (msByWorkerCount[live] ?? 0) + at - prior
      prior = at
      live += delta
    }
    msByWorkerCount[0] += to - prior
    const summarize = rows => Object.fromEntries([...rows].map(([name, r]) => [name, {
      threads: r.ids.size, tasks: r.tasks, occupied: round(r.occupied), longest: round(r.longest),
      cpu: Number.isFinite(r.cpu) ? round(r.cpu) : null,
      cores: Number.isFinite(r.cpu) ? round(r.cpu / (to - from)) : null,
    }]))
    return { elapsed: round(to - from), msByWorkerCount: msByWorkerCount.map(round),
      rows: summarize(threads), jobs: stages.size ? summarize(stages) : undefined }
  }
  const first = moving[0].frameBeganMs, end = moving.at(-1).ms
  const legs = moving.filter((f, i) => f.zoomLeg !== undefined && (!i || f.zoomLeg !== moving[i-1].zoomLeg))
  return {
    units: 'Chrome task milliseconds. CPU from thread ticks, prorated at phase boundaries, null if unavailable. Occupancy and simultaneous workers include waits. Process rows exclude the measured renderer.',
    launch: phase(0, first), flight: phase(first, end),
    zoom: legs.map((f, i) => ({ leg: f.zoomLeg, ...phase(f.frameBeganMs, legs[i+1]?.frameBeganMs ?? end) })),
  }
}
