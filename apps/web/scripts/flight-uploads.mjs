// Opt-in counters for the motion recorder. Executed before device creation.
// Keep logical CPU writes apart from device copies, new capacity and waits.
// A canvas marker comes from observeCanvas, including when it wraps submit.
export function installUploads() {
  if (!navigator.gpu) return
  const log = window.__flightUploads = {
    instrumented: true,
    units: 'Logical payload and capacity in bytes, excluding texture tiling. Host ms include scheduling. No GPU duration or residency inferred.',
    frames: [], owners: {}, omitted: 0,
  }
  let current = {}, last, ready = false, inFlight = 0
  window.__recordUploads = (t, state) => {
    current.t = t
    current.state = state
    if (log.frames.length === 4096) { log.frames.splice(0, 512); log.omitted += 512 }
    log.frames.push(current)
    ready ||= state === 'ready'
    current = {}
  }
  function wrap(type, key, run) {
    const original = type.prototype[key]
    type.prototype[key] = run(original)
  }
  const add = (into, name, n = 1) => { into[name] = (into[name] ?? 0) + n }
  const U = GPUBufferUsage
  const role = b => b.usage & U.UNIFORM ? b.label === 'Flight draw uniforms' ? 'pooled' : 'uniform'
    : b.usage & U.VERTEX ? 'vertex' : b.usage & U.INDEX ? 'index'
    : b.usage & U.INDIRECT ? 'indirect' : b.usage & U.STORAGE ? 'storage' : 'other'
  const names = new Map(), labels = new WeakMap()
  function labelOf(resource) {
    let name = labels.get(resource)
    if (!name) {
      name = resource.label?.replace(/^BabylonWebGPUDevice\d+_(?:DataBufferUniqueId=\d+-?)?/, '')
        .replace(/_?InternalUniqueId\d+|_size\d+$/g, '') || resource.format || 'unlabelled'
      // Mesh and material block labels begin with the instance name.
      // Classify by layout so an entire city reports as a few families.
      const block = /_UniformList:(.+?)_CopyDst_Uniform$/.exec(name)?.[1]
      if (block) name = name.startsWith('leftOver-') ? name.split(/[+@]/, 1)[0] : block.split(',', 3).join(',')
      labels.set(resource, name)
    }
    return name
  }
  function record(kind, category, resource, bytes) {
    const counts = current[kind] ??= {}
    add(counts, category + 'Calls')
    add(counts, category + 'Bytes', bytes)
    const name = labelOf(resource)
    // Startup geometry must not exhaust the flight uniform name budget.
    const key = (ready ? 'flight ' : 'starting ') + category
    if (!names.has(key)) names.set(key, new Set())
    const known = names.get(key)
    const owner = known.size < 64 || known.has(name) ? name : 'other'
    known.add(owner)
    const id = key + ' ' + owner
    const total = log.owners[id] ??= {}
    add(total, kind + 'Calls')
    add(total, kind + 'Bytes', bytes)
  }
  function texels(size) {
    return (size.width ?? size[0]) * (size.height ?? size[1] ?? 1) *
      (size.depthOrArrayLayers ?? size[2] ?? 1)
  }
  const formats = new Map()
  function bytesPerTexel(format) {
    if (!formats.has(format)) {
      const parts = /^(r|rg|rgba|bgra)(8|16|32)/.exec(format)
      formats.set(format, parts ? parts[1].length * Number(parts[2]) / 8 :
        /^(rgb10a2|rg11b10|depth32float$)/.test(format) ? 4 : 0)
    }
    return formats.get(format)
  }
  function image(kind, texture, size) {
    const count = texels(size), stride = bytesPerTexel(texture.format)
    if (stride) record(kind, 'texture', texture, count * stride)
    else add(current, 'unpricedTexels', count)
  }
  for (const method of ['createBindGroup', 'createCommandEncoder', 'createRenderPipeline',
      'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) {
    wrap(GPUDevice, method, run => function (desc) {
      const result = run.call(this, desc)
      add(current, method)
      return result
    })
  }
  wrap(GPUDevice, 'createBuffer', run => function (desc) {
    const b = run.call(this, desc)
    record('capacity', role(b), b, b.size)
    if (desc.mappedAtCreation) add(current, 'mappedCapacity', b.size)
    return b
  })
  wrap(GPUDevice, 'createTexture', run => function (desc) {
    const texture = run.call(this, desc)
    add(current, 'createTexture')
    let w = texture.width, h = texture.height, d = texture.depthOrArrayLayers, n = 0
    for (let m = 0; m < texture.mipLevelCount; m++) {
      n += w * h * d * texture.sampleCount
      w = Math.max(1, w >> 1)
      h = Math.max(1, h >> 1)
      if (texture.dimension === '3d') d = Math.max(1, d >> 1)
    }
    image('capacity', texture, [n])
    return texture
  })
  wrap(GPUQueue, 'writeBuffer', run => function (buffer, destination, data, start = 0, length) {
    run.apply(this, arguments)
    const unit = data.BYTES_PER_ELEMENT ?? 1
    record('upload', role(buffer), buffer, length === undefined ? data.byteLength - start * unit : length * unit)
  })
  wrap(GPUQueue, 'writeTexture', run => function (destination, data, layout, size) {
    run.apply(this, arguments)
    image('upload', destination.texture, size)
  })
  wrap(GPUQueue, 'copyExternalImageToTexture', run => function (source, destination, size) {
    run.apply(this, arguments)
    image('external', destination.texture, size)
  })
  wrap(GPUCommandEncoder, 'copyBufferToBuffer', run => function (src, offset, dest, start, size) {
    run.apply(this, arguments)
    add(current, 'bufferCopies')
    const bytes = typeof offset === 'number' ? size ?? src.size - offset : dest ?? src.size
    add(current, 'copyBytes', bytes)
  })
  // Large row-aligned textures may be staged in a mapped buffer and
  // submitted outside the normal frame instead of using queue.writeTexture.
  wrap(GPUCommandEncoder, 'copyBufferToTexture', run => function (source, destination, size) {
    run.apply(this, arguments)
    image(source.buffer.usage & U.MAP_WRITE ? 'staged' : 'deviceCopy', destination.texture, size)
  })
  wrap(GPUCommandEncoder, 'copyTextureToTexture', run => function (source, destination, size) {
    run.apply(this, arguments)
    image('deviceCopy', destination.texture, size)
  })
  wrap(GPUCommandEncoder, 'copyTextureToBuffer', run => function (source, destination, size) {
    run.apply(this, arguments)
    image('toBuffer', source.texture, size)
  })
  wrap(GPUQueue, 'submit', run => function (buffers) {
    const row = current
    const at = performance.now()
    run.call(this, buffers)
    add(row, 'submitMs', performance.now() - at)
    add(row, 'submits')
    if (Array.isArray(buffers)) {
      add(row, 'commands', buffers.length)
      if (buffers.some(b => b.label === 'Diagnostic timestamp readback')) add(row, 'diagnosticSubmits')
    }
    last = row
  })
  // Observe existing completion promises only. They include callback delay,
  // and correspond to all work on this queue before the call.
  wrap(GPUQueue, 'onSubmittedWorkDone', run => function () {
    const promise = run.call(this), row = last
    if (!row) return promise
    const at = performance.now()
    add(row, 'fences')
    row.maxFences = Math.max(row.maxFences ?? 0, ++inFlight)
    const finish = () => {
      --inFlight
      row.callbackMs = Math.max(row.callbackMs ?? 0, performance.now() - at)
    }
    promise.then(finish, finish)
    return promise
  })
}
