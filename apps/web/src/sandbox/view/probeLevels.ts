/** Reflection targets already permit render attachments.
 * Read each face as a separate array layer to preserve Babylon's clamp at
 * the seams. Write back to the next mip of the same cube, so the next
 * pass filters exactly the rounded RGBA8 values the pilot would sample. */
export async function faceFilter(device: GPUDevice, count: 3 | 6) {
  const faces = Array.from({ length: count }, (_, i) => i)
  const label = 'Observation levels'
  const module = device.createShaderModule({ label, code: /* wgsl */ `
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
  const pipeline = await device.createRenderPipelineAsync({
    label, layout: 'auto', primitive: { topology: 'triangle-strip' },
    vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: faces.map((): GPUColorTargetState => ({ format: 'rgba8unorm' })) },
  })
  const layout = pipeline.getBindGroupLayout(0)
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
  type Level = { group: GPUBindGroup, attachments: GPURenderPassDescriptor }
  const cubes = new WeakMap<GPUTexture, Level[]>()
  function bind(cube: GPUTexture) {
    const passes: Level[] = []
    for (let level = 1; level < cube.mipLevelCount; level++) {
      for (let first = 0; first < 6; first += count) {
        const source = cube.createView({
          dimension: '2d-array', baseMipLevel: level - 1, mipLevelCount: 1,
          baseArrayLayer: first, arrayLayerCount: count,
        })
        const group = device.createBindGroup({ layout, entries: [
          { binding: 0, resource: source }, { binding: 1, resource: sampler },
        ] })
        const colorAttachments = faces.map((i): GPURenderPassColorAttachment => ({
          view: cube.createView({ dimension: '2d', baseMipLevel: level, mipLevelCount: 1,
            baseArrayLayer: first + i, arrayLayerCount: 1 }),
          loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store',
        }))
        passes.push({ group, attachments: { label, colorAttachments } })
      }
    }
    cubes.set(cube, passes)
    return passes
  }
  return (cube: GPUTexture, encoder: GPUCommandEncoder) => {
    const passes = cubes.get(cube) ?? bind(cube)
    for (const { group, attachments } of passes) {
      const pass = encoder.beginRenderPass(attachments)
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, group)
      pass.draw(4)
      pass.end()
    }
    return passes.length
  }
}

const filters = new WeakMap<GPUDevice, ReturnType<typeof faceFilter>>()

/** WebGPU charges eight bytes per RGBA8 color attachment. Baseline
 * adapters allow 32 bytes per sample and therefore use two groups. */
export function probeFilter(device: GPUDevice) {
  let filter = filters.get(device)
  if (!filter) {
    const { maxColorAttachments, maxColorAttachmentBytesPerSample } = device.limits
    filter = faceFilter(device, maxColorAttachments >= 6 && maxColorAttachmentBytesPerSample >= 48 ? 6 : 3)
    filters.set(device, filter)
  }
  return filter
}
