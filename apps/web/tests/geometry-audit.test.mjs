import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { installGeometryAudit } from '../scripts/geometry-audit.mjs'

function harness() {
  const main = {}, index = {}
  const engine = {
    _currentIndexBuffer: index, _currentRenderTarget: main,
    calls: 0, drawElementsType() { return ++this.calls },
  }
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  const matrix = { clone: () => ({ m: identity }), multiplyToRef() {} }
  const indices = Array.from({ length: 3072 }, (_, i) => i % 3)
  class Mesh {
    geometry = { getIndexBuffer: () => index }
    getWorldMatrix() { return matrix }
    getScene() { return scene }
    getIndices() { return indices }
    getTotalIndices() { return indices.length }
    getVerticesData() { return [0, 0, .1, .01, 0, .1, 0, .01, .1] }
    getVertexBuffer(k) { if (k === 'position') return { getStrideSize: () => 3 } }
    _draw(...args) { return engine.drawElementsType(...args) }
  }
  const mesh = new Mesh()
  const scene = { meshes: [mesh], getTransformMatrix: () => matrix, getEngine: () => engine }
  const audit = installGeometryAudit()
  const frame = () => audit({ scene, lumen: { targets: { main, w: 100, h: 100 } } })
  frame()
  return { engine, frame, mesh, identity, settle: audit.settle }
}

test('geometry diagnostic follows indexed requests on the primary target and preserves other calls', () => {
  const { engine, frame, mesh } = harness()
  assert.equal(mesh._draw(0, 0, 3072), 1)
  assert.equal(mesh._draw(1, 0, 300), 2)
  engine._currentRenderTarget = {}
  assert.equal(mesh._draw(0, 0, 600), 3)
  const { indexed, top } = frame()
  assert.equal(indexed, 1024)
  assert.equal(top.length, 1)
  assert.deepEqual(top[0].sample, { n: 512, outside: 0, crossing: 0, subpixel: 512, under4: 512 })
})

test('instanced requests count the submitted prefix, including off-screen work', () => {
  const { engine, frame, mesh, identity } = harness()
  const a = [...identity, ...identity]
  a[28] = 4
  engine._currentOverrideVertexBuffers = { world0: { getData: () => a, getStrideSize: () => 16 } }
  mesh._draw(0, 0, 1536, 2)
  engine._currentOverrideVertexBuffers.world0.getData = () => null
  mesh._draw(0, 1536, 1536, 2)
  const { indexed, top } = frame()
  assert.equal(indexed, 2048)
  assert.deepEqual(top[0].sample, { n: 512, outside: 256, crossing: 0, subpixel: 256, under4: 256 })
  assert.equal(top[1].sample, undefined)
})

test('indirect geometry counts use submitted arguments after the final frame, including byte offsets', async t => {
  const { engine, frame, mesh, settle } = harness()
  for (const [key, value] of Object.entries({ GPUBufferUsage: { MAP_READ: 1, COPY_DST: 8 }, GPUMapMode: { READ: 1 } })) {
    if (key in globalThis) continue
    globalThis[key] = value
    t.after(() => { delete globalThis[key] })
  }
  let submit, released = false
  const indirect = new Uint32Array([0, 0, 3072, 7, 0, 0, 0])
  engine._currentDrawContext = {
    _externalIndirectDrawBuffer: { underlyingResource: indirect },
    _externalIndirectDrawByteOffset: 8,
  }
  engine._device = {
    createBuffer({ size }) {
      const data = new Uint8Array(size)
      return { data, mapAsync() {}, getMappedRange: () => data.buffer, destroy() { released = true } }
    },
  }
  engine._endCurrentRenderPass = () => {}
  engine._renderEncoder = {
    copyBufferToBuffer(src, offset, dst, start, length) {
      dst.data.set(new Uint8Array(src.buffer, offset, length), start)
    },
  }
  engine.onEndFrameObservable = { addOnce(callback) { submit = callback } }
  mesh.name = 'Urban • distant 66/0'
  mesh._draw(0, 0, 3072, 90)
  const report = frame()
  assert.deepEqual(report, { requested: 92160 })
  submit()
  await settle()
  assert.equal(report.indexed, 7168)
  assert.equal(report.skyline, 7168)
  assert.equal(report.indirect[0].requested, 92160)
  assert.equal(report.indirect[0].instances, 7)
  assert.equal(released, true)
})
