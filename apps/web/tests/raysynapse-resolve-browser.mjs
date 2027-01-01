/** Compare both physical resolve attachments and packed detail, bit for bit.
 * The stationary coverage policy has its own tests. Limit feedback here so
 * that the unmodified SDK is an independent reference for the sampling. */
export async function compareResolve(sources) {
  const { device } = window.fixture
  const W = 32, H = 19, bytes = W * H * 8 // A half-float row is exactly 256 bytes.
  const format = 'rgba16float', visibility = GPUShaderStage.FRAGMENT
  const primary = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility, buffer: {} },
    ...[1, 2, 3].map(binding => ({ binding, visibility, texture: {} })),
    { binding: 4, visibility, sampler: {} },
    { binding: 6, visibility, buffer: { type: 'read-only-storage' } },
    { binding: 7, visibility, buffer: { type: 'storage' } },
  ] })
  const meter = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility, buffer: { type: 'read-only-storage' } },
  ] })
  const layout = device.createPipelineLayout({ bindGroupLayouts: [primary, meter] })
  const triangle = device.createShaderModule({ code: `
    @vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
      let corner = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
      return vec4f(corner * 2. - 1., 0., 1.);
    }
  ` })
  const program = (code, constants) => device.createRenderPipelineAsync({
    layout, vertex: { module: triangle, entryPoint: 'vertex' },
    fragment: { module: device.createShaderModule({ code }), constants, entryPoint: 'psResolve', targets: [{ format }, { format }] },
  })
  const dynamic = await Promise.all(sources.map(code => program(code)))
  const specialized = await Promise.all([1, 2].map(flightGrid => program(sources.at(-1), { flightGrid })))
  const owned = []
  const keep = item => { owned.push(item); return item }
  const buffer = (size, usage) => keep(device.createBuffer({ size, usage }))
  const texture = (w, h, pixel) => {
    const image = keep(device.createTexture({
      format, size: [w, h], usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }))
    const data = new Float16Array(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(pixel(x, y), 4 * (y * w + x))
    device.queue.writeTexture({ texture: image }, data, { bytesPerRow: 8 * w }, [w, h])
    return image.createView()
  }
  const U = GPUBufferUsage, T = GPUTextureUsage
  const uniform = buffer(1024, U.UNIFORM | U.COPY_DST)
  const next = buffer(bytes, U.STORAGE | U.COPY_SRC | U.COPY_DST)
  const prior = buffer(bytes, U.STORAGE)
  const read = buffer(3 * bytes, U.MAP_READ | U.COPY_DST)
  const state = device.createBindGroup({
    layout: meter, entries: [{ binding: 0, resource: { buffer: buffer(16, U.STORAGE) } }],
  })
  const images = [0, 1].map(() => keep(device.createTexture({
    format, size: [W, H], usage: T.RENDER_ATTACHMENT | T.COPY_SRC,
  })))
  const previous = texture(W, H, (x, y) => [.05 + x * .01, .12, .19, y % 4 ? 2400 : 90])
  const sampler = device.createSampler()
  const checked = []
  try {
    for (const [name, w, h, flags] of [
      ['native', W, H, 0], ['reduced', 21, 13, 4], ['cut', 21, 13, 4],
      ['moving', 21, 13, 4], ['recovery', 21, 13, 8], ['single', 1, 1, 4],
      ['crown', W, H, 0],
    ]) {
      const crown = name === 'crown'
      const programs = [...dynamic, specialized[Number(flags >= 4)]]
      const light = texture(w, h, (x, y) => crown ? [.8, .8, .8, 1] : [
        x % 7 ? .07 : 4, y % 5 ? .1 : 12, .03, [0, .25, .7, 1][(x + y) % 4],
      ])
      const motion = texture(w, h, (x, y) => {
        if (crown) return [0, 0, x < 16 ? -2400 : 2400, 2048]
        const id = (7 * x + 3 * y) % 13, depth = x % 5 ? 2400 : 90
        if (id < 3) return [0, 0, 0, 0] // Sky and translucent draws without a surface.
        const z = id === 5 ? 0 : id === 9 ? -2 : depth // Invalid, mirrored, ordinary.
        return name === 'moving' ? [(x % 5 - 2) / W, (y % 3 - 1) / H, z, depth] : [0, 0, z, depth]
      })
      const frame = new Float32Array(256)
      frame[71] = 1 // Exposure.
      frame.set([w, h, 1 / w, 1 / h], 88)
      frame.set([name === 'cut' ? 0 : crown ? .88 : .75, 17, 0, -1], 100)
      frame.set([.35, .12, .09, 1], 104) // Nonblack clear exposes lost alpha or zero-depth taps.
      frame.set([.38 / w, -.25 / h], 108)
      frame[119] = 1 // Attachment scale.
      frame.set([W, H], 122)
      frame.set([0, 0, 1, flags], 132)
      device.queue.writeBuffer(uniform, 0, frame)
      const resources = [{ buffer: uniform }, light, motion, previous, sampler, null, { buffer: prior }, { buffer: next }]
      const group = device.createBindGroup({
        layout: primary, entries: resources.flatMap((resource, binding) => resource ? [{ binding, resource }] : []),
      })
      let expected
      for (const program of programs) {
        if (crown && program === programs[0]) continue
        const encoder = device.createCommandEncoder()
        encoder.clearBuffer(next)
        const pass = encoder.beginRenderPass({
          colorAttachments: images.map(t => ({ view: t.createView(), loadOp: 'clear', storeOp: 'store' })),
        })
        pass.setPipeline(program)
        pass.setBindGroup(0, group)
        pass.setBindGroup(1, state)
        pass.draw(3)
        pass.end()
        images.forEach((texture, i) => encoder.copyTextureToBuffer({ texture },
          { buffer: read, bytesPerRow: 8 * W, offset: i * bytes }, [W, H]))
        encoder.copyBufferToBuffer(next, 0, read, bytes * 2, bytes)
        device.queue.submit([encoder.finish()])
        await read.mapAsync(GPUMapMode.READ)
        const lanes = new Uint16Array(read.getMappedRange())
        if (crown) {
          // Uniform current colour leaves no neighbourhood support for
          // the previous green (.12). Marked coverage keeps .95 × .96
          // of it. Ordinary surfaces and every fourth row (wrong prior
          // depth) must use the current .8. All depths stay current.
          const history = new Float16Array(lanes.buffer, bytes, W * H * 4)
          for (let k = 0; k < W * H; k++) {
            const valid = k % W < 16 && Math.floor(k / W) % 4 !== 0
            const target = valid ? .8 + (.12 - .8) * .95 * .96 : .8
            if (!(Math.abs(history[4*k + 1] - target) < .002) || history[4*k + 3] !== 2048)
              throw Error('Wrong canopy colour or depth at ' + k + ' (' + history[4*k + 1] + ')')
          }
        } else if (!expected) {
          expected = lanes.slice()
          if (!lanes[0] || !lanes[bytes / 2] || (flags && !lanes.subarray(bytes).some(Boolean)))
            throw Error('Empty physical resolve in ' + name)
        } else {
          const index = lanes.findIndex((value, i) => value !== expected[i])
          if (index >= 0) throw Error(`Physical resolve changed ${name} lane ${index}`)
        }
        read.unmap()
      }
      checked.push(name)
    }
  } finally {
    for (const item of owned) item.destroy()
  }
  return checked
}
