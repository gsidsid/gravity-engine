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
  return { engine, frame, mesh, identity }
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
