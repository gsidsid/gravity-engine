// Inject into the diagnostic page before engine startup so cached bundles
// retain their draw counts. Only a submitted pass belongs to a frame.
export function installGpuProfile(history = false) {
  if (!navigator.gpu) return
  const refs = new WeakMap(), views = new WeakMap(), devices = new WeakMap()
  // The optional rolling record starts before the first presentation, when
  // the in-game profiler does not exist yet. Queue callbacks include CPU
  // dispatch latency and can resolve on device loss. Never call them GPU time.
  const log = history && (window.__commandTrace = { mode: String(history), submitted: 0, recent: [], pipelines: [] })
  // Diagnostics alone may override a draw. Keep the requested work in the
  // trace and mark every override. Never qualify these runs as benchmarks.
  const omit = typeof history === 'string' && history.startsWith('omit:') && history.slice(5)
  function recordDraw(pass, args) {
    const l = window.__light, m = l?.scene?._cachedMaterial, effect = l?.engine?._currentEffect
    const material = m?.name ?? ''
    const shader = typeof effect?.name === 'string' ? effect.name : effect?.name?.fragment ?? ''
    const count = args[0], instances = args[1] ?? 1
    const key = material + ' / ' + String(shader).slice(0, 64)
    const records = pass.materials ??= {}
    const row = records[key] ??= { draws: 0, elements: 0 }
    row.draws++
    row.elements += count * instances
    const surface = pass.target?.includes('_surfaces-Texture0_')
    if (history === 'triangles' && surface) {
      args[0] = Math.min(count, 3)
      args[1] = Math.min(instances, 1)
      row.reduced = true
    }
    const skip = history === 'no-surfaces' && surface || history === 'no-mips' && pass.level > 0 ||
      omit && surface && key.includes(omit)
    if (skip) row.omitted = true
    return skip
  }
  let current, device
  function note(queue, commands) {
    const l = window.__light, web = l?.web, weather = l?.frame?.weather
    const item = {
      id: ++log.submitted, at: performance.now(),
      state: document.querySelector('canvas')?.dataset.launch, film: l?.filmSubmissions,
      revision: web?.staticRevision, usable: web?.usable, hasStatic: web?.hasStatic,
      roof: l?.roofed, sunTile: l?.sunTile, mapped: l?.mapped, sheets: !!l?.snow,
      survey: l?.surveyBudget && structuredClone(l.surveyBudget),
      snow: weather?.snowDepth, hoar: weather?.hoar, ice: l?.frame?.ice, shipSnow: weather?.shipSnow,
      buffers: Array.isArray(commands) ? commands.map(b => ({ label: b.label, passes: refs.get(b) })) : undefined,
    }
    if (log.recent.length === 24) log.recent.shift()
    log.recent.push(item)
    void queue.onSubmittedWorkDone().then(
      () => { item.callback = performance.now() },
      e => { item.error = String(e) },
    )
  }
  function wrap(type, name, bind) {
    const proto = type.prototype
    proto[name] = bind(proto[name])
  }
  wrap(GPUDevice, 'createCommandEncoder', create => function (...args) {
    const encoder = create.apply(this, args)
    devices.set(encoder, this)
    return encoder
  })
  wrap(GPUTexture, 'createView', create => function (...args) {
    const view = create.apply(this, args)
    views.set(view, { target: this.label || view.label, width: this.width, height: this.height,
      level: args[0]?.baseMipLevel, layer: args[0]?.baseArrayLayer })
    return view
  })
  for (const [kind, method] of [['render', 'beginRenderPass'], ['compute', 'beginComputePass']]) {
    wrap(GPUCommandEncoder, method, begin => function (options = {}) {
      if (!history && (!current || devices.get(this) !== device)) return begin.call(this, options)
      const { slot, frame } = current ?? {}
      const target = options.colorAttachments?.[0]?.view ?? options.depthStencilAttachment?.view
      const pass = { kind, label: options.label, ...views.get(target) }
      if (frame) frame.encoded++
      if (slot && !options.timestampWrites && slot.count < 512) {
        const index = slot.count
        pass.query = index
        slot.count += 2
        options = { ...options, timestampWrites: { querySet: slot.query, beginningOfPassWriteIndex: index, endOfPassWriteIndex: index + 1 } }
      }
      const encoder = begin.call(this, options)
      if (!refs.has(this)) refs.set(this, [])
      refs.get(this).push(pass)
      refs.set(encoder, pass)
      return encoder
    })
  }
  if (history) {
    for (const kind of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) {
      if (!GPUDevice.prototype[kind]) continue
      wrap(GPUDevice, kind, create => function (desc) {
        const at = performance.now()
        const pipeline = create.call(this, desc)
        const event = { kind, at, label: desc.label, ms: performance.now() - at, submission: log.submitted,
          state: document.querySelector('canvas')?.dataset.launch,
          module: (desc.fragment ?? desc.compute)?.module?.label }
        if (log.pipelines.length === 1024) log.pipelines.shift()
        log.pipelines.push(event)
        pipeline.then?.(() => { event.settled = performance.now() - at }, () => { event.failed = true })
        return pipeline
      })
    }
    wrap(GPURenderPassEncoder, 'setScissorRect', call => function (x, y, w, h) {
      const pass = refs.get(this)
      if (pass) {
        pass.scissors = (pass.scissors ?? 0) + 1
        pass.lastScissor = [x, y, w, h]
      }
      return call.call(this, x, y, w, h)
    })
  }
  const metrics = ['draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect', 'dispatchWorkgroups', 'dispatchWorkgroupsIndirect']
  for (const type of [GPURenderPassEncoder, GPUComputePassEncoder, GPURenderBundleEncoder]) {
    for (const name of ['setPipeline', ...metrics]) {
      if (!type.prototype[name]) continue
      wrap(type, name, call => function (...args) {
        if (type === GPURenderBundleEncoder && !refs.has(this)) refs.set(this, {})
        const pass = refs.get(this)
        const skip = history && pass && (name === 'draw' || name === 'drawIndexed') && recordDraw(pass, args)
        const value = skip ? undefined : call.apply(this, args)
        if (pass) {
          if (name === 'setPipeline') {
            pass.pipeline ||= args[0].label
            if (history && args[0].label && args[0].label !== pass.pipeline) pass.lastPipeline = args[0].label
          } else {
            pass[name] = (pass[name] ?? 0) + 1
            if (name === 'dispatchWorkgroups')
              pass.workgroups = (pass.workgroups ?? 0) + args[0] * (args[1] ?? 1) * (args[2] ?? 1)
            if (name === 'draw' || name === 'drawIndexed')
              pass.elements = (pass.elements ?? 0) + args[0] * (args[1] ?? 1)
          }
        }
        return value
      })
    }
  }
  for (const type of [GPURenderBundleEncoder, GPUCommandEncoder]) {
    wrap(type, 'finish', finish => function (...args) {
      const buffer = finish.apply(this, args)
      if (refs.has(this)) refs.set(buffer, refs.get(this))
      return buffer
    })
  }
  wrap(GPURenderPassEncoder, 'executeBundles', execute => function (bundles) {
    execute.call(this, bundles)
    const pass = refs.get(this)
    if (!pass) return
    if (!Array.isArray(bundles)) { pass.unknownBundles = true; return }
    pass.bundles = (pass.bundles ?? 0) + bundles.length
    for (const bundle of bundles) {
      const counts = refs.get(bundle)
      if (!counts) { pass.unknownBundles = true; continue }
      pass.pipeline ||= counts.pipeline
      for (const name of [...metrics, 'elements']) if (counts[name]) pass[name] = (pass[name] ?? 0) + counts[name]
    }
  })
  wrap(GPUQueue, 'submit', submit => function (commands) {
    submit.call(this, commands)
    if (history) note(this, commands)
    if (!current || this !== device.queue) return
    const { frame } = current
    frame.submits++
    if (!Array.isArray(commands)) { frame.unknownSubmission = true; return }
    frame.buffers += commands.length
    for (const buffer of commands) {
      const passes = refs.get(buffer)
      if (passes) frame.passes.push(...passes)
      else frame.otherBuffers++ // transfers, empty or pre-recorded work
    }
  })

  return (engine, trace) => {
    device = engine._device
    const supported = trace.timestampQuery = device.features.has('timestamp-query')
    const available = [], pending = new Set()
    function allocate() {
      return {
        query: device.createQuerySet({ type: 'timestamp', count: 512 }),
        result: device.createBuffer({ size: 4096, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }),
        copy: device.createBuffer({ size: 4096, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }),
      }
    }
    async function read({ slot, frame }) {
      if (!slot) return
      try {
        if (!slot.count) return
        if (frame.encoded !== frame.passes.length) { frame.unavailable = 'Incomplete submission tracking'; return }
        const commands = device.createCommandEncoder({ label: 'Diagnostic timestamp readback' })
        commands.resolveQuerySet(slot.query, 0, slot.count, slot.result, 0)
        commands.copyBufferToBuffer(slot.result, 0, slot.copy, 0, slot.count * 8)
        device.queue.submit([commands.finish()])
        await slot.copy.mapAsync(GPUMapMode.READ)
        const ns = new BigUint64Array(slot.copy.getMappedRange())
        for (const pass of frame.passes) if (pass.query != null) {
          const a = ns[pass.query], b = ns[pass.query + 1]
          if (a && b >= a) { pass.startNs = String(a); pass.endNs = String(b) }
        }
        slot.copy.unmap()
      } catch (e) { frame.unavailable = String(e) }
      finally { available.push(slot) }
    }
    return {
      begin() {
        const frame = { submits: 0, buffers: 0, otherBuffers: 0, encoded: 0, passes: [] }
        const slot = supported && pending.size < 8 && (available.pop() ?? allocate())
        if (slot) slot.count = 0
        else frame.unavailable = supported ? 'Readback slots busy' : 'timestamp-query unavailable'
        current = { frame, slot }
      },
      end(row) {
        if (!current) return
        const record = current
        if (row) row.webgpu = record.frame
        const job = new Promise(done => engine.onEndFrameObservable.addOnce(done)).then(() => {
          current = undefined
          return read(record)
        }).finally(() => pending.delete(job))
        pending.add(job)
      },
      async close() {
        await Promise.all(pending)
        for (const { query, result, copy } of available) {
          query.destroy()
          result.destroy()
          copy.destroy()
        }
      },
    }
  }
}

