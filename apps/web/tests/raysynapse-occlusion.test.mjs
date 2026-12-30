import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pyramidSize } from '../src/raysynapse/occlusion.ts'
import { withGPU } from './gpu-fixture.mjs'

test('RaySynapse pyramid over a viewport covers the final scanline with no holes between levels', () => {
  for (const [w, h] of [[1, 1], [1, 13], [9, 4], [37, 19], [1280, 720], [1921, 1081], [8192, 8192]]) {
    const { block, mips, levels, texels } = pyramidSize(w, h)
    assert.equal(block.byteLength, 272)
    assert.deepEqual([...new Float32Array(block, 0, 4)], [w, h, 0, 0])
    let offset = 0
    for (let i = 0; i < levels; ++i) {
      const x = Math.ceil(w / (2 << i)), y = Math.ceil(h / (2 << i))
      assert.deepEqual([...mips.slice(i*4, i*4 + 4)], [offset, x, y, 0])
      offset += x * y
    }
    assert.equal(offset, texels)
    assert.deepEqual([...mips.slice((levels-1)*4, levels*4)], [offset-1,1,1,0])
    assert.ok(mips.slice(levels*4).every(n => n === 0))
    if (w === 1280) assert.ok(texels * 4 < 1.3e6)
  }
})

if (process.argv.includes('--gpu')) test('native depth pyramid rejects solid walls, preserves one-pixel gaps, equality and a second view in one submission', async () => {
  const result = await withGPU(async () => {
    const { createPyramid, preparePyramid } = await import('/src/raysynapse/occlusion.ts')
    const { depthTest } = await import('/src/raysynapse/occlusion.wgsl.ts')
    const { afterDraws } = await import('/src/gpu/commands.ts')
    const { engine, device } = window.fixture
    const frame = { width: 79, height: 65 }
    const target = engine.createRenderTargetTexture(frame, { generateDepthBuffer: true, generateMipMaps: false })
    const tex = target.createDepthStencilTexture(0, false, false, 1, 14)
    const image = createPyramid(engine, await preparePyramid(device), tex)
    const shader = device.createShaderModule({ code: depthTest + `
      @group(0) @binding(0) var<storage,read_write> bits: array<u32>;
      @compute @workgroup_size(1) fn test() {
        bits[0] = u32(hidden(vec2i(0),vec2i(78,64),.9));
        bits[1] = u32(hidden(vec2i(2,3),vec2i(31,32),.9));
        bits[2] = u32(hidden(vec2i(0),vec2i(31),.5));
        bits[3] = u32(hidden(vec2i(0),vec2i(31),.500001));
        bits[4] = u32(hidden(vec2i(0),vec2i(31),.2));
        bits[5] = u32(hidden(vec2i(78,64),vec2i(78,64),.9));
      }` })
    const test = await device.createComputePipelineAsync({ layout: 'auto', compute: { module: shader } })
    const wall = device.createShaderModule({ code: `
      @vertex fn vertex(@builtin(vertex_index) i:u32) -> @builtin(position) vec4f {
        return vec4f(vec2f(f32((i << 1u) & 2u),f32(i & 2u))*2.-1.,.5,1.);
      }
      @fragment fn pixel(@builtin(position) p:vec4f) -> @builtin(frag_depth) f32 {
        return select(.5,1.,all(vec2i(p.xy) == vec2i(78,64)));
      }` })
    const windowPane = await device.createRenderPipelineAsync({
      layout: 'auto', vertex: { module: wall }, fragment: { module: wall, targets: [] },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'always' },
    })
    const data = device.createBuffer({ size: 48, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
    const bits = device.createBuffer({ size: 24, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
    const bind = device.createBindGroup({ layout: test.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: bits } }, { binding: 9, resource: image.frame }, { binding: 10, resource: image.pixels },
    ] })
    engine.beginFrame()
    const commands = afterDraws(engine)
    for (const open of [true,false]) {
      const draw = commands.beginRenderPass({ colorAttachments: [], depthStencilAttachment: {
        view: tex._hardwareTexture.view, depthLoadOp:'clear', depthClearValue:.5, depthStoreOp:'store',
      } })
      if (open) {
        draw.setPipeline(windowPane)
        draw.draw(3)
      }
      draw.end()
      const pass = commands.beginComputePass()
      image.encode(pass)
      pass.setPipeline(test)
      pass.setBindGroup(0, bind)
      pass.dispatchWorkgroups(1)
      pass.end()
      commands.copyBufferToBuffer(bits, 0, data, open ? 0 : 24, 24)
    }
    engine.endFrame()
    await data.mapAsync(GPUMapMode.READ)
    const out = [...new Uint32Array(data.getMappedRange())]
    data.destroy()
    bits.destroy()
    image.dispose()
    target.dispose()
    return out
  })
  assert.deepEqual(result, [0,1,0,0,0,0, 1,1,0,0,0,1])
})
