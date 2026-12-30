// depth32float cannot be an ordinary upload destination. Render the same
// R32F values into a real depth attachment for the native pass.
export async function drawDepth(device, source, target) {
  const module = device.createShaderModule({
    code: `
    @group(0) @binding(0) var values: texture_2d<f32>;
    @vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
      return vec4f(f32(i & 1u) * 4. - 1., f32(i & 2u) * 2. - 1., 0., 1.);
    }
    @fragment fn depth(@builtin(position) p: vec4f) -> @builtin(frag_depth) f32 {
      return textureLoad(values, vec2i(p.xy), 0).r;
    }`,
  })
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module, entryPoint: 'vertex' },
    fragment: { module, entryPoint: 'depth', targets: [] },
    depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'always' },
  })
  const commands = device.createCommandEncoder()
  const pass = commands.beginRenderPass({
    colorAttachments: [],
    depthStencilAttachment: {
      view: target.createView(),
      depthLoadOp: 'clear',
      depthClearValue: 1,
      depthStoreOp: 'store',
    },
  })
  pass.setPipeline(pipeline)
  pass.setBindGroup(
    0,
    device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: source }],
    }),
  )
  pass.draw(3)
  pass.end()
  device.queue.submit([commands.finish()])
}

/** A constant depth32float receiver for full-screen and instanced draws. */
export function flatDepth({ engine, device, Constants }, width, height, value) {
  const target = engine.createMultipleRenderTarget(
    { width, height },
    {
      textureCount: 1,
      generateMipMaps: false,
      generateDepthBuffer: true,
      generateDepthTexture: true,
      depthTextureFormat: Constants.TEXTUREFORMAT_DEPTH32_FLOAT,
    },
    true,
  )
  engine.flushFramebuffer()
  const commands = device.createCommandEncoder()
  commands
    .beginRenderPass({
      colorAttachments: [],
      depthStencilAttachment: {
        view: target.depthStencilTexture._hardwareTexture.underlyingResource.createView(),
        depthLoadOp: 'clear',
        depthClearValue: value,
        depthStoreOp: 'store',
      },
    })
    .end()
  device.queue.submit([commands.finish()])
  return target
}
