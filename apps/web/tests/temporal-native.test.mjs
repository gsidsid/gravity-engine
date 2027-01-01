// node tests/temporal-native.test.mjs --gpu
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { watchResolve } from '../scripts/alias-cost.mjs'
import { aliasSampling, spatialShader } from '../scripts/alias-sampling.mjs'
import { coverMaterial } from '../scripts/flight-cover.mjs'
import { flightSource } from '../scripts/raysynapse.ts'
import { bodyStart, flightSurface } from '../src/raysynapse/surface.wgsl.ts'
import { bodyLimit } from '../src/sandbox/light/motion.ts'
import { bodyOffset, temporalBindings, temporalShader } from '../src/sandbox/light/temporal.wgsl.ts'
import { withGPU } from './gpu-fixture.mjs'

const spatial = ['linear', 'ssaa', 'fxaa']
const source = file => readFileSync(new URL('../src/sandbox/' + file, import.meta.url), 'utf8')

test('earlier checkouts still select the requested WGSL kernel and time its own dispatch', () => {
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
    const pipeline = transform('light/pipeline.ts', 'this.budget.update(width, height, engine.getDeltaTime(), true, stable)')
    assert.equal(pipeline.includes('this.budget.update(width * 2, height * 2,'), method === 'ssaa')
    assert.throws(() => transform(name, original.replace('fn temporal(', 'fn wrong(')))
    assert.throws(() => transform('light/temporal.ts', 'no temporal dispatch'))
  }
})

test('the RaySynapse fixture controls actual camera sampling and doubles only the SSAA material grid', () => {
  const sdk = createRequire(import.meta.url).resolve('raysynapse/dist/raysynapse.js')
  const bridge = flightSource('raysynapse.js', readFileSync(sdk, 'utf8'))
  for (const method of ['temporal', ...spatial]) {
    const transform = aliasSampling(method)
    const camera = transform('raysynapse/index.ts', source('../raysynapse/index.ts'))
    const shader = transform('raysynapse/surface.wgsl.ts', flightSurface)
    const pipeline = transform('light/pipeline.ts', source('light/pipeline.ts'))
    assert.ok(
      camera.includes(`renderer.view.sampling = '${method === 'temporal' ? 'temporal' : 'single'}'`),
    )
    assert.ok(camera.includes('renderer.view.jitter = ' + (method === 'temporal')))
    assert.ok(
      pipeline.includes('this.budget.update(width, height, engine.getDeltaTime(), false, false)'),
    )
    assert.equal(pipeline.includes('width: 2 * width, height: 2 * height'), method === 'ssaa')
    assert.ok(
      transform('raysynapse.js', bridge).includes(
        '__aliasNativePass?.(Module.gravity,b,"' + method + '")',
      ),
    )
    if (method === 'temporal') assert.equal(shader, flightSurface)
    else assert.ok(shader.includes('let sample = spatial_' + method + '('))
    assert.throws(() => transform('raysynapse/surface.wgsl.ts', 'no active flight camera'))
    assert.throws(() => transform('raysynapse.js', 'no native pass'))
  }
})

