import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
    }
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/light/pipeline.ts'))
      return { format: 'module', shortCircuit: true, source: 'export const pipelineOf = () => undefined' }
    return next(url, context)
  },
})
const { deckWash } = await import('../src/sandbox/undercarriage/wash.ts')
const { createBoulders } = await import('../src/sandbox/land/boulders.ts')
const { row, stride } = await import('../src/sandbox/land/rubble.ts')
const { seedHeadTriangle } = await import('../src/sandbox/genesis/stock.ts')
hooks.deregister()

function setup(t, launching = true) {
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('active', Vector3.Zero(), scene)
  engine.currentRenderPassId = scene.activeCamera.renderPassId
  const root = new TransformNode('Kestrel', scene)
  const flags = launching ? { launch: 'preparing' } : {}
  t.mock.method(engine, 'getRenderingCanvas', () => ({ dataset: flags }))
  const wash = deckWash(scene, root)
  const deck = scene.getMeshByName('Kestrel • apron wash')
  t.after(() => { wash.dispose(); scene.dispose(); engine.dispose() })
  return { scene, flags, deck, wash }
}

test('hidden wash requests only the flight shader once and remains hidden until the approach', t => {
  const { scene, flags, deck, wash } = setup(t)
  const ready = t.mock.method(deck, 'isReady')
  wash.update(0, false, 0, 58)
  assert.equal(ready.mock.callCount(), 0)
  scene.fogMode = Scene.FOGMODE_EXP2
  wash.update(0, false, 0, Infinity)
  assert.equal(ready.mock.callCount(), 0)
  wash.update(0, false, 0, 58)
  wash.update(0, false, 0, 58)
  assert.equal(ready.mock.callCount(), 1)
  assert.equal(deck.isEnabled(), false)
  const linked = deck.subMeshes[0].effect
  assert.ok(linked.defines.includes('#define FOG'))
  delete flags.launch
  wash.update(0, true, 0, 58)
  assert.equal(deck.isEnabled(), false)
  wash.update(0, true, 0, 57)
  assert.equal(deck.isEnabled(), true)
  deck.isReady(true)
  assert.equal(deck.subMeshes[0].effect, linked)
  wash.update(0, false, 0, 57)
  assert.equal(deck.isEnabled(), false)
})

test('seed heads use the large interleaved stream path without increasing the draw', t => {
  const { scene } = setup(t)
  const mesh = new Mesh('trial', scene)
  seedHeadTriangle(mesh)
  const buffer = mesh.getVertexBuffer('origin').getBuffer()
  assert.equal(mesh.getVertexBuffer('origin').getData().byteLength, 9216)
  for (const name of ['plot', 'detail']) assert.equal(mesh.getVertexBuffer(name).getBuffer(), buffer)
  assert.equal(mesh.forcedInstanceCount, 1)
  assert.deepEqual(mesh.getIndices(), new Uint16Array(3))
  mesh.dispose()
})

test('flight, high and cancelled starts never prelink', t => {
  for (const mode of ['high', 'cancel', 'flight']) {
    const { scene, flags, deck, wash } = setup(t, mode !== 'flight')
    const ready = t.mock.method(deck, 'isReady')
    scene.fogMode = Scene.FOGMODE_EXP2
    if (mode === 'cancel') delete flags.launch
    wash.update(0, false, 0, mode === 'high' ? 1100 : 58)
    wash.update(0, false, 0, 58)
    assert.equal(ready.mock.callCount(), 0)
    assert.equal(deck.isEnabled(), false)
  }
})

test('the first hidden coastal rubble packet asks for shade without adding a shadow or drawing another tile', t => {
  for (const coastal of [false, true]) {
    const { scene, flags } = setup(t)
    scene.fogMode = Scene.FOGMODE_EXP2
    const root = new TransformNode('Basin', scene)
    const queue = []
    const vertices = new Float32Array(36)
    vertices[0] = coastal ? 20 : 0
    const data = { globe: true, sea: 12, vertices, axis: Float64Array.of(-32, 0, 32) }
    const field = createBoulders(root,
      { defines: [], uniforms: [], samplers: [] }, new Vector4(),
      [() => 0, () => 0], () => false, key => queue.push(key), undefined, data)
    const check = t.mock.method(field.materials[1], 'isReady')
    field.update(new Vector3(4, 123, -4), .001)
    const receive = () => field.receive(queue.shift(), {
      low: 120, high: 121, origin: [0, 120, 0],
      stones: new Float32Array(row), vertices: new Uint8Array(3 * stride),
      indices: Uint32Array.of(0, 1, 2), ranges: Uint32Array.of(0, 3), casting: 0,
    })
    assert.ok(queue.length > 1)
    receive()
    delete flags.launch
    receive()
    assert.equal(check.mock.callCount(), coastal ? 1 : 0)
    const shades = scene.meshes.filter(m => m.material === field.materials[1])
    assert.equal(shades.length, 2)
    for (const mesh of shades) assert.equal(mesh.subMeshes.length, 0)
    field.dispose()
  }
})
