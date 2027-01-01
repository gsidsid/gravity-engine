import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.endsWith('/ocean/bathymetry.ts')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('/relief')) name += '.ts'
    }
    return next(name, context)
  },
})
const { bathymetry } = await import('../src/sandbox/ocean/bathymetry.ts').finally(() => hooks.deregister())

function sample(east, south, offset = 0) {
  const axis = x => Float64Array.from([-12, -1, 0, 1, 12], v => v + x)
  const vertices = new Float32Array(4 * 25)
  for (let i = 0; i < 25; i++) vertices[4 * i] = offset + i
  return { east: axis(east), south: axis(south), vertices }
}

function setup(t) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('Sea level', scene)
  const water = new ShaderMaterial('Water', scene, {})
  const maps = bathymetry(scene, water, root)
  t.after(() => { scene.dispose(); engine.dispose() })
  const empty = water._textures.shallows
  const creates = t.mock.method(engine, 'createRawTexture')
  const updates = t.mock.method(engine, 'updateRawTexture')
  const uploads = () => creates.mock.callCount() + updates.mock.callCount()
  return { root, maps, water, empty, uploads }
}

test('an inactive sea receives the latest contact survey before the first camera on enable', t => {
  const { maps, root, water, uploads } = setup(t)
  maps.set(sample(0, 0), 20)
  maps.set(sample(4, 4), 10, true)
  const n = uploads()
  root.setEnabled(false)
  for (let i = 1; i <= 30; i++) maps.set(sample(4 * i, -4 * i, i), i * 2, true)
  assert.equal(uploads(), n)
  // A chart change still publishes its coarse shelf, including while disabled.
  maps.set(sample(-12, -12), 60)
  assert.equal(uploads(), n + 1)
  assert.deepEqual(water._vectors4.shelfBox.asArray(), [-24, -24, 1 / 24, 5])
  let published = false
  root.onEnabledStateChangedObservable.addOnce(enabled => {
    assert.ok(enabled)
    assert.deepEqual(water._vectors4.shallowsBox.asArray(), [108, -132, 1 / 24, 5])
    const pixels = water._textures.shallows.getInternalTexture()._bufferView
    assert.deepEqual([...pixels.slice(0, 4)], [30, 29, 25, 24])
    published = true
  })
  root.setEnabled(true)
  assert.ok(published)
  assert.equal(uploads(), n + 2)
  maps.set(sample(128, -128, 33), 63, true)
  assert.equal(uploads(), n + 3)
  assert.deepEqual(water._vectors4.shallowsBox.asArray(), [116, -140, 1 / 24, 5])
  maps.dispose()
})

test('release and disposal cancel unpublished contact surveys', t => {
  const { maps, root, water, empty, uploads } = setup(t)
  maps.set(sample(4, 0), 12, true)
  root.setEnabled(false)
  maps.set(sample(16, 4), 12, true)
  maps.set(undefined, 12, true)
  root.setEnabled(true)
  assert.equal(water._textures.shallows, empty)
  assert.equal(water._vectors4.shallowsBox.w, 0)
  root.setEnabled(false)
  maps.set(sample(24, 8), 14, true)
  maps.dispose()
  root.setEnabled(true)
  assert.equal(uploads(), 1)
})

test('only a fully bounded coarse chart can defer the depth survey', t => {
  const { maps, water } = setup(t)
  const shallow = () => water._floats.shallowShelf
  assert.equal(shallow(), 0)
  const land = sample(0, 0)
  maps.set(land, 29.75)
  assert.equal(shallow(), 1)
  // A moving contact grid never changes the coarse chart's proof.
  maps.set(sample(12, 8, -200), 29.75, true)
  assert.equal(shallow(), 1)
  for (const [slot, value] of [[0, -1], [12, -3], [24, -100], [4, 40000], [8, NaN]]) {
    const deep = sample(0, 0)
    deep.vertices[slot * 4] = value
    maps.set(deep, 29.75)
    assert.equal(shallow(), 0)
    maps.set(land, 12)
    assert.equal(shallow(), 1)
  }
  maps.set(undefined, 12)
  assert.equal(shallow(), 0)
  maps.dispose()
})

test('a moving sea reuses storage with fresh axes, depth and context restoration data', t => {
  const { maps, water } = setup(t)
  maps.set(sample(-40, 12), 30, true)
  const old = water._textures.shallows
  const bytes = old.getInternalTexture()._bufferView
  const next = sample(60, 88, 5)
  next.east[3] = 67
  next.south[1] = 84
  maps.set(next, 8, true)
  const current = water._textures.shallows
  assert.equal(current, old)
  assert.equal(current.getInternalTexture()._bufferView, bytes)
  const reference = setup(t)
  reference.maps.set(next, 8, true)
  assert.deepEqual(bytes, reference.water._textures.shallows.getInternalTexture()._bufferView)
  assert.deepEqual(water._vectors4.shallowsBox.asArray(), [48, 76, 1 / 24, 5])
  maps.set({ east: next.east.slice(1), south: next.south.slice(1), vertices: next.vertices.slice(0, 64) }, 0, true)
  assert.notEqual(water._textures.shallows, old)
  assert.equal(water._textures.shallows.getInternalTexture().width, 4)
  assert.equal(old.getInternalTexture(), null)
  reference.maps.dispose()
  maps.dispose()
})
