import assert from 'node:assert/strict'
import test from 'node:test'
import { observeLaunch } from '../scripts/renderer-launch.mjs'

test('launch measurement separates capacity, initial transfer, later edits and unrelated maps', () => {
  const window = {}
  class GPUDevice { createBuffer(info) { return info } }
  class GPUQueue { writeBuffer() {} }
  Function('window', 'navigator', 'GPUDevice', 'GPUQueue', '(' + observeLaunch.toString() + ')(true)')(
    window, { gpu: {} }, GPUDevice, GPUQueue,
  )
  const engine = {
    _drawCalls: { current: 0 },
    createRawTexture() { return {} },
    updateTextureData() {},
  }
  const web = {
    data: new Float32Array(4096), triangles: 0,
    pack(partial) {
      const internal = engine.createRawTexture(partial ? null : this.data)
      this.texture = { getInternalTexture: () => internal }
      if (partial) engine.updateTextureData(internal, this.data.subarray(0, 1024))
    },
  }
  const frame = state => {
    window.__beforeFlightFrame()
    window.__afterFlightFrame({ canvas: { dataset: { state } }, lumen: { web },
      scene: { getEngine: () => engine, meshes: [], getActiveMeshes: () => [] },
      describe: () => ({ backend: 'webgpu' }) })
  }
  const buffer = new GPUDevice().createBuffer({ size: 16384, usage: 40, label: 'test' })
  const queue = new GPUQueue()
  queue.writeBuffer(buffer, 0, web.data, 2, 16)
  queue.writeBuffer(buffer, 64, web.data.buffer, 16, 64)
  frame('loading')
  web.pack(false)
  web.pack(true)
  engine.updateTextureData(web.texture.getInternalTexture(), web.data.subarray(4, 16))
  engine.updateTextureData({}, web.data)
  frame('ready')
  web.pack(true)
  queue.writeBuffer(buffer, 0, web.data)
  const { geometry, gpuCalls } = window.times
  assert.deepEqual(geometry, { allocations: 2, capacityBytes: 32768, wholeBytes: 20480, patches: 1, patchBytes: 48 })
  assert.equal(gpuCalls.createBuffer.byUsage[40].bytes, 16384)
  assert.equal(gpuCalls.writeBuffer.byUsage[40].count, 2)
  assert.equal(gpuCalls.writeBuffer.bytes, 128)
  assert.equal(gpuCalls.writeBuffer.byUsage[40].bytes, 128)
})