// Timestamp spans can overlap both within and across frames. Union the
// intervals on one device clock. They do not measure shader occupancy or
// work outside passes (copies, queue writes and presentation).
function coveredMs(ranges) {
  if (!ranges.length) return null
  let ns = 0n, cursor = 0n
  for (const [start, end] of ranges.sort((a, b) => Number(a[0] - b[0]))) {
    if (end <= cursor) continue
    ns += end - (cursor > start ? cursor : start)
    cursor = end
  }
  return Number(ns) / 1e6
}

// Babylon prefixes a target with the frame and pass number. Keep the
// authored target and pipeline, but never group by that changing counter.
function groupName(p) {
  const label = p.label?.replace(/^\[\d+\|\d+\]\s*-\s*/, '')
  return p.kind + ' / ' + ([label, p.target].filter(Boolean).join(' / ') || p.pipeline || 'unattributed')
}

export function gpuSummary(frames) {
  const ranges = [], groups = new Map(), complete = []
  const rows = frames.filter(f => f.at >= 0)
  const counts = { submits: 0, buffers: 0, otherBuffers: 0, render: 0, compute: 0, draws: 0, dispatches: 0, elements: 0, workgroups: 0, bundles: 0 }
  let incompleteFrames = 0, uncountedBundles = 0
  for (const { webgpu: f } of rows) {
    if (!f?.passes.length || f.unknownSubmission || f.encoded !== f.passes.length) incompleteFrames++
    if (!f) continue
    for (const key of ['submits', 'buffers', 'otherBuffers']) counts[key] += f[key]
    const frame = []
    for (const p of f.passes) {
      const name = groupName(p)
      if (!groups.has(name)) groups.set(name, { passes: 0, draws: 0, dispatches: 0, elements: 0, workgroups: 0, intervals: [] })
      const group = groups.get(name)
      group.passes++
      counts[p.kind]++
      counts.bundles += p.bundles ?? 0
      if (p.unknownBundles) uncountedBundles++
      const draws = (p.draw ?? 0) + (p.drawIndexed ?? 0) + (p.drawIndirect ?? 0) + (p.drawIndexedIndirect ?? 0)
      const dispatches = (p.dispatchWorkgroups ?? 0) + (p.dispatchWorkgroupsIndirect ?? 0)
      for (const target of [counts, group]) {
        target.draws += draws
        target.dispatches += dispatches
        target.elements += p.elements ?? 0
        target.workgroups += p.workgroups ?? 0
      }
      if (p.startNs != null) {
        const range = [BigInt(p.startNs), BigInt(p.endNs)]
        frame.push(range)
        group.intervals.push(range)
        ranges.push(range)
      }
    }
    f.coveredMs = coveredMs(frame)
    if (frame.length && frame.length === f.encoded && frame.length === f.passes.length && !f.unknownSubmission)
      complete.push(f.coveredMs)
  }
  complete.sort((a, b) => a - b)
  const q = fraction => complete[Math.ceil(complete.length * fraction) - 1] ?? null
  const byPass = Array.from(groups, ([name, { intervals, ...counts }]) =>
    ({ name, ...counts, timed: intervals.length, coveredMs: coveredMs(intervals) }))
    .sort((a, b) => b.coveredMs - a.coveredMs || b.draws - a.draws)
  return { frames: rows.length, incompleteFrames, uncountedBundles, counts, timed: ranges.length,
    fullyTimedFrames: complete.length, p50Ms: q(.5), p95Ms: q(.95),
    unit: 'union of observed GPU pass intervals, groups can overlap', coveredMs: coveredMs(ranges), byPass }
}
