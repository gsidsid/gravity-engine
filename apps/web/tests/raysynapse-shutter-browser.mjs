// The actual packed physical resolve with separate sharp history and HDR
// display attachments. Use an opaque test chart with known motion and
// adjacent depth, opacity, velocity and disocclusion boundaries.
export async function expose({ programs, cases }) {
  const { device } = window.fixture
  const format = 'rgba16float', width = 64, height = 32, size = [width, height]
  const bytesPerRow = width * 8, bytes = bytesPerRow * height
  const U = GPUBufferUsage, T = GPUTextureUsage
  const owned = []
  const keep = item => { owned.push(item); return item }
  const buffer = (size, usage) => keep(device.createBuffer({ size, usage }))
  const image = (size, usage) => keep(device.createTexture({ format, size, usage }))
  const target = () => image(size, T.RENDER_ATTACHMENT | T.COPY_SRC)
  const history = target(), display = target()
  const previous = image(size, T.TEXTURE_BINDING)
  const detail = [0, 1].map(() => buffer(bytes, U.STORAGE))
  const frame = buffer(1024, U.UNIFORM | U.COPY_DST), meter = buffer(16, U.STORAGE)
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
  const read = buffer(2 * bytes, U.COPY_DST | U.MAP_READ)
  const triangle = device.createShaderModule({ code: [
    '@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {',
    '  let corner = vec2f(f32((i << 1u) & 2u), f32(i & 2u));',
    '  return vec4f(corner * 2. - 1., 0., 1.);',
    '}',
  ].join('\n') })
  try {
    const compile = (code, constants) => device.createRenderPipelineAsync({
      layout: 'auto', vertex: { module: triangle, entryPoint: 'vertex' },
      fragment: { module: device.createShaderModule({ code }), constants, entryPoint: 'psResolve', targets: [{ format }, { format }] },
    })
    const dynamic = await Promise.all(programs.map(code => compile(code)))
    const specialized = await Promise.all([1, 2].map(flightGrid => compile(programs[1], { flightGrid })))
    const rows = []
    for (const [w, h] of [[64, 32], [43, 21], [32, 16]]) {
      const pipelines = [...dynamic, specialized[Number(w < width)]]
      const colour = image([w, h], T.TEXTURE_BINDING | T.COPY_DST)
      const motion = image([w, h], T.TEXTURE_BINDING | T.COPY_DST)
      const inputs = [{buffer:frame}, colour.createView(), motion.createView(), previous.createView(), sampler, null,
        {buffer:detail[0]}, {buffer:detail[1]}]
      const bindings = pipelines.map(pipeline => [inputs, [{buffer:meter}]].map((values, index) =>
        device.createBindGroup({ layout: pipeline.getBindGroupLayout(index),
          entries: values.flatMap((resource, binding) => resource ? [{binding, resource}] : []),
        })))
      let reference
      let expected
      const compare = cases.flatMap(c => c.program === 1 ? [c, { ...c, program: 2 }] : [c])
      for (const { program, pixels, shutter, limit, cut, key } of compare) {
        const constants = new Float32Array(256)
        constants[71] = constants[119] = 1
        constants.set([w, h, 1 / w, 1 / h], 88)
        constants.set([cut ? 0 : .88, 1, 0, -1], 100)
        constants.set([width, height], 122)
        constants.set([0, 0, 1, w === width ? 0 : 4], 132)
        constants.set([1, 0, shutter, limit], 140)
        device.queue.writeBuffer(frame, 0, constants)
        const colours = new Float16Array(w*h*4), vectors = new Float16Array(w*h*4)
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const k = 4 * (x + w*y), row = Math.floor(8*y/h), right = x >= w/2
          const v = row >= 4 ? (right ? .9 : .1) : (x%2 ? .9 : .1)
          const z = row === 3 ? 65000 : row === 4 && right ? 6 : 16
          const d = row === 1 || row === 5 && right ? 0 : pixels / width
          vectors.set([d, 0, row === 2 || row === 6 && right ? 0 : z, z], k)
          colours.set([v, v, v, row === 7 && right ? .65 : 1], k)
        }
        device.queue.writeTexture({ texture: colour }, colours, { bytesPerRow: 8*w }, [w, h])
        device.queue.writeTexture({ texture: motion }, vectors, { bytesPerRow: 8*w }, [w, h])
        const encoder = device.createCommandEncoder()
        const pass = encoder.beginRenderPass({ colorAttachments: [display, history].map(texture =>
          ({ view: texture.createView(), loadOp: 'clear', storeOp: 'store' })) })
        pass.setPipeline(pipelines[program])
        bindings[program].forEach((group, i) => pass.setBindGroup(i, group))
        pass.draw(3)
        pass.end()
        for (const [i, texture] of [display, history].entries())
          encoder.copyTextureToBuffer({ texture }, { buffer: read, bytesPerRow, offset: bytes*i }, size)
        device.queue.submit([encoder.finish()])
        await read.mapAsync(GPUMapMode.READ)
        const imageData = new Float16Array(read.getMappedRange())
        const bits = new Uint16Array(imageData.buffer)
        if (program === 1) expected = bits.slice()
        if (program === 2) {
          if (!expected.every((v, i) => v === bits[i])) throw Error('Specialized shutter mismatch ' + w + ' ' + key)
          read.unmap()
          continue
        }
        if (!reference) reference = imageData.slice()
        let sharp = 0, covered = 0, leak = 0, max = 0, invalid = 0
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          const k = 4 * (x + width*y)
          const value = imageData[k]
          const error = Math.abs(value - reference[k])
          const historyStart = bytes/2 + k
          if (!Number.isFinite(value) || value < 0) invalid++
          // History colour is never read from the display output.
          if (imageData[historyStart] !== reference[historyStart]) sharp++
          const row = Math.floor(8 * Math.floor((y + .5) * h / height) / h)
          if (row === 0 && x >= 8 && x < width - 8) {
            covered += error
            max = Math.max(max, error)
          } else if (row > 0) leak = Math.max(leak, error)
        }
        rows.push({key, w, sharp, covered, leak, max, invalid})
        read.unmap()
      }
    }
    return rows
  } finally {
    for (const r of owned) r.destroy()
  }
}
