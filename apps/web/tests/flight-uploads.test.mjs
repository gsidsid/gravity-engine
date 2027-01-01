// node tests/flight-uploads.test.mjs --gpu
import test from 'node:test'
import assert from 'node:assert/strict'
import { installUploads } from '../scripts/flight-uploads.mjs'
import { observeCanvas } from '../scripts/renderer-webgpu.mjs'
import { withGPU } from './gpu-fixture.mjs'

for (const first of [true, false]) test('trace queue payload in either hook order without adding waits', async () => {
  const GPUBufferUsage = { MAP_WRITE: 2, UNIFORM: 64, VERTEX: 32, INDEX: 16, STORAGE: 128, INDIRECT: 256 }
  const window = {}, document = { querySelector: () => ({ dataset: { state: 'ready' } }) }
  class GPUTexture { createView() { return {} } }
  class GPUCanvasContext {
    canvas = { id: 'space' }
    getCurrentTexture() { return new GPUTexture() }
  }
  class GPUDevice {
    createBuffer(d) { return d }
    createTexture(d) { return d }
    createBindGroup() { return {} }
    createCommandEncoder() { return new GPUCommandEncoder() }
  }
  class GPUCommandEncoder {
    beginRenderPass() {}
    copyBufferToBuffer() {}
    copyBufferToTexture() {}
    copyTextureToTexture() {}
    copyTextureToBuffer() {}
    finish() { return {} }
  }
  class GPUQueue {
    waits = 0
    submit() {}
    writeBuffer() {}
    writeTexture() {}
    copyExternalImageToTexture() {}
    onSubmittedWorkDone() { this.waits++; return Promise.resolve() }
  }
  const globals = { GPUCanvasContext, GPUCommandEncoder, GPUDevice, GPUTexture, GPUQueue, GPUBufferUsage,
    window, navigator: { gpu: {} }, document }
  for (const fn of first ? [installUploads, observeCanvas] : [observeCanvas, installUploads])
    Function(...Object.keys(globals), '(' + fn + ')()')(...Object.values(globals))
  const d = new GPUDevice(), q = new GPUQueue(), canvas = new GPUCanvasContext()
  function draw() {
    const e = d.createCommandEncoder()
    const view = canvas.getCurrentTexture().createView()
    e.beginRenderPass({ colorAttachments: [{ view }] })
    q.submit([e.finish()])
  }
  const ubo = d.createBuffer({ usage: 72, size: 512, label: 'Flight draw uniforms' })
  const vbo = d.createBuffer({ usage: 168, size: 64, mappedAtCreation: true })
  const texture = d.createTexture({ width: 4, height: 2, depthOrArrayLayers: 2, sampleCount: 1,
    format: 'rgba16float', dimension: '2d', mipLevelCount: 3 })
  q.writeBuffer(ubo, 0, new Float32Array(256), 5, 8)
  q.writeBuffer(vbo, 0, new Uint16Array(6), 2)
  q.writeBuffer(vbo, 0, new ArrayBuffer(20), 4)
  q.writeTexture({ texture }, null, {}, [3, 1, 2])
  q.copyExternalImageToTexture(null, { texture }, { width: 2, height: 1 })
  const staging = d.createCommandEncoder()
  staging.copyBufferToBuffer(vbo, 16, ubo, 0, 8)
  staging.copyBufferToTexture({ buffer: { usage: 6 } }, { texture }, [4, 2])
  staging.copyTextureToTexture({ texture }, { texture }, [2, 1])
  staging.copyTextureToBuffer({ texture }, { buffer: vbo }, [1, 1])
  q.submit([staging.finish()])
  d.createBindGroup()
  draw()
  assert.equal(q.waits, 0)
  await q.onSubmittedWorkDone()
  draw()
  const [a,b] = window.__flightUploads.frames
  assert.equal(a.t, window.__canvasFrames[0].t)
  assert.equal(a.submits, 2)
  assert.equal(a.commands, 2)
  assert.equal(a.createBindGroup, 1)
  assert.equal(a.createCommandEncoder, 2)
  assert.equal(a.fences, 1)
  assert(a.callbackMs >= 0)
  assert.equal(a.mappedCapacity, 64)
  assert.equal(a.copyBytes, 8)
  assert.equal(a.staged.textureBytes, 64)
  assert.equal(a.deviceCopy.textureBytes, 16)
  assert.equal(a.toBuffer.textureBytes, 8)
  assert.equal(a.capacity.textureBytes, (8 + 2 + 1) * 2 * 8)
  assert.equal(a.capacity.pooledBytes, 512)
  assert.equal(a.capacity.vertexBytes, 64)
  assert.equal(a.upload.pooledBytes, 32)
  assert.equal(a.upload.vertexBytes, 24)
  assert.equal(a.upload.textureBytes, 48)
  assert.equal(a.external.textureBytes, 16)
  assert.equal(b.submits, 1)
  assert.equal(b.upload, undefined)
  assert.equal(q.waits, 1)

  for (let i = 0; i < 128; i++)
    d.createBuffer({ usage: 32, size: 64, label: 'Model ' + i })
  for (const name of ['tower', 'car']) {
    const mesh = d.createBuffer({ usage: 72, size: 80,
      label: 'BabylonWebGPUDevice0_DataBufferUniqueId=7-' + name + '_UniformList:world,visibility_CopyDst_Uniform_size80' })
    q.writeBuffer(mesh, 0, new Float32Array(20))
  }
  assert.equal(window.__flightUploads.owners['flight uniform world,visibility'].uploadCalls, 2)
})

if (process.argv.includes('--gpu')) test('WebGPU payload trace preserves real renderer submissions', async () => {
  const rows = await withGPU(async ({ trace, watch }) => {
    const { engine, device } = window.fixture
    engine.getRenderingCanvas().id = 'space'
    Function('(' + trace + ')()')()
    Function('(' + watch + ')()')()
    const v = device.createBuffer({ size: 64, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST })
    const data = new Float32Array(16)
    for (let i = 1; i <= 2; i++) {
      engine.beginFrame()
      device.queue.writeBuffer(v, 0, data, 0, i * 4)
      engine.clear({ r: 0, g: 0, b: 0, a: 1 }, true, true)
      engine.endFrame()
      await new Promise(resolve => requestAnimationFrame(resolve))
    }
    v.destroy()
    return window.__flightUploads.frames
  }, { trace: installUploads.toString(), watch: observeCanvas.toString() })
  assert.equal(rows.length, 2)
  assert.deepEqual(rows.map(r => r.upload.vertexBytes), [16, 32])
  assert(rows.every(r => r.submits === 1 && r.commands === 2 && r.fences))
})
