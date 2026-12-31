/** An opaque, rigidly moving plate. The lamp is 1.1 output pixels high.
 * A band of sinusoidal louvers below it has a known pixel-integrated color.
 * Reproject the actual half-float history and packed detail across jitter phases. */
export async function followPlate(sources) {
  const { device } = window.fixture
  const W = 64, H = 32, frames = 37, bytes = 8 * W * H, format = 'rgba16float'
  const triangle = device.createShaderModule({ code: [
    '@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {',
    '  let corner = vec2f(f32((i << 1u) & 2u), f32(i & 2u));',
    '  return vec4f(corner * 2. - 1., 0., 1.);',
    '}',
  ].join('\n') })
  const programs = await Promise.all(sources.map(code => device.createRenderPipelineAsync({
    layout: 'auto', vertex: { module: triangle, entryPoint: 'vertex' },
    fragment: { module: device.createShaderModule({ code }), entryPoint: 'psResolve', targets: [{ format }, { format }] },
  })))
  const owned = []
  const keep = item => { owned.push(item); return item }
  const U = GPUBufferUsage, T = GPUTextureUsage
  const buffer = (size, usage) => keep(device.createBuffer({ size, usage }))
  const texture = (width, height, usage) => keep(device.createTexture({ format, size: [width, height], usage }))
  const frame = buffer(1024, U.UNIFORM | U.COPY_DST), meter = buffer(16, U.STORAGE)
  const read = buffer(frames * bytes, U.COPY_DST | U.MAP_READ)
  const detail = [0, 1].map(() => buffer(bytes, U.STORAGE | U.COPY_DST))
  const history = [0, 1].map(() => texture(W, H, T.RENDER_ATTACHMENT | T.TEXTURE_BINDING | T.COPY_SRC))
  const display = texture(W, H, T.RENDER_ATTACHMENT).createView()
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
  const results = []
  function halton(n, radix) {
    let offset = -.5, weight = 1
    for (; n > 0; n = Math.floor(n / radix)) offset += (weight /= radix) * (n % radix)
    return offset
  }
  const step = Math.PI / 3.8
  try {
    for (const [w, h] of [[32, 16], [43, 21], [64, 32]]) {
      const light = texture(w, h, T.TEXTURE_BINDING | T.COPY_DST)
      const motion = texture(w, h, T.TEXTURE_BINDING | T.COPY_DST)
      let reference
      for (const program of programs) {
        const state = device.createBindGroup({
          layout: program.getBindGroupLayout(1), entries: [{ binding: 0, resource: { buffer: meter } }],
        })
        const banks = [0, 1].map(k => {
          const bindings = [
            { buffer: frame }, light.createView(), motion.createView(), history[1 - k].createView(),
            sampler, null, { buffer: detail[1 - k] }, { buffer: detail[k] },
          ]
          return device.createBindGroup({
            layout: program.getBindGroupLayout(0),
            entries: bindings.flatMap((resource, binding) => resource ? [{ binding, resource }] : []),
          })
        })
        for (const store of detail) device.queue.writeBuffer(store, 0, new Uint8Array(bytes))
        for (let i = 0; i < frames; i++) {
          const jx = -halton(i % 32 + 1, 2), jy = halton(i % 32 + 1, 3)
          // After the cut, turn quickly, lose one motion vector field, then
          // test low feedback, exposure changes and translucent surfaces.
          const cut = i === 0 || i === 28
          const constants = new Float32Array(256)
          constants[71] = constants[119] = 1
          constants.set([w, h, 1 / w, 1 / h], 88)
          constants.set([cut ? 0 : i === 34 ? .74 : .88, i, 0, i === 35 ? -.92 : -1], 100)
          constants.set([jx / w, jy / h], 108)
          constants.set([W, H], 122)
          constants.set([0, 0, 1, w === W ? 0 : 4], 132)
          device.queue.writeBuffer(frame, 0, constants)
          const colors = new Float16Array(w * h * 4), vectors = new Float16Array(w * h * 4)
          for (let k = 0; k < w * h; k++) {
            const u = (k % w + .5 - jx) * W / w - i * .31, v = (Math.floor(k / w) + .5 - jy) * H / h - i * .11
            const lamp = i < 22 && Math.abs(v - 8) < .55
            const sample = v >= 16 ? .31 + .25 * Math.cos(2 * step * u) : lamp ? 1.7 : .05 + .001 * Math.sin(u * 1.35)
            colors.set([sample, sample, sample, i === 36 ? .65 : 1], 4 * k)
            const turn = i >= 29 && i <= 33
            vectors.set([(turn ? -7 : -.31) / W, -.11 / H, cut || i === 31 ? 0 : 40, 40], 4 * k)
          }
          device.queue.writeTexture({ texture: light }, colors, { bytesPerRow: 8 * w }, [w, h])
          device.queue.writeTexture({ texture: motion }, vectors, { bytesPerRow: 8 * w }, [w, h])
          const encoder = device.createCommandEncoder(), texture = history[i & 1]
          const pass = encoder.beginRenderPass({ colorAttachments: [
            { view: display, loadOp: 'clear', storeOp: 'discard' },
            { view: texture.createView(), loadOp: 'clear', storeOp: 'store' },
          ] })
          pass.setPipeline(program)
          pass.setBindGroup(0, banks[i & 1])
          pass.setBindGroup(1, state)
          pass.draw(3)
          pass.end()
          encoder.copyTextureToBuffer({ texture }, { buffer: read, bytesPerRow: W * 8, offset: i * bytes }, [W, H])
          device.queue.submit([encoder.finish()])
        }
        await read.mapAsync(GPUMapMode.READ)
        const picture = new Float16Array(read.getMappedRange())
        reference ??= picture.slice()
        let missing = 0, error = 0, off = 0, changed = 0, invalid = 0
        for (let i = 0; i < frames; i++) for (let k = 0; k < W * H; k++) {
          const at = 4 * (k + i * W * H), x = k % W, y = Math.floor(k / W), observed = picture[at]
          if (!Number.isFinite(observed) || observed < 0 || picture[at + 3] !== reference[at + 3]) invalid++
          if ((w === W || i >= 28) && observed !== reference[at]) changed++
          if (x < 10 || x >= 54) continue
          if (i >= 8 && i < 22) {
            if (y === Math.floor(8 + i * .11) && observed < .29) missing++
            if (y >= 22 && y < 28) {
              const target = .31 + .25 * Math.sin(step) / step * Math.cos(2 * step * (x + .5 - i * .31))
              error += Math.abs(target - observed)
            }
          }
          if (i >= 25 && i < 28 && y >= 6 && y < 14) off = Math.max(off, observed)
        }
        read.unmap()
        results.push({ width: w, missing, error, off, changed, invalid })
      }
    }
  } finally {
    for (const resource of owned) resource.destroy()
  }
  return results
}