test('native camera timing spans two passes and rejects missing or repeated boundaries', () => {
  const window = { __flightPhase: 57 }
  runInNewContext('(' + watchResolve + ')()', { window })
  const device = {
    features: new Set(['timestamp-query']),
    lost: new Promise(() => {}),
    createQuerySet: ({ count }) => ({ count }),
  }
  const camera = { device, lens: { width: 17, height: 11 } }
  const pass = (label) => {
    const desc = { label }
    window.__aliasNativePass(camera, desc, 'fxaa')
    return desc.timestampWrites
  }
  assert.throws(() => pass('Temporal resolve'), /Unpaired/)
  const start = pass('Opaque')
  assert.equal(start.beginningOfPassWriteIndex, 0)
  assert.equal(start.endOfPassWriteIndex, undefined)
  assert.equal(pass('Bloom pyramid'), undefined)
  assert.throws(() => pass('Opaque'), /Missing native resolve/)
  const end = pass('Temporal resolve')
  assert.equal(end.querySet, start.querySet)
  assert.equal(end.querySet.count, 208)
  assert.equal(end.endOfPassWriteIndex, 1)
  assert.equal(end.beginningOfPassWriteIndex, undefined)
  assert.throws(() => pass('Temporal resolve'), /Unpaired/)
  assert.throws(() => pass('Opaque'), /Missing or repeated resolve/)
  window.__flightPhase++
  assert.equal(pass('Opaque and transparent').beginningOfPassWriteIndex, 2)
  assert.equal(pass('Temporal resolve').endOfPassWriteIndex, 3)
  assert.equal(window.aaCost.scope, 'camera through resolve')
})
// Draw the actual material fragment into the native HDR and motion slots.
// A dark strip on row zero detects the lower-left texture convention.
async function nativeProbe({ shaders, floats }) {
  const { device, read } = window.fixture
  const width = 17,
    height = 11,
    images = {}
  for (const [label, code] of Object.entries(shaders)) {
    const module = device.createShaderModule({ label, code })
    const pipeline = await device.createRenderPipelineAsync({
      label,
      layout: 'auto',
      vertex: { module, entryPoint: 'vertex' },
      fragment: {
        module,
        entryPoint: 'surface',
        targets: [{ format: 'rgba16float' }, { format: 'rgba16float' }],
      },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'always' },
    })
    const owned = []
    const scale = label === 'ssaa' ? 2 : 1,
      w = width * scale,
      h = height * scale
    const camera = new Float32Array(floats)
    for (const k of [0, 5, 10, 15, 64, 65, 81, 87, 88]) camera[k] = 1
    camera.set([0.1, 52000, w, h, width, height], 72)
    const uniform = device.createBuffer({
      size: camera.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    })
    device.queue.writeBuffer(uniform, 0, camera)
    owned.push(uniform)
    function texture(format, size, usage) {
      const t = device.createTexture({ format, size, usage })
      owned.push(t)
      return t
    }
    const input = () =>
      texture('rgba8unorm', [w, h], GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST)
    const lit = input(),
      dark = input()
    const pixels = new Uint8Array(w * h * 4)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const on =
          x < 5 * scale ? y > 0 && (scale === 1 || !(x % 2 || y % 2)) : x + 0.6 * y > 15 * scale
        pixels.set([on ? 255 : 0, 0, 0, 255], 4 * (y * w + x))
      }
    device.queue.writeTexture({ texture: lit }, pixels, { bytesPerRow: w * 4 }, [w, h])
    const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
    const empty = device.createBuffer({ size: 4, usage: GPUBufferUsage.STORAGE })
    owned.push(empty)
    const inputs = [{ buffer: uniform }, sampler, lit.createView(), ...Array(5).fill(dark.createView()), { buffer: empty }]
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: inputs.map((resource, binding) => ({ binding, resource })),
    })
    const target = (format = 'rgba16float') =>
      texture(format, [width, height], GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC)
    const hdr = target(),
      commands = device.createCommandEncoder()
    const pass = commands.beginRenderPass({
      colorAttachments: [hdr, target()].map((t) => ({
        view: t.createView(),
        loadOp: 'clear',
        storeOp: 'store',
      })),
      depthStencilAttachment: {
        view: target('depth32float').createView(),
        depthClearValue: 1,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, group)
    pass.draw(3)
    pass.end()
    device.queue.submit([commands.finish()])
    images[label] = [...(await read(hdr))]
    for (const t of owned) t.destroy()
  }
  return images
}

if (process.argv.includes('--gpu'))
  test('the native camera preserves orientation, averages SSAA in linear light and filters FXAA edges', async () => {
    const shaders = Object.fromEntries(
      ['temporal', ...spatial].map((method) => [
        method,
        aliasSampling(method)('raysynapse/surface.wgsl.ts', flightSurface),
      ]),
    )
    const { temporal, linear, ssaa, fxaa } = await withGPU(
      nativeProbe,
      { shaders, floats: bodyStart + bodyLimit * 16 },
      { flight: false },
    )
    for (const image of [temporal, linear, ssaa, fxaa]) assert(image.every(Number.isFinite))
    assert.equal(linear[0], 1)
    assert.equal(linear[4 * 17 * 10], 0)
    assert(temporal.every((v, i) => Math.abs(v - linear[i]) < 0.001))
    assert(Math.abs(ssaa[0] - 0.25) < 0.001)
    assert.equal(ssaa[4 * 17 * 10], 0)
    assert(fxaa.some((v, i) => i % 4 === 0 && Math.abs(v - linear[i]) > 0.01))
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
