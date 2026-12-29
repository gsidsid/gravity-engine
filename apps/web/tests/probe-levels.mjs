// Experiment for probe-mipmaps.test.mjs. This is deliberately outside the
// flight build until both byte equivalence and the paired savings are known.
export function together(engine, target) {
  const device = engine._device
  const cube = target.getInternalTexture()._hardwareTexture.underlyingResource
  const { maxColorAttachments, maxColorAttachmentBytesPerSample } = device.limits
  const count = maxColorAttachments >= 6 && maxColorAttachmentBytesPerSample >= 48 ? 6 : 3
  const faces = Array.from({ length: count }, (_, i) => i)
  const label = 'Observation levels'
  const module = device.createShaderModule({ label, code: `
    struct Quad { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
    @vertex fn vs(@builtin(vertex_index) i: u32) -> Quad {
      let uv = vec2f(f32(i & 1u), f32(i >> 1u));
      return Quad(vec4f(2. * uv.x - 1., 1. - 2. * uv.y, 0., 1.), uv);
    }
    struct Colors { ${faces.map(i => '@location(' + i + ') c' + i + ': vec4f').join(', ')} }
    @group(0) @binding(0) var image: texture_2d_array<f32>;
    @group(0) @binding(1) var linearClamp: sampler;
    @fragment fn fs(v: Quad) -> Colors {
      return Colors(${faces.map(i => 'textureSampleLevel(image, linearClamp, v.uv, ' + i + ', 0.)').join(', ')});
    }` })
  const pipeline = device.createRenderPipeline({
    label, layout: 'auto', primitive: { topology: 'triangle-strip' },
    vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: faces.map(() => ({ format: cube.format })) },
  })
  const layout = pipeline.getBindGroupLayout(0)
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
  const passes = []
  for (let level = 1; level < cube.mipLevelCount; level++) {
    for (let first = 0; first < 6; first += count) {
      const source = cube.createView({
        dimension: '2d-array', baseMipLevel: level - 1, mipLevelCount: 1,
        baseArrayLayer: first, arrayLayerCount: count,
      })
      const group = device.createBindGroup({ layout, entries: [
        { binding: 0, resource: source }, { binding: 1, resource: sampler },
      ] })
      const colorAttachments = faces.map(i => ({
        view: cube.createView({ dimension: '2d', baseMipLevel: level, mipLevelCount: 1,
          baseArrayLayer: first + i, arrayLayerCount: 1 }),
        loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store',
      }))
      passes.push({ group, attachments: { label, colorAttachments } })
    }
  }
  let due = false
  target.onAfterRenderObservable.add(face => {
    if (face !== 5 || target.getScene()._viewHistoryIsReadOnly) return
    const texture = target.getInternalTexture()
    if (!texture.generateMipMaps) return
    texture.generateMipMaps = false
    due = true
  })
  target.onAfterUnbindObservable.add(() => {
    if (!due) return
    due = false
    target.getInternalTexture().generateMipMaps = true
    for (const { group, attachments } of passes) {
      const pass = engine._renderEncoder.beginRenderPass(attachments)
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, group)
      pass.draw(4)
      pass.end()
    }
  })
  return passes.length
}
