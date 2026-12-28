import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { soilBytes } from '../simulation/survey.ts'
import { gridTile, quads } from './tile.ts'
import { nearby } from './nearby.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createTiles } = await import('./tiles.ts')
hooks.deregister()

// A ridge 60 cm above the parent on alternate 2 m knots. Shared vertices
// are identical, so the actual mesh folds onto a flat 4 m parent.
function ridge(key) {
  const side = quads + 1, count = side * side
  const bytes = new Uint8Array(12 + (24 + soilBytes) * count)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, count, true)
  view.setFloat32(4, 200, true)
  view.setFloat32(8, 200.6, true)
  for (let k = 0; k < count; k++)
    view.setFloat32(12 + 4 * k, key.level === -2 && (k & 1) ? 200.6 : 200, true)
  return gridTile(bytes, key, () => 0)
}

test('zoom, interrupted retreat and a climb fade the visible family before its triangles retire', (t) => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('ground', scene)
  const material = new StandardMaterial('stone', scene)
  const pending = [], camera = new Vector3(128, 425, 128), gaze = new Vector3(0, -1, 0)
  const canvas = { dataset: { launch: 'preparing' } }
  engine.getRenderingCanvas = () => canvas
  let pixel = 0.001, clock = 1000, bound
  t.mock.method(performance, 'now', () => clock)
  const effect = {
    setFloat2() {},
    setFloat3() {},
    setFloat4(name, ...values) {
      assert.equal(name, 'eased')
      bound = values
    },
  }
  t.mock.method(material, 'getEffect', () => effect)
  const tiles = createTiles(
    scene, root, material, (p) => new Float32Array(p.length * 2 / 3),
    (key) => pending.push(key), [], undefined, undefined, undefined, () => pixel,
  )
  t.after(() => {
    tiles.dispose()
    scene.dispose()
    engine.dispose()
  })
  const tick = () => {
    clock += 1000 / 30
    tiles.update(camera, Vector3.Zero(), gaze)
  }
  const group = [0, 1, 2, 3].map((i) => 'Ground -2:' + (i & 1) + ':' + (i >> 1))
  const family = () => group.map((name) => scene.getMeshByName(name))
  const shared = () => {
    const weights = family().map((mesh, i) => {
      assert.ok(mesh?.isEnabled())
      bound = undefined
      material.onBindObservable.notifyObservers(mesh)
      return bound[3 - i]
    })
    assert.ok(weights.every((w) => w === weights[0]), 'a shared knot cannot change halfway across a ridge')
    return weights[0]
  }
  for (let i = 0; i < 90; i++) {
    tick()
    if (family().every((m) => m?.isEnabled())) break
    for (const key of pending.splice(0)) tiles.receive(key, ridge(key))
  }
  assert.equal(shared(), 0)
  canvas.dataset.launch = 'ready'
  const near = pixel
  pixel = 0.004
  assert.ok(nearby(pixel).two < camera.y - 201 && nearby(pixel).four > camera.y - 200)
  // No camera or worker change is needed to begin a retreat.
  tick()
  assert.equal(shared(), 0)
  for (let i = 0; i < 7; i++) tick()
  const turning = shared()
  assert.ok(turning > 0 && turning < 1)
  pixel = near
  tick()
  const reversed = shared()
  assert.ok(reversed >= turning && reversed - turning < 0.08)
  for (let i = 0; i < 35; i++) tick()
  assert.equal(shared(), 0)
  camera.y = 525
  tick()
  let last = 0
  for (let i = 0; i < 40; i++) {
    tick()
    if (!family()[0]?.isEnabled()) break
    const weight = shared()
    assert.ok(weight >= last && weight - last < 0.08)
    last = weight
  }
  assert.equal(last, 1, 'the last child knot must already show its parent')
  assert.ok(family().every((m) => !m?.isEnabled()))
  const parent = scene.getMeshByName('Ground -1:0:0')
  assert.ok(parent?.isEnabled())
  gaze.set(0, 0, -1)
  for (let i = 0; i < 35; i++) tick()
  assert.ok(parent.isEnabled())
  material.onBindObservable.notifyObservers(parent)
  assert.deepEqual(bound, [0, 0, 0, 0], 'stopped and looking away must retain the parent’s own detail')
})
