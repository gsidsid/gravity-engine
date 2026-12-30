import assert from 'node:assert/strict'

// Babylon's WebGPU bundle cache normally gives every instanced submesh
// a single indirect argument buffer. Two ranges on the same submission
// would both consume the final write (e.g. a silhouette then a near LOD).
// Keep draw arguments in each recorded command. Application-owned indirect
// buffers, including GPU visibility lists, remain entirely independent.
export function enableBundles(engine) {
  engine.compatibilityMode = false
  const create = engine.createDrawContext.bind(engine)
  engine.createDrawContext = () => {
    const context = create()
    Object.defineProperty(context, 'useInstancing', { writable: true, value: false })
    return context
  }
}

function counts(engine) {
  const stats = { created: 0, replayed: 0, frames: 0 }
  if (globalThis.__telemetry) globalThis.__telemetry.bundleControl = stats
  engine.onEndFrameObservable.add(() => {
    stats.frames++
    stats.created += engine.countersLastFrame.numBundleCreationNonCompatMode
    stats.replayed += engine.countersLastFrame.numBundleReuseNonCompatMode
  })
  return stats
}

// Audit the commands on the GPU encoders, independently of the engine's
// fast-path counters. Run separately from timing and image comparisons.
export function auditBundles(engine, stats) {
  const encoded = new WeakMap(), queue = []
  let call, next = 0
  Object.assign(stats, { checked: 0, executed: 0, indexed: 0, external: 0, ranged: 0, missed: 0, held: 0 })
  const check = (ok, what) => {
    if (!ok) throw Error('WebGPU bundle mismatch in ' + what + ' at draw ' + stats.checked)
  }
  function watch(target, name, observe) {
    const original = target[name]
    target[name] = function (...args) {
      const result = original.apply(this, args)
      observe(result, ...args)
      return result
    }
  }
  for (const name of ['getRenderPipeline', 'tryGetRenderPipeline'])
    watch(engine._cacheRenderPipeline, name, pipeline => { if (call) call.pipeline = pipeline })
  // Babylon deliberately withholds the other passes of a mesh while one
  // of its pipelines is pending. This is the only valid draw omission.
  watch(engine, '_omitDraw', (_, owner, pipeline) => {
    check(call && engine.asynchronousPipelineCreation && engine._drawsMayWait &&
      owner === engine._pipelineWaitOwner && owner?._pipelinePendingFrameId >= engine.frameId - 1 &&
      call.pipeline === pipeline && !call.omitted, 'unexplained omission')
    call.omitted = true
    stats.missed++
    if (pipeline) stats.held++
  })
  watch(engine._device, 'createRenderBundleEncoder', encoder => {
    if (!call?.pipeline) return
    const record = { vertices: [], groups: [] }
    watch(encoder, 'setPipeline', (_, pipeline) => { record.pipeline = pipeline })
    watch(encoder, 'setIndexBuffer', (_, index, format, offset = 0) => Object.assign(record, { index, format, offset }))
    watch(encoder, 'setVertexBuffer', (_, i, buffer, offset = 0) => { record.vertices[i] = { buffer, offset } })
    watch(encoder, 'setBindGroup', (_, i, group) => { record.groups[i] = group })
    for (const kind of ['draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect'])
      watch(encoder, kind, (_, ...args) => {
        check(!record.kind, 'multiple draws')
        Object.assign(record, { kind, args })
      })
    watch(encoder, 'finish', bundle => encoded.set(bundle, record))
  })
  const draw = engine._draw
  engine._draw = function (kind, mode, start, count, instances) {
    const previous = call
    call = { indexed: kind === 0, start, count, instances: instances || 1 }
    try {
      draw.call(this, kind, mode, start, count, instances)
      check(!!call.checked !== !!call.omitted, 'missing or duplicate command')
    } finally { call = previous }
  }
  watch(engine._bundleList, 'addBundle', (_, bundle) => {
    if (!call?.pipeline) return // standalone clears
    const record = encoded.get(bundle), context = engine._currentDrawContext
    check(record && !call.checked, 'missing or duplicate bundle')
    check(record.pipeline === call.pipeline, 'pipeline')
    const external = context._externalIndirectDrawBuffer
    check(record.kind === (call.indexed ? 'drawIndexed' : 'draw') + (external ? 'Indirect' : ''), 'draw kind')
    const [a, b, c, d, e] = record.args
    if (external) {
      check(a === external.underlyingResource && b === context._externalIndirectDrawByteOffset, 'GPU arguments')
      stats.external++
    } else {
      check(a === call.count && b === call.instances && c === call.start && !d && !e, 'draw range or instances')
      if (call.start) stats.ranged++
    }
    if (call.indexed) {
      const index = engine._currentIndexBuffer
      check(record.index === index.underlyingResource && !record.offset &&
        record.format === (index.is32Bits ? 'uint32' : 'uint16'), 'index buffer')
      stats.indexed++
    }
    for (const [i, v] of engine._cacheRenderPipeline.vertexBuffers.entries()) {
      if (!v.effectiveBuffer) continue
      const actual = record.vertices[i]
      check(actual?.buffer === v.effectiveBuffer.underlyingResource &&
        actual.offset === (v._validOffsetRange ? 0 : v.byteOffset), 'vertex binding ' + i)
    }
    const groups = context.bindGroups
    check(groups.length === record.groups.length && groups.every((g, i) => g === record.groups[i]), 'bind groups')
    call.checked = true
    stats.checked++
    queue.push(bundle)
  })
  watch(GPURenderPassEncoder.prototype, 'executeBundles', (_, bundles) => {
    for (const bundle of bundles) if (encoded.has(bundle)) {
      check(queue[next++] === bundle, 'execution order')
      stats.executed++
    }
    if (next === queue.length) queue.length = next = 0
  })
  engine.onEndFrameObservable.add(() => check(queue.length === next, 'unexecuted draw'))
}

export function bundleControls(mode) {
  assert(['replay', 'audit'].includes(mode), 'Use --bundle-control replay or audit')
  const start = 'await engine.initAsync(disabled, disabled)', ready = 'engine.maxFramesInFlight = 2'
  const inspect = mode === 'audit' ? `(${auditBundles})(engine, (${counts})(engine))` : `(${counts})(engine)`
  return {
    name: 'flight-bundle-control', enforce: 'pre',
    transform(source, id) {
      if (!id.replaceAll('\\','/').endsWith('/src/gpu/device.ts')) return
      for (const hook of [start, ready]) assert.equal(source.split(hook).length, 2, 'Missing bundle hook ' + hook)
      return source.replace(start, () => `if (flight) (${enableBundles})(engine)\n    ${start}`)
        .replace(ready, () => `${ready}\n    if (flight) ${inspect}`)
    },
    generateBundle(_options, bundle) {
      assert(Object.values(bundle).some(chunk => chunk.code?.includes('bundleControl')), 'Missing bundle trial')
    },
  }
}
