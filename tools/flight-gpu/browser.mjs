// One isolated browser page per case. The JavaScript baseline measures only the
// skylight loop, with the same packed positions and output as both compute shaders.
function cpu(position, n) {
  const out = new Uint8Array(4 * n * n)
  function run() {
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = 4 * (j * n + i)
        let obstruction = 0
        for (let y = -1; y <= 1; y++)
          for (let x = -1; x <= 1; x++) {
            if (!x && !y) continue
            let slope = 0
            for (let step = 1; step <= 27; step *= 3) {
              const col = i + x * step,
                row = j + y * step
              if (col < 0 || col >= n || row < 0 || row >= n) break
              const p = 4 * (row * n + col)
              const dx = position[p] - position[k],
                dz = position[p + 2] - position[k + 2]
              slope = Math.max(
                slope,
                (position[p + 1] - position[k + 1]) / Math.sqrt(dx * dx + dz * dz),
              )
            }
            obstruction += slope / Math.sqrt(1 + slope * slope)
          }
        out[k] = out[k + 3] = 255
        out[k + 1] = 255 * Math.max(0, 1 - 0.14 * obstruction)
        out[k + 2] = 0
      }
  }
  return { run, read: () => out, device: { name: 'JavaScript' } }
}

async function webgpu(position, n, batch, source) {
  const adapter = await navigator.gpu?.requestAdapter()
  if (!adapter || adapter.info.isFallbackAdapter) throw Error('No hardware WebGPU adapter')
  const timer = adapter.features.has('timestamp-query')
  const device = await adapter.requestDevice({ requiredFeatures: timer ? ['timestamp-query'] : [] })
  device.pushErrorScope('validation')
  const pipeline = await device.createComputePipelineAsync({
    layout: 'auto',
    compute: { module: device.createShaderModule({ code: source }), entryPoint: 'horizon' },
  })
  const size = [n, n],
    width = Math.ceil(n / 8)
  const input = device.createTexture({
    size,
    format: 'rgba32float',
    usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
  })
  const targets = Array.from({ length: batch }, () =>
    device.createTexture({
      size,
      format: 'rgba8uint',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC,
    }),
  )
  const bindings = targets.map((target) =>
    device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: input.createView() },
        { binding: 1, resource: target.createView() },
      ],
    }),
  )
  const bytesPerRow = Math.ceil((4 * n) / 256) * 256
  const staging = device.createBuffer({
    size: bytesPerRow * n,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  })
  const out = new Uint8Array(4 * n * n)
  async function read(index, commands = device.createCommandEncoder()) {
    commands.copyTextureToBuffer({ texture: targets[index] }, { buffer: staging, bytesPerRow }, size)
    device.queue.submit([commands.finish()])
    await staging.mapAsync(GPUMapMode.READ)
    const data = new Uint8Array(staging.getMappedRange())
    for (let j = 0; j < n; j++)
      out.set(data.subarray(j * bytesPerRow, j * bytesPerRow + 4 * n), j * 4 * n)
    staging.unmap()
    return out
  }
  const querySet = timer && device.createQuerySet({ type: 'timestamp', count: 2 })
  const resolved =
    timer &&
    device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC })
  async function run(mode, count) {
    if (mode === 'uploaded' || mode === 'roundTrip')
      device.queue.writeTexture({ texture: input }, position, { bytesPerRow: 16 * n }, size)
    const commands = device.createCommandEncoder()
    const pass = commands.beginComputePass(
      mode === 'gpuBatch'
        ? {
            timestampWrites: { querySet, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 },
          }
        : {},
    )
    pass.setPipeline(pipeline)
    for (let i = 0; i < count; i++) {
      pass.setBindGroup(0, bindings[i])
      pass.dispatchWorkgroups(width, width)
    }
    pass.end()
    if (mode === 'roundTrip') return read(0, commands)
    if (mode === 'gpuBatch') {
      commands.resolveQuerySet(querySet, 0, 2, resolved, 0)
      commands.copyBufferToBuffer(resolved, 0, staging, 0, 16)
      device.queue.submit([commands.finish()])
      await staging.mapAsync(GPUMapMode.READ)
      const [start, end] = new BigUint64Array(staging.getMappedRange(), 0, 2)
      staging.unmap()
      return Number(end - start) / 1e6
    }
    device.queue.submit([commands.finish()])
    await device.queue.onSubmittedWorkDone()
  }
  const { vendor, architecture, description } = adapter.info
  return {
    run,
    read,
    timer,
    device: { vendor, architecture, description, timer },
    async close() {
      const error = await device.popErrorScope()
      device.destroy()
      if (error) throw Error(error.message)
    },
  }
}

export async function probe({ backend, n, samples, batch, shader }) {
  const position = new Float32Array(await (await fetch('/position')).arrayBuffer())
  if (position.length !== n * n * 4) throw Error('Wrong position map size')
  const start = performance.now()
  const { device, run, read, timer, close } = await { cpu, webgpu }[backend](
    position,
    n,
    batch,
    shader,
  )
  const setup = performance.now() - start
  const begin = performance.now()
  await run('roundTrip', 1)
  const first = performance.now() - begin
  const initial = (await read(0)).slice()
  const modes = backend === 'cpu' ? ['cpu'] : ['resident', 'uploaded', 'roundTrip', 'batch']
  const times = Object.fromEntries(modes.map((mode) => [mode, []]))
  if (timer) times.gpuBatch = []
  for (let i = samples ? -6 : -1; i < samples; i++) {
    for (let j = 0; j < modes.length; j++) {
      const mode = modes[(i + j + 8) % modes.length],
        count = mode === 'batch' ? batch : 1
      const before = performance.now()
      await run(mode, count)
      if (i >= 0) times[mode].push((performance.now() - before) / count)
    }
    if (timer && samples) {
      const elapsed = await run('gpuBatch', batch)
      if (i >= 0 && elapsed > 0) times.gpuBatch.push(elapsed / batch)
    }
  }
  for (let i = 0; i < (backend === 'cpu' ? 1 : batch); i++) {
    const pixels = await read(i)
    if (pixels.some((byte, index) => byte !== initial[index])) throw Error('Inconsistent batch at ' + i)
  }
  await close?.()
  return { setup, first, times, device, isolated: crossOriginIsolated, rgba: initial.toBase64() }
}
