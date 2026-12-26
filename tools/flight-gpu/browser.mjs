// One isolated browser page per case. The JavaScript baseline measures only the
// skylight loop, with the same packed positions and output as all three shaders.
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

function webgl(position, n, batch, source) {
  const gl = new OffscreenCanvas(n, n).getContext('webgl2', { antialias: false })
  if (!gl) throw Error('No WebGL 2 context')
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
  if (/swiftshader|llvmpipe|software/i.test(name)) throw Error('Software adapter: ' + name)
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const program = gl.createProgram()
  function compile(type, text) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, text)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  compile(
    gl.VERTEX_SHADER,
    `#version 300 es
    void main() {
      vec2 uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(2.0 * uv - 1.0, 0.0, 1.0);
    }`,
  )
  compile(gl.FRAGMENT_SHADER, source)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)

  function texture(format) {
    const value = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, value)
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, n, n)
    for (const filter of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, filter, gl.NEAREST)
    return value
  }
  const targets = Array.from({ length: batch }, () => {
    const target = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture(gl.RGBA8UI), 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Incomplete target')
    return target
  })
  texture(gl.RGBA32F)
  const out = new Uint8Array(4 * n * n)
  function read(index) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets[index])
    gl.readPixels(0, 0, n, n, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, out)
    return out
  }

  // Chrome needs an event-loop turn before it can signal a fence. A zero
  // timeout with setTimeout would add milliseconds of timer clamping.
  const { port1, port2 } = new MessageChannel()
  const turn = () =>
    new Promise((resolve) => {
      port1.onmessage = resolve
      port2.postMessage(0)
    })
  async function wait(ready) {
    const end = performance.now() + 10000
    do {
      await turn()
      if (performance.now() > end) throw Error('WebGL completion timeout')
    } while (!ready())
  }
  async function run(mode, count) {
    if (mode === 'uploaded' || mode === 'roundTrip')
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, gl.FLOAT, position)
    const query = mode === 'gpuBatch' && gl.createQuery()
    if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query)
    for (let i = 0; i < count; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[i])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    if (mode === 'roundTrip') return read(0)
    if (query) {
      gl.endQuery(timer.TIME_ELAPSED_EXT)
      gl.flush()
      await wait(() => gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE))
      const ns = gl.getQueryParameter(query, gl.QUERY_RESULT)
      gl.deleteQuery(query)
      return gl.getParameter(timer.GPU_DISJOINT_EXT) ? null : ns / 1e6
    }
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    await wait(() => {
      const status = gl.clientWaitSync(fence, 0, 0)
      if (status === gl.WAIT_FAILED) throw Error('WebGL fence failed')
      return status !== gl.TIMEOUT_EXPIRED
    })
    gl.deleteSync(fence)
  }
  return {
    run,
    read,
    timer,
    device: { name, timer: !!timer },
    close() {
      port1.close()
      port2.close()
      const error = gl.getError()
      if (gl.isContextLost() || error) throw Error('WebGL error: ' + error)
    },
  }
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
  const { device, run, read, timer, close } = await { cpu, webgl, webgpu }[backend](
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
