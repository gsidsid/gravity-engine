// Inject into the diagnostic page before engine startup so cached bundles
// retain their draw counts. Only a submitted pass belongs to a frame.
export function installGpuProfile(history = false, tileCounts = false) {
  if (!navigator.gpu) return
  const refs = new WeakMap(), views = new WeakMap(), devices = new WeakMap()
  // The optional rolling record starts before the first presentation, when
  // the in-game profiler does not exist yet. Queue callbacks include CPU
  // dispatch latency and can resolve on device loss. Never call them GPU time.
  const log = history && (window.__commandTrace = { mode: String(history), submitted: 0, recent: [], pipelines: [] })
  // Labels are shared by many layouts. Track objects, including bundles that
  // were recorded before their first submission. A bind alone is not a draw.
  const programs = history && new WeakMap(), bound = history && new WeakMap(), used = history && new WeakMap()
  function use(pass, event) {
    if (!event || event.first) return
    if (!used.has(pass)) used.set(pass, new Set())
    used.get(pass).add(event)
  }
  // Diagnostics alone may override a draw. Keep the requested work in the
  // trace and mark every override. Never qualify these runs as benchmarks.
  const omit = typeof history === 'string' && history.startsWith('omit:') && history.slice(5)
  function recordDraw(pass, args) {
    const l = window.__light, m = l?.scene?._cachedMaterial, effect = l?.engine?._currentEffect
    const material = m?.getEffect?.() === effect ? m?.name ?? '' : ''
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
    const event = bound.get(pass)
    if (event && !skip && count && instances) {
      const ids = row.pipelines ??= []
      if (!ids.includes(event.id)) ids.push(event.id)
      // Babylon can still report the previous material during a clear or
      // fullscreen stage. Verify the bound fragment module before naming it.
      if (!event.material && material && event.fragment &&
          programs.get(effect?.getPipelineContext?.()?.stages?.fragmentStage?.module) === event.fragment) {
        event.material = material
        if (timeline) {
          event.effect = effect.uniqueId
          event.variants = effect.defines?.match(/^#define (?:CITY_|PORT_|SURVEYED_|MOTOR_|THIN_|INSTANCES|VERTEXCOLOR)\w*/gm)
          event.inputs = effect.getAttributesNames?.()
        }
      }
    }
    return skip
  }
  let current, device
  // Retain small per-submission records across a flight. A short rolling
  // command log alone misses a hitch near the start of a long zoom.
  const timeline = history === 'timeline' && (log.timeline = [])
  const materials = timeline && (log.materials = {})
  function note(queue, commands, started) {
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
    let point
    if (timeline) {
      if (timeline.length === 4096) timeline.splice(0, 512)
      point = { id: item.id, at: item.at, submitMs: item.at - started, film: item.film, state: item.state }
      timeline.push(point)
      for (const buffer of item.buffers ?? []) for (const pass of buffer.passes ?? []) {
        // Count actual indexed draws, including repeated instances. A
        // frame's budget snapshot can appear in multiple submissions.
        if (pass.label === 'Survey • roof' || pass.label === 'Survey • sun') {
          const chart = point.projectedTriangles ??= { roof: 0, sun: 0 }
          chart[pass.label.endsWith('roof') ? 'roof' : 'sun'] += (pass.elements ?? 0) / 3
        }
        if (!pass.target?.includes('_surfaces-Texture0_') || !pass.elements) continue
        point.elements = (point.elements ?? 0) + pass.elements
        if (item.state === 'preparing') continue
        for (const [name, row] of Object.entries(pass.materials ?? {})) {
          const m = materials[name] ??= { total: 0, peak: 0, draws: 0, passes: 0 }
          m.total += row.elements
          m.peak = Math.max(m.peak, row.elements)
          m.draws += row.draws
          m.passes++
        }
      }
    }
    if (log.recent.length === 24) log.recent.shift()
    log.recent.push(item)
    const first = []
    for (const buffer of item.buffers ?? []) for (const pass of buffer.passes ?? [])
      for (const event of used.get(pass) ?? []) if (!event.first) {
        event.first = { id: item.id, at: item.at, pass: pass.label }
        first.push(event.first)
      }
    void queue.onSubmittedWorkDone().then(
      () => {
        item.callback = performance.now()
        if (point) point.callback = item.callback
        for (const draw of first) draw.callback = item.callback
      },
      e => { item.error = String(e) },
    )
  }
  function wrap(type, name, bind) {
    const proto = type.prototype
    proto[name] = bind(proto[name])
  }
  // Only a diagnostic page grants COPY_SRC. Match the two buffers of an
  // ActiveTiles publisher by their actual binding, never by camera order.
  // A subsequent camera may clear both in this very same command encoder.
  const tileBytes = 16 + 4 * 16
  const tileLists = tileCounts && new WeakMap(), tilePasses = tileCounts && new WeakMap()
  if (tileCounts) {
    wrap(GPUDevice, 'createBuffer', create => function (desc) {
      if ((desc.usage & GPUBufferUsage.STORAGE) && / • (addresses|dispatch)$/.test(desc.label))
        desc = { ...desc, usage: desc.usage | GPUBufferUsage.COPY_SRC }
      return create.call(this, desc)
    })
    wrap(GPUDevice, 'createBindGroup', create => function (desc) {
      const group = create.call(this, desc)
      if (desc.label && Array.isArray(desc.entries) && desc.entries.length === 2) {
        const list = desc.entries[0].resource?.buffer, args = desc.entries[1].resource?.buffer
        if (list?.label === desc.label + ' • addresses' && args?.label === desc.label + ' • dispatch' &&
            args.size === 64 && (list.usage & args.usage & GPUBufferUsage.COPY_SRC)) tileLists.set(args, list)
      }
      return group
    })
    wrap(GPUComputePassEncoder, 'end', end => function () {
      end.call(this)
      const t = tilePasses.get(this)
      if (!t?.args || t.pass.tilesUnavailable) return
      const { encoder, slot, pass, args, grid, uses } = t
      const at = slot.probes.length * tileBytes
      if (at + tileBytes > slot.tiles.size) { pass.tilesUnavailable = 'Tile slots busy'; return }
      encoder.copyBufferToBuffer(tileLists.get(args), 0, slot.tiles, at, 16)
      encoder.copyBufferToBuffer(args, 0, slot.tiles, at + 16, 64)
      slot.probes.push({ pass, grid, uses })
    })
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
      if (slot?.query && !options.timestampWrites && slot.count < 512) {
        const index = slot.count
        pass.query = index
        slot.count += 2
        options = { ...options, timestampWrites: { querySet: slot.query, beginningOfPassWriteIndex: index, endOfPassWriteIndex: index + 1 } }
      }
      const encoder = begin.call(this, options)
      if (!refs.has(this)) refs.set(this, [])
      refs.get(this).push(pass)
      refs.set(encoder, pass)
      if (slot?.tiles && kind === 'compute') tilePasses.set(encoder, { encoder: this, pass, slot, uses: [0, 0, 0, 0] })
      return encoder
    })
  }
  if (history) {
    log.timing = 'Page milliseconds. Pipeline ms and settled are wall durations from creation. Bind, first submit and queue callback are host timestamps. All include scheduling and diagnostic overhead, not GPU durations.'
    log.pauses = []
    function pause(kind, at, ms) {
      if (log.pauses.length === 32) {
        const shortest = log.pauses.reduce((a, b) => a.ms <= b.ms ? a : b)
        if (ms < shortest.ms) return
        log.pauses.splice(log.pauses.indexOf(shortest), 1)
      }
      log.pauses.push({ kind, at, ms, visibility: document.visibilityState })
    }
    if (globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')) {
      new PerformanceObserver(list => {
        for (const task of list.getEntries()) pause('longtask', task.startTime, task.duration)
      }).observe({ type: 'longtask' })
    }
    let last = performance.now(), moduleId = 0, pipelineId = 0
    window.setInterval?.(() => {
      const now = performance.now()
      if (now - last > 150) pause('timer gap', last, now - last)
      last = now
    }, 50)
    if (GPUDevice.prototype.createShaderModule) wrap(GPUDevice, 'createShaderModule', create => function (desc) {
      const module = create.call(this, desc)
      programs.set(module, { id: ++moduleId, chars: desc.code.length })
      return module
    })
    for (const kind of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) {
      if (!GPUDevice.prototype[kind]) continue
      wrap(GPUDevice, kind, create => function (desc) {
        const at = performance.now()
        const pipeline = create.call(this, desc)
        const event = { id: ++pipelineId, kind, at, label: desc.label, ms: performance.now() - at, submission: log.submitted,
          vertex: programs.get(desc.vertex?.module), fragment: programs.get(desc.fragment?.module),
          compute: programs.get(desc.compute?.module),
          state: document.querySelector('canvas')?.dataset.launch,
          module: (desc.fragment ?? desc.compute)?.module?.label }
        if (timeline && desc.vertex) event.layout = {
          buffers: Array.from(desc.vertex.buffers ?? [], b => b && [
            b.stepMode === 'instance' ? 'copy' : 'vertex', b.arrayStride,
            ...Array.from(b.attributes, a => a.shaderLocation + ':' + a.format + '@' + a.offset),
          ]),
          primitive: desc.primitive, depth: desc.depthStencil, masks: Array.from(desc.fragment?.targets ?? [], t => t?.writeMask),
          blend: desc.fragment?.targets?.[0]?.blend,
        }
        if (log.pipelines.length === 1024) log.pipelines.shift()
        log.pipelines.push(event)
        if (pipeline.then) pipeline.then(p => {
          event.settled = performance.now() - at
          programs.set(p, event)
        }, () => { event.failed = true })
        else programs.set(pipeline, event)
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
            if (history) {
              const event = programs.get(args[0])
              bound.set(pass, event)
              if (event) event.bind ??= performance.now()
            }
          } else {
            if (history && !skip && (name.endsWith('Indirect') ||
                args[0] && (args[1] ?? 1) && (name !== 'dispatchWorkgroups' || (args[2] ?? 1))))
              use(pass, bound.get(pass))
            pass[name] = (pass[name] ?? 0) + 1
            if (name === 'dispatchWorkgroups') {
              pass.workgroups = (pass.workgroups ?? 0) + args[0] * (args[1] ?? 1) * (args[2] ?? 1)
              const t = tilePasses && tilePasses.get(this)
              if (t) t.grid = [args[0], args[1] ?? 1]
            }
            if (name === 'dispatchWorkgroupsIndirect' && tileCounts) {
              const t = tilePasses.get(this), [buffer, offset = 0] = args
              if (t && tileLists.has(buffer)) {
                if ((t.args && t.args !== buffer) || !t.grid || offset % 16 || offset >= 64)
                  pass.tilesUnavailable = 'Unrecognized tile publication'
                t.args = buffer
                t.uses[offset / 16]++
              }
            }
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
    if (history) bound.delete(pass) // executeBundles resets the pass pipeline
    if (!Array.isArray(bundles)) { pass.unknownBundles = true; return }
    pass.bundles = (pass.bundles ?? 0) + bundles.length
    for (const bundle of bundles) {
      const counts = refs.get(bundle)
      if (!counts) { pass.unknownBundles = true; continue }
      pass.pipeline ||= counts.pipeline
      if (history) for (const event of used.get(counts) ?? []) use(pass, event)
      for (const name of [...metrics, 'elements']) if (counts[name]) pass[name] = (pass[name] ?? 0) + counts[name]
    }
  })
  wrap(GPUQueue, 'submit', submit => function (commands) {
    const start = timeline && performance.now()
    submit.call(this, commands)
    if (history) note(this, commands, start)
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
    if (tileCounts) trace.tileCounts = true
    const available = [], pending = new Set()
    function allocate() {
      const slot = supported ? {
        query: device.createQuerySet({ type: 'timestamp', count: 512 }),
        result: device.createBuffer({ size: 4096, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }),
        copy: device.createBuffer({ size: 4096, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }),
      } : {}
      if (tileCounts) {
        slot.tiles = device.createBuffer({ size: 32 * tileBytes, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
        slot.probes = []
      }
      return slot
    }
    async function readTiles({ slot, frame }) {
      if (!slot?.probes?.length) return
      try {
        if (frame.encoded !== frame.passes.length) { frame.tilesUnavailable = 'Incomplete submission tracking'; return }
        await slot.tiles.mapAsync(GPUMapMode.READ)
        const words = new Uint32Array(slot.tiles.getMappedRange())
        for (const [i, { pass, grid, uses }] of slot.probes.entries()) {
          const at = i * tileBytes / 4
          const levels = uses.map((calls, level) => {
            const step = 2 ** level, phases = step * step
            const possible = Math.ceil(grid[0] / step) * Math.ceil(grid[1] / step)
            const active = words[at + level], arg = at + 4 + 4 * level
            const [x, y, z] = words.subarray(arg, arg + 3)
            if (active > possible || (active ? z !== phases || !y || x !== Math.ceil(active / y) : x || y || z))
              pass.tilesUnavailable = 'Tile counts disagree with indirect arguments'
            const groups = x * y * z * calls, useful = active * phases * calls
            return { active, possible, calls, shape: [x, y, z], groups, useful,
              padding: groups - useful, dense: possible * phases * calls }
          })
          if (!pass.tilesUnavailable) {
            pass.tiles = { grid, levels, readbackBytes: tileBytes }
            pass.directWorkgroups = pass.workgroups
            pass.indirectWorkgroups = levels.reduce((sum, l) => sum + l.groups, 0)
            pass.workgroups += pass.indirectWorkgroups
          }
        }
      } catch (e) { frame.tilesUnavailable = String(e) }
      finally { if (slot.tiles.mapState === 'mapped') slot.tiles.unmap() }
    }
    async function readTimes({ slot, frame }) {
      if (!slot?.query) return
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
    }
    return {
      begin() {
        const frame = { submits: 0, buffers: 0, otherBuffers: 0, encoded: 0, passes: [] }
        const slot = (supported || tileCounts) && pending.size < 8 && (available.pop() ?? allocate())
        if (slot) {
          slot.count = 0
          if (slot.probes) slot.probes.length = 0
        }
        if (!slot?.query) frame.unavailable = supported ? 'Readback slots busy' : 'timestamp-query unavailable'
        if (tileCounts && !slot) frame.tilesUnavailable = 'Readback slots busy'
        current = { frame, slot }
      },
      end(row) {
        if (!current) return
        const record = current
        if (row) row.webgpu = record.frame
        const job = new Promise(done => engine.onEndFrameObservable.addOnce(done)).then(async () => {
          current = undefined
          await Promise.all([readTimes(record), readTiles(record)])
          if (record.slot) available.push(record.slot)
        }).finally(() => pending.delete(job))
        pending.add(job)
      },
      async close() {
        await Promise.all(pending)
        for (const { query, result, copy, tiles } of available) {
          query?.destroy()
          result?.destroy()
          copy?.destroy()
          tiles?.destroy()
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
  const work = { workgroups: 0, directWorkgroups: 0, indirectWorkgroups: 0, unmeasuredIndirect: 0 }
  const counts = { submits: 0, buffers: 0, otherBuffers: 0, render: 0, compute: 0, draws: 0, dispatches: 0, elements: 0, ...work, bundles: 0 }
  let incompleteFrames = 0, uncountedBundles = 0
  for (const { webgpu: f } of rows) {
    if (!f?.passes.length || f.unknownSubmission || f.encoded !== f.passes.length) incompleteFrames++
    if (!f) continue
    for (const key of ['submits', 'buffers', 'otherBuffers']) counts[key] += f[key]
    const frame = []
    for (const p of f.passes) {
      const name = groupName(p)
      if (!groups.has(name)) groups.set(name, { passes: 0, draws: 0, dispatches: 0, elements: 0, ...work, intervals: [] })
      const group = groups.get(name)
      group.passes++
      counts[p.kind]++
      counts.bundles += p.bundles ?? 0
      if (p.unknownBundles) uncountedBundles++
      const draws = (p.draw ?? 0) + (p.drawIndexed ?? 0) + (p.drawIndirect ?? 0) + (p.drawIndexedIndirect ?? 0)
      const dispatches = (p.dispatchWorkgroups ?? 0) + (p.dispatchWorkgroupsIndirect ?? 0)
      let unmeasured = p.dispatchWorkgroupsIndirect ?? 0
      if (p.tiles) {
        const tiles = group.tiles ??= {
          passes: 0, readbackBytes: 0, classification: 0, useful: 0, padding: 0, dense: 0,
          levels: Array.from({ length: 4 }, () => ({ active: 0, possible: 0, groups: 0, useful: 0, padding: 0, dense: 0 })),
        }
        tiles.passes++
        tiles.readbackBytes += p.tiles.readbackBytes
        tiles.classification += p.directWorkgroups
        for (const [level, row] of p.tiles.levels.entries()) {
          unmeasured -= row.calls
          const total = tiles.levels[level]
          for (const key of Object.keys(total)) total[key] += row[key]
          for (const key of ['useful', 'padding', 'dense']) tiles[key] += row[key]
        }
      }
      for (const target of [counts, group]) {
        target.draws += draws
        target.dispatches += dispatches
        target.elements += p.elements ?? 0
        target.workgroups += p.workgroups ?? 0
        target.directWorkgroups += p.directWorkgroups ?? p.workgroups ?? 0
        target.indirectWorkgroups += p.indirectWorkgroups ?? 0
        target.unmeasuredIndirect += unmeasured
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
    workgroupUnit: 'Submitted workgroups, excluding unmeasuredIndirect dispatches. Useful counts phase groups for active tiles. Useful plus padding is physical indirect work. Dense covers the full grid. Classification is extra direct work. Pixel occupancy and timing require separate measurements.',
    fullyTimedFrames: complete.length, p50Ms: q(.5), p95Ms: q(.95),
    unit: 'union of observed GPU pass intervals, groups can overlap', coveredMs: coveredMs(ranges), byPass }
}
