// Diagnostic fixture only. Read the displayed swapchain and the temporal
// signed depth from the same frame, before the next camera can replace either.
// One dispatch converts them to compact top-to-bottom colour and depth planes.
// The recorder serializes this function into the flight page.
export function flightCapture(engine, width, height, accept, fail, batchSize = 4, depthOnly = false) {
  const device = engine._device, area = width * height, plane = area * 4
  const programs = new Map(), free = [], batches = [], textures = []
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
  const output = device.createBuffer({ size: plane * 2, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
  let image, filling, final, closed = false, sequence = 0, pending = 0
  function program(deep) {
    if (programs.has(deep)) return programs.get(deep)
    const label = 'Flight • motion probe'
    // Swapchain row zero is the top. The offscreen projection has Babylon's
    // render-to-texture Y flip, so signed depth is read from the opposite row.
    const code = `
      @group(0) @binding(0) var<storage,read_write> result: array<u32>;
      ${depthOnly ? '' : `
        @group(0) @binding(1) var image: texture_2d<f32>;
        @group(0) @binding(2) var linearClamp: sampler;`}
      ${deep ? '@group(0) @binding(3) var distanceMap: texture_2d<f32>;' : ''}
      @compute @workgroup_size(16,8)
      fn capture(@builtin(global_invocation_id) id: vec3u) {
        let extent = vec2u(${width},${height});
        if (any(id.xy >= extent)) { return; }
        let i = id.y * extent.x + id.x;
        ${depthOnly ? '' : `
          let uv = (vec2f(id.xy) + .5) / vec2f(extent);
          result[i] = pack4x8unorm(textureSampleLevel(image, linearClamp, uv, 0.));`}
        ${deep ? `
          let p = vec2u(id.x, extent.y-1u-id.y);
          let q = ((p*2u+1u) * textureDimensions(distanceMap)) / (extent*2u);
          result[i + ${depthOnly ? 0 : area}u] = bitcast<u32>(textureLoad(distanceMap, q, 0).a);` : ''}
      }`
    const module = device.createShaderModule({ label, code })
    const pipeline = device.createComputePipeline({ label, layout: 'auto', compute: { module } })
    programs.set(deep, pipeline)
    return pipeline
  }
  function release() {
    closed = true
    for (const slot of [...free, ...batches]) {
      clearTimeout(slot.timeout)
      slot.buffer.destroy()
    }
    for (const t of textures) t.destroy()
    output.destroy()
    free.length = batches.length = 0
    filling = undefined
  }
  function error(reason) {
    if (closed) return
    release()
    fail(String(reason))
  }
  function drain() {
    while (batches[0]?.mapped) {
      const slot = batches[0], start = performance.now()
      const data = slot.buffer.getMappedRange()
      // Only depth is retained to compare the next pair. Colour belongs to
      // the callback until it returns. Copy no full-size image into JS.
      for (const { item, deep, offset } of slot.items) {
        if (item.r.frame !== sequence++) throw Error('Out-of-order flight capture')
        const rgba = depthOnly ? undefined : new Uint8ClampedArray(data, offset, plane)
        const heights = deep ? new Float32Array(data, offset + (depthOnly ? 0 : plane), area).slice() : undefined
        if (heights && !heights.every(Number.isFinite)) throw Error('Invalid depth at frame ' + item.r.frame)
        accept(item, rgba, heights)
        pending--
      }
      slot.buffer.unmap()
      slot.items.at(-1).item.r.readBatchMs = performance.now() - start
      slot.items.length = slot.ready = 0
      slot.mapping = slot.mapped = false
      clearTimeout(slot.timeout)
      slot.timeout = undefined
      free.push(batches.shift())
    }
    if (final && !pending) {
      release()
      final(sequence)
    }
  }
  function map(slot) {
    if (slot.mapping || slot === filling || slot.ready < slot.items.length) return
    slot.mapping = true
    void slot.buffer.mapAsync(GPUMapMode.READ).then(() => {
      if (closed) return
      slot.mapped = true
      drain()
    }).catch(error)
  }
  function enqueue(item, target) {
    if (closed || final) throw Error('Flight capture after the last picture')
    try {
      if (pending >= 16) throw Error('Capture fell more than 16 frames behind')
      const depth = target?.texture?._hardwareTexture?.view
      if ((depthOnly || target) && !depth) throw Error('Missing signed depth')
      if (!filling) {
        filling = free.pop() ?? {
          buffer: device.createBuffer({ size: plane * batchSize * 2, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }),
          items: [], ready: 0,
        }
        batches.push(filling)
      }
      const slot = filling, offset = slot.items.length * plane * 2
      slot.items.push({ item, deep: !!depth, offset })
      if (slot.items.length === batchSize) filling = undefined
      const pipeline = program(!!depth)
      engine._endCurrentRenderPass()
      const encoder = engine._renderEncoder
      const entries = [{ binding: 0, resource: { buffer: output } }]
      if (!depthOnly) {
        const frame = engine._context.getCurrentTexture()
        if (!image || image.width !== frame.width || image.height !== frame.height || image.format !== frame.format) {
          image = device.createTexture({ size: [frame.width, frame.height], format: frame.format,
            usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING })
          textures.push(image)
        }
        // Babylon configures its swapchain with COPY_SRC and RENDER_ATTACHMENT.
        // Its canvas texture cannot be sampled directly.
        encoder.copyTextureToTexture({ texture: frame }, { texture: image }, [frame.width, frame.height])
        entries.push({ binding: 1, resource: image.createView() }, { binding: 2, resource: sampler })
      }
      if (depth) entries.push({ binding: 3, resource: depth })
      const pass = encoder.beginComputePass({ label: 'Flight • motion probe' })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }))
      pass.dispatchWorkgroups(Math.ceil(width / 16), Math.ceil(height / 8))
      pass.end()
      encoder.copyBufferToBuffer(output, 0, slot.buffer, offset, depth && !depthOnly ? 2 * plane : plane)
      item.r.captureBacklog = ++pending
      engine.onEndFrameObservable.addOnce(() => {
        // Each frame gets its own upper bound on GPU completion even if
        // several CPU readbacks share a mapping. This is not presentation.
        if (closed) return
        if (slot.ready === 0 && !slot.timeout)
          slot.timeout = setTimeout(() => error('Flight capture stalled at frame ' + item.r.frame), 30000)
        void device.queue.onSubmittedWorkDone().then(() => {
          if (closed) return
          item.r.fenceByMs = performance.now()
          slot.ready++
          map(slot)
        }).catch(error)
      })
    } catch (e) { error(e) }
  }
  return { enqueue, finish(done) {
    if (closed) return
    final = done
    const tail = filling
    filling = undefined
    if (tail) map(tail)
    drain()
  } }
}
