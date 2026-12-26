import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { corners, top } from './tile.ts'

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

test('ground refills between frames, keeps siblings together and follows a turn and a jump', (t) => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const root = new TransformNode('Ground', scene)
  const camera = new FreeCamera('Eye', Vector3.Zero(), scene)
  const eye = new Vector3(0, 10, 0)
  camera.setTarget(new Vector3(1, 0, 1))
  const pending = []
  const tiles = createTiles(scene, root, null, () => new Float32Array(corners * 2), (key) => {
    assert.ok(pending.length < 4)
    pending.push(key)
  })
  t.after(() => {
    tiles.dispose()
    scene.dispose()
    engine.dispose()
  })
  const flat = {
    low: 0,
    high: 0,
    position: new Float32Array(corners * 3),
    normal: new Int8Array(corners * 4),
    climate: new Uint8Array(corners * 4),
    arid: new Uint8Array(corners * 4),
    pasture: new Uint8Array(corners * 4),
  }
  tiles.update(eye)
  assert.equal(pending.length, 4)
  for (const key of pending.splice(0).reverse()) {
    assert.equal(key.level, top)
    tiles.receive(key, flat)
  }
  // No intervening frame. All four requests now cover the ship's quadrant.
  assert.equal(pending.length, 4)
  assert.ok(pending.every((k) => k.level === top - 1 && k.x >= 0 && k.z >= 0))
  const group = pending.splice(0).reverse()
  for (const [i, key] of group.entries()) {
    tiles.receive(key, flat)
    tiles.update(eye)
    assert.equal(tiles.stats.shown, i === 3 ? 7 : 4)
  }
  camera.setTarget(new Vector3(-1, 0, -1))
  tiles.update(eye)
  for (const key of pending.splice(0)) tiles.receive(key, flat)
  assert.equal(pending.length, 4)
  assert.ok(pending.every((k) => k.x < 0 && k.z < 0))

  // Old in-flight work may finish, but its unsent neighbours must not follow.
  eye.set(-22000, 10, 21000)
  root.position.copyFrom(eye).negateInPlace()
  tiles.update(eye)
  for (const key of pending.splice(0).reverse()) tiles.receive(key, flat)
  assert.equal(pending.length, 4)
  assert.ok(pending.every((k) => k.x < 0 && k.z >= 0))
  for (let i = 0; pending.length && i < 200; i++) {
    for (const key of pending.splice(0).reverse()) tiles.receive(key, flat)
    tiles.update(eye)
  }
  assert.ok(tiles.complete)
  assert.ok(tiles.stats.kept <= 420)
  assert.ok(tiles.fine(eye.x - 800, eye.z - 800))
  assert.ok(tiles.fine(eye.x + 800, eye.z + 800))
})
