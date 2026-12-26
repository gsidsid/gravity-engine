import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { corners, top } from './tile.ts'
import { row, side, stride } from './rubble.ts'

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
const { createBoulders } = await import('./boulders.ts')
hooks.deregister()

test('stones refill between frames and a high pan preserves the previous close meshes', (t) => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('Ground', scene)
  const pending = []
  let fine = false
  const rocks = createBoulders(
    root,
    { defines: [], uniforms: [], samplers: [] },
    new Vector4(),
    [() => 0, () => 0],
    () => fine,
    (key) => {
      const size = side * 2 ** key.level
      for (const i of [key.x, key.z]) assert.ok(i * size >= -20_000 && i * size < 19_900)
      assert.ok(pending.length < 3)
      pending.push(key)
    },
  )
  t.after(() => {
    rocks.dispose()
    scene.dispose()
    engine.dispose()
  })
  const receive = (key) =>
    rocks.receive(key, {
      low: 120,
      high: 121,
      origin: [0, 120, 0],
      stones: new Float32Array(row),
      vertices: new Uint8Array(3 * stride),
      indices: Uint32Array.of(0, 1, 2),
      ranges: Uint32Array.of(0, 3),
      casting: 3,
    })
  const eye = new Vector3(4, 123, -4)
  const update = () => rocks.update(eye, 0.001)
  const fill = () => {
    update()
    for (let i = 0; !rocks.complete && i < 120; i++) {
      for (const key of pending.splice(0).reverse()) receive(key)
      update()
    }
    assert.ok(rocks.complete)
  }
  const active = () => scene.meshes.filter((m) => m.isEnabled())
  update()
  const first = pending.shift()
  receive(first)
  receive(first)
  assert.equal(pending.length, 3)
  assert.equal(rocks.stats.waiting, 3)
  fill()
  assert.equal(active().length, 0)
  fine = true
  update()
  const close = active()
  assert.ok(close.length > 0)
  eye.set(8004, 1512, -7804)
  fill()
  eye.set(4, 123, -4)
  update()
  assert.equal(pending.length, 0)
  assert.deepEqual(active(), close)

  // The westernmost 8 m cell has an unsupported parent. Keep its valid stones.
  eye.set(-19996, 123, 19896)
  fill()
  assert.ok(active().some((m) => m.metadata.node.level === 0 && m.metadata.node.x * side === -20_000))
})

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
