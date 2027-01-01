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
  const matrix = { m: identity, clone: () => ({ m: identity }), multiplyToRef() {} }
  const indices = Array.from({ length: 3072 }, (_, i) => i % 3)
  class Mesh {
    geometry = { getIndexBuffer: () => index }
    visibility = 1
    isVisible = true
    isEnabled() { return true }
    getWorldMatrix() { return matrix }
    getScene() { return scene }
    getIndices() { return indices }
    getTotalIndices() { return indices.length }
    getVerticesData() { return [0, 0, .1, .01, 0, .1, 0, .01, .1] }
    getVertexBuffer(k) { if (k === 'position') return { getStrideSize: () => 3 } }
    _draw(...args) { return engine.drawElementsType(...args) }
  }
  const mesh = new Mesh()
  const scene = {
    meshes: [mesh], getActiveMeshes: () => ({ data: [mesh], length: 1 }),
    getTransformMatrix: () => matrix, getEngine: () => engine,
  }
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

test('streamed grids use their real index range and preceding camera context', () => {
  const { engine, frame, mesh } = harness()
  engine._currentEffect = {}
  engine._currentDrawContext = {}
  mesh.name = 'Ground 1:0:0'
  mesh.material = {}
  mesh._draw(0, 0, 3072)
  globalThis.__flightNativeTile(mesh, 3024, 36, {})
  engine._currentRenderTarget = {}
  globalThis.__flightNativeTile(mesh, 0, 3072, {})
  const { indexed, residency, top } = frame()
  assert.equal(indexed, 1036)
  assert.equal(top[1].start, 3024)
  assert.equal(top[1].sample, undefined)
  assert.equal(residency.Ground.indices, 2)
  assert.equal(residency.Ground.contexts, 1)
})

test('diagnostic includes small draws and separates exact pose, program, order and scene residency', () => {
  const { mesh, engine, frame, identity } = harness()
  mesh.name = 'Urban • profile 1/2'
  mesh.material = {}
  mesh.hasThinInstances = true
  engine._currentEffect = {}
  const street = new mesh.constructor(), hidden = new mesh.constructor(), off = new mesh.constructor()
  street.name = 'Urban • street wall 2/2/1'
  street.material = mesh.material
  hidden.name = off.name = mesh.name
  hidden.isVisible = false
  off.isEnabled = () => false
  mesh.getScene().meshes.push(street, hidden, off)
  engine._currentDrawContext = {}
  mesh._draw(0, 0, 3)
  mesh._draw(0, 0, 6)
  street._draw(0, 0, 9)
  mesh._draw(0, 0, 12)
  identity[12] = 1
  engine._currentDrawContext = {}
  mesh._draw(0, 0, 15)
  engine._currentEffect = {}
  mesh._draw(0, 0, 18, 2)
  const { residency } = frame()
  assert.deepEqual(residency['Urban • profile'], {
    allocated: 3, enabled: 2, hidden: 1, thin: 1, active: 1, drawn: 1,
    calls: 5, small: 5, single: 4, triangles: 24, runs: 4, states: 3, poses: 2, programs: 2, indices: 1, contexts: 2,
  })
  assert.equal(residency['Urban • street wall'].triangles, 3)
  assert.equal(residency['*'].calls, 6)
  assert.equal(residency['*'].runs, 3)
  assert.equal(residency['*'].contexts, 2)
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
  assert.equal(report.residency['Urban • distant'].triangles, 7168)
  assert.equal(released, true)
})
