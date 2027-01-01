// node tests/woodland-pools.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { grid } from '../src/sandbox/land/field.ts'
import { coverExtent, scattering, shadeSide } from '../src/sandbox/land/scatter.ts'
import { finish } from '../src/sandbox/view/slices.ts'

const cell = coverExtent / shadeSide
// Retain a single reed at the sample and one bank tree five texels east.
// Crop the real chart, keeping the texture scale and registration unchanged.
function bank() {
  const axis = Float64Array.from({ length: 11 }, (_, i) => (i - 5) * 160)
  const vertices = new Float32Array(4 * axis.length ** 2)
  for (let i = 0; i < vertices.length; i += 4) vertices.set([1, .82, 0, 292], i)
  const seat = { step: 16, heights: new Float32Array(65 ** 2).fill(1), cover: new Uint8Array(65 ** 2 * 27) }
  const data = { axis, vertices, seat, sea: 12, at: [0, 0], seed: 2026, theme: 'marsh' }
  const p = cell * .5
  const trees = Float32Array.of(p, 1, p, 2, 0, 0, .5, 7, p + 5 * cell, 1, p, 20, 0, 0, .5, 0)
  const inherited = { window: { east: 0, south: 0, span: 256, x: 0, z: 0 },
    patches: [{ x: 192, z: 192, trees }] }
  const { shade, size } = finish(scattering(data, grid(data).climate, 0, 1, inherited))
  const pixels = new Uint8Array(64 * 64 * 4)
  for (let y = 0; y < 64; y++) {
    const first = 4 * ((size / 2 + y - 32) * size + size / 2 - 32)
    pixels.set(shade.subarray(first, first + 256), 256 * y)
  }
  return pixels
}

test('the reed stamp is below tree support and the bank has a trunk and crown', () => {
  const chart = bank(), reed = 4 * (32 * 64 + 32), tree = reed + 20
  assert.ok(chart[reed + 1] > 0 && chart[reed + 1] / 255 < .049)
  assert.equal(chart[reed + 3], 0)
  assert.ok(chart[tree + 1] / 255 > .27 && chart[tree + 3] / 255 > .024)
})

// Use the exact flight WGSL with the real cover chart, holding the
// procedural forest opaque. Each row is a distinct projected crown.
if (process.argv.includes('--gpu')) test('pools stay exposed through zoom until a crown reaches over the bank', async () => {
  const { withGPU } = await import('./gpu-fixture.mjs')
  const rows = [
    [0, -5, .4, .1], [0, 5, .4, .1], [5, -5, .4, .1],
    [0, -5, .4, 1.4], [0, -5, 0, .1], [0, -5, -1, .1],
    [0, -5, .4, .1], [0, -5, -.23, 4, 6500, 0], [0, -5, .4, 4, 6500, 1],
  ]
  const values = await withGPU(async ({ rows, pixels }) => {
    const { bank } = await import('/src/sandbox/land/appearance.wgsl.ts')
    const { device } = window.fixture
    const code = `
      @group(0) @binding(0) var cover: texture_2d<f32>;
      @group(0) @binding(1) var coverSampler: sampler;
      @group(0) @binding(2) var<storage, read_write> results: array<f32>;
      ${bank}
      @compute @workgroup_size(1) fn main() {
        ${rows.map(([x, reach, depth, span, range = 540, water = 1], i) =>
          `results[${i}] = bankCover(vec2f(${x + .5},.5)/64., vec2f(${reach},0.)/64.,
            ${span}, ${depth}, ${water}, ${range});`).join('\n')}
      }`
    const pipeline = await device.createComputePipelineAsync({
      layout: 'auto', compute: { module: device.createShaderModule({ code }), entryPoint: 'main' },
    })
    const cover = device.createTexture({ size: [64, 64], format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST })
    device.queue.writeTexture({ texture: cover }, Uint8Array.from(pixels), { bytesPerRow: 256 }, [64, 64])
    const size = rows.length * 4
    const buffer = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
    const read = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
    try {
      const commands = device.createCommandEncoder()
      const pass = commands.beginComputePass()
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
        { binding: 0, resource: cover.createView() }, { binding: 1, resource: device.createSampler() },
        { binding: 2, resource: { buffer } },
      ] }))
      pass.dispatchWorkgroups(1)
      pass.end()
      commands.copyBufferToBuffer(buffer, 0, read, 0, size)
      device.queue.submit([commands.finish()])
      await read.mapAsync(GPUMapMode.READ)
      return Array.from(new Float32Array(read.getMappedRange()), v => Math.round(v * 255))
    } finally {
      read.destroy()
      buffer.destroy()
      cover.destroy()
    }
  }, { rows, pixels: Array.from(bank()) })
  assert.deepEqual(values, [0, 255, 255, 0, 51, 255, 0, 255, 0])
})
