import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { look } from '../view/detail.ts'
import { least, row, side, stride } from './rubble.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createBoulders } = await import('./boulders.ts')
hooks.deregister()

const address = ({ level, x, z }) => [level, x, z].join('/')
function packet({ level, x, z }, kind) {
  const size = side * 2 ** level
  const solid = kind === 'solid'
  const stones = new Float32Array(kind ? row : 0)
  if (stones.length) stones[11] = least * 2 ** level
  return {
    origin: [x * size, 0, z * size], low: -1, high: 1, stones,
    vertices: new Uint8Array(solid ? 3 * stride : 0),
    indices: solid ? Uint32Array.of(0, 1, 2) : new Uint32Array(),
    ranges: kind ? Uint32Array.of(0, solid ? 3 : 0) : new Uint32Array(),
    casting: solid ? 3 : 0,
  }
}

function flight(t, contents = () => undefined, sampled = true) {
  const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1080 })
  const scene = new Scene(engine)
  const eye = new Vector3(4, 3, -4)
  const lens = scene.activeCamera = new FreeCamera('Cockpit', eye, scene)
  lens.fov = 1.08
  lens.setTarget(eye.add(new Vector3(1, -0.4, 0)))
  look(lens.fov, 1080)
  const pending = [], sent = []
  const rocks = createBoulders(
    new TransformNode('Ground', scene),
    { defines: [], samplers: [], uniforms: [] },
    new Vector4(), [(x) => x, (z) => z], () => true,
    (key) => {
      pending.push(key)
      sent.push(address(key))
      assert.ok(pending.length <= 3)
    },
    sampled ? () => 0 : undefined,
  )
  t.after(() => {
    rocks.dispose()
    scene.dispose()
    engine.dispose()
  })
  function pose(x, z = -4) {
    eye.set(x, 3, z)
    lens.getViewMatrix(true)
    rocks.update(eye, 2 * Math.tan(lens.fov / 2) / 1080)
  }
  function settle(x, z) {
    pose(x, z)
    for (let turn = 0; turn < 400 && !rocks.complete; turn++) {
      for (const key of pending.splice(0)) rocks.receive(key, packet(key, contents(address(key))))
      pose(x, z)
    }
    assert.ok(rocks.complete)
    assert.equal(rocks.stats.waiting, 0)
  }
  return { rocks, scene, pose, settle, pending, sent }
}

test('empty parents still refine and a flight through empty cells cannot displace the fine mesh', (t) => {
  const { rocks, scene, settle, sent } = flight(t, (id) => id === '0/0/-1' ? 'solid' : undefined)
  settle(4)
  const fine = scene.meshes.find((m) => m.isEnabled())
  assert.ok(fine)
  assert.equal(rocks.stats.triangles, 1)
  settle(4100)
  assert.ok(rocks.stats.emptyCells > 260)
  assert.equal(rocks.stats.triangles, 0)
  settle(4)
  assert.ok(rocks.stats.emptyHits > 0)
  assert.equal(sent.length, new Set(sent).size)
  assert.equal(scene.meshes.find((m) => m.isEnabled()), fine)
  assert.equal(rocks.stats.triangles, 1)
})

test('the return cache has a hard limit and requests old addresses again after eviction', (t) => {
  const { rocks, scene, settle, sent } = flight(t)
  for (let i = 0; i < 25 && rocks.stats.emptyCells < 2048; i++) {
    settle(4 + (i % 5) * 3072, -4 + Math.floor(i / 5) * 3072)
    assert.ok(rocks.stats.emptyCells <= 2048)
  }
  assert.equal(rocks.stats.emptyCells, 2048)
  settle(-4092)
  const before = sent.length
  settle(4)
  assert.ok(sent.slice(before).includes(sent[0]))
  assert.equal(rocks.stats.emptyCells, 2048)
  assert.equal(scene.meshes.length, 0)
})

test('real tiles still evict old geometry at the original 260-tile limit', (t) => {
  const built = new Set()
  const { scene, settle } = flight(t, (id) => {
    if (!id.startsWith('0/')) return
    built.add(id)
    return 'solid'
  })
  settle(4)
  const first = scene.meshes.find((m) => m.isEnabled())
  assert.ok(first)
  for (let i = 1; i <= 20 && built.size < 280; i++) settle(4 + i * 512)
  assert.ok(built.size >= 280)
  assert.equal(scene.meshes.length, 2 * 260, 'each solid tile holds its rock and shade')
  assert.ok(first.isDisposed())
})

test('late empty answers are reusable but filtered and real tiles still require a fresh request', (t) => {
  const { rocks, scene, pose, settle, pending, sent } = flight(t, undefined, false)
  pose(4)
  const first = pending.splice(0)
  assert.equal(first.length, 3)
  pose(8196)
  first.forEach((key, i) => rocks.receive(key, packet(key, [undefined, 'filtered', 'solid'][i])))
  assert.equal(rocks.stats.emptyCells, 1)
  assert.equal(scene.meshes.length, 0)
  settle(4)
  assert.deepEqual(first.map((key) => sent.filter((id) => id === address(key)).length), [1, 2, 2])
  pose(-8192)
  assert.ok(pending.length)
  rocks.dispose()
  for (const key of pending) rocks.receive(key, packet(key))
  assert.equal(rocks.stats.emptyCells, 0)
  assert.equal(rocks.stats.emptyHits, 0)
  assert.equal(rocks.stats.kept, 0)
  const replacement = flight(t)
  replacement.pose(4)
  assert.deepEqual(replacement.pending, first)
})
