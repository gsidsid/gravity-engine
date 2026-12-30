// node tests/temporal-native.test.mjs --gpu
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { aliasSampling, spatialShader } from '../scripts/alias-sampling.mjs'
import { coverMaterial } from '../scripts/flight-cover.mjs'
import { bodyLimit } from '../src/sandbox/light/motion.ts'
import { bodyOffset, temporalBindings, temporalShader } from '../src/sandbox/light/temporal.wgsl.ts'
import { withGPU } from './gpu-fixture.mjs'

const spatial = ['linear', 'ssaa', 'fxaa']
const source = file => readFileSync(new URL('../src/sandbox/' + file, import.meta.url), 'utf8')

test('each visual fixture selects its requested WGSL kernel and retains timing on its own dispatch', () => {
  const name = 'light/temporal.wgsl.ts', original = source(name)
  assert.throws(() => aliasSampling('missing'))
  for (const method of ['temporal', ...spatial]) {
    const transform = aliasSampling(method, true)
    const shader = transform(name, original)
    if (method === 'temporal') assert.equal(shader, original)
    else {
      assert.ok(shader.includes(JSON.stringify(spatialShader(method))))
      assert.ok(!shader.includes('fn neighbourhood('))
    }
    const timed = transform('light/temporal.ts', source('light/temporal.ts'))
    assert.ok(timed.includes('__aliasTimestamp?.(engine._device,' + JSON.stringify(method)))
    const grid = transform('light/pathGrid.ts', source('light/pathGrid.ts'))
    assert.equal(grid.includes('jx: 0, jy: 0'), method !== 'temporal')
    const pipeline = transform('light/pipeline.ts', source('light/pipeline.ts'))
    assert.equal(pipeline.includes('this.budget.update(width * 2, height * 2,'), method === 'ssaa')
    assert.throws(() => transform(name, original.replace('fn temporal(', 'fn wrong(')))
    assert.throws(() => transform('light/temporal.ts', 'no temporal dispatch'))
  }
})

// Run on an odd canvas with partial workgroups. The first half contains
// one white input in each 2x2 block, the second an inclined black edge.
async function probe({ shaders, floats }) {
  const { device, read } = window.fixture
  const W = 17, H = 11, images = {}
  for (const [label, code] of Object.entries(shaders)) {
    const module = device.createShaderModule({ label, code })
    const pipeline = await device.createComputePipelineAsync({
      label, layout: 'auto', compute: { module, entryPoint: 'temporal' },
    })
    const temporal = label === 'temporal' || label === 'cover'
    const w = temporal ? W + 1 : 2 * W, h = temporal ? H + 1 : 2 * H
    const entries = [], owned = []
    const bind = (binding, resource) => entries.push({ binding, resource })
    const camera = new Float32Array(floats)
    for (const start of [0, 16, 32, 48]) camera.set([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1], start)
    camera[59] = -1
    camera.set([.7,.4,0,0], 64)
    camera.set([4,200000,w,h,W,H], 72)
    camera[85] = 1
    const buffer = device.createBuffer({ size: camera.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    device.queue.writeBuffer(buffer, 0, camera)
    bind(0, { buffer })
    if (label !== 'ssaa') bind(2, device.createSampler({ minFilter: 'linear', magFilter: 'linear' }))
    function input(binding, pixel) {
      const texture = device.createTexture({ size: [w, h], format: 'rgba8unorm',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST })
      const data = new Uint8Array(w * h * 4)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
        data.set(typeof pixel === 'function' ? pixel(x, y) : pixel, 4 * (y * w + x))
      device.queue.writeTexture({ texture }, data, { bytesPerRow: w * 4 }, [w, h])
      bind(binding, texture.createView())
      owned.push(texture)
    }
    function output(binding) {
      const texture = device.createTexture({ size: [W, H], format: 'rgba16float',
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC })
      bind(binding, texture.createView())
      owned.push(texture)
      return texture
    }
    input(3, (x, y) => {
      const v = (x < 14 ? !(x % 2 || y % 2) : x + .6 * y > 30) ? 255 : 0
      return [v,v,v,255]
    })
    if (temporal) {
      input(4, [254,0,0,255])
      input(5, [0,0,0,3])
      input(6, [0,0,0,0])
      input(7, [0,0,0,51])
      input(8, [26,0,20,0])
      input(10, [0,0,0,0])
    }
    const result = output(9), surface = label === 'cover' && output(11)
    const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries })
    const commands = device.createCommandEncoder()
    const pass = commands.beginComputePass()
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, group)
    pass.dispatchWorkgroups(Math.ceil(W / 16), Math.ceil(H / 8))
    pass.end()
    device.queue.submit([commands.finish()])
    images[label] = Array.from(await read(result))
    if (surface) images.surface = Array.from(await read(surface))
    buffer.destroy()
    for (const texture of owned) texture.destroy()
  }
  return images
}

if (process.argv.includes('--gpu')) test('the comparison kernels draw distinct pictures and the cloud audit leaves the display unchanged', async () => {
  const shaders = { temporal: temporalShader, cover: coverMaterial(temporalShader) }
  for (const method of spatial) shaders[method] = temporalBindings + spatialShader(method)
  const images = await withGPU(probe, { shaders, floats: bodyOffset + bodyLimit * 16 }, { flight: false })
  for (const image of Object.values(images)) assert.ok(image.every(Number.isFinite))
  const { linear, ssaa, fxaa, temporal, cover, surface } = images
  assert.ok(Math.abs(linear[0] - .25) < .001)
  assert.ok(Math.abs(ssaa[0] - .25 ** (1 / 2.2)) < .001)
  assert.ok(fxaa.some((v, i) => Math.abs(v - linear[i]) > .01))
  assert.deepEqual(temporal, cover)
  assert.ok(temporal.some(v => v > .5))
  for (let i = 0; i < surface.length; i += 4) {
    assert.equal(surface[i], 3)
    assert.ok(Math.abs(surface[i + 3] - 1014.84) < 1)
    assert.equal(cover[i + 3], 0)
  }
})
