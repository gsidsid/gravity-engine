import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { branchLead, branchSurvey } from '../src/sandbox/genesis/branchSurvey.ts'
import { pack } from '../src/sandbox/genesis/far.ts'
import { passage } from '../src/sandbox/genesis/order.ts'

function eye(angle, z = 0) {
  const c = Math.cos(angle), s = Math.sin(angle)
  const edges = Float64Array.of(.8, 0, .6, -.8, 0, .6, 0, .8, .6, 0, -.8, .6)
  for (let i = 0; i < 12; i += 3) {
    const a = edges[i], b = edges[i + 2]
    edges[i] = a * c + b * s
    edges[i + 2] = b * c - a * s
  }
  return { x: 0, y: 0, z, gaze: { x: s, y: 0, z: c }, edges, cone: .8, pixel: .001 }
}

test('a moderate bank can still forecast two branch replies without widening the card order', () => {
  const now = eye(0)
  const prior = eye(.22, -50)
  assert.equal(passage(now, prior), now)
  assert.deepEqual(branchLead(now, now, prior), { x: 0, y: 0, z: 100 })
  assert.equal(branchLead(now, now, eye(.22, -100)).z, 136)
  assert.deepEqual(branchLead(now, now, eye(.22, 50)), { x: 0, y: 0, z: -100 })
  for (const cut of [eye(Math.PI, -40), eye(.22, -200), eye(.22), { ...prior, edges: undefined }]) {
    assert.equal(branchLead(now, now, cut), undefined)
  }
})

test('a full near reserve cannot starve trees at the forward, side and glancing edges', () => {
  const n = 512
  const trees = new Float32Array(4 * (n + 3))
  for (let i = 0; i < n; i++) trees.set([-5, 0, -30, 16], 4 * i)
  // One tree in the near picture, one just grazing the forecast right
  // edge at z = 310, and one in view when the lens turns sideways.
  trees.set([0, 0, 90, 22, 155, 0, 310, 22, 95, 0, 107, 20], n * 4)
  const select = branchSurvey(trees, {
    stands: [{ start: 0, end: n + 3, x: 0, z: 145, yMin: 0, yMax: 22 }],
    kind: new Uint8Array(n + 3).fill(1), bodies: 96, limbs: 2,
  })
  const lead = { x: 0, y: 0, z: 107 }
  const stopped = select(eye(0)), front = select(eye(0), lead)
  assert.deepEqual([...front.ids.slice(0, 2)], [n, n + 1])
  assert.equal(front.branches, 2)
  assert.equal(new Set(front.ids).size, 96)
  assert.equal(select(eye(Math.PI / 2), lead).ids[0], n + 2)
  // Looking at the tail, the tree at 90 m is about to cross under the
  // lens. Prepare that one ahead of the otherwise identical rear list.
  const tail = select(eye(Math.PI), lead), rear = select(eye(Math.PI))
  assert.equal(tail.ids[0], n)
  assert.deepEqual(tail.ids.slice(1), rear.ids.slice(0, -1))
  assert.deepEqual(select(eye(0)), stopped)
})

test('the first image shares work between close surroundings and the visible hillside', () => {
  const select = branchSurvey(Float32Array.of(0, 0, -25, 20, 0, 0, -85, 20, 0, 0, 100, 20), {
    stands: [{ start: 0, end: 3, x: 0, z: 0, yMin: 0, yMax: 20 }],
    kind: Uint8Array.of(1, 1, 1), bodies: 3, limbs: 2,
  })
  assert.deepEqual([...select(eye(0)).ids], [0, 2, 1])
  assert.deepEqual([...select({ ...eye(0), edges: undefined }).ids], [0, 1, 2])
})

test('old replies cannot refill the grower ahead of a new angle or idle it beyond one update', async t => {
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.includes('/src/sandbox/')) {
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
      }
      return next(name, context)
    },
  })
  const { woods } = await import('../src/sandbox/genesis/woods.ts')
  hooks.deregister()
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.activeCamera = new FreeCamera('Lens', Vector3.Zero(), scene)
  engine.createRawTexture2DArray = (data, w, h, layers, ...args) => engine.createRawTexture(data, w, h, ...args)
  engine.updateTextureData = () => {}
  const original = globalThis.Worker, workers = new Map()
  globalThis.Worker = class {
    queue = []
    constructor(url) { workers.set(url.pathname.split('/').at(-1), this) }
    postMessage(job) { if (job.trees?.length) this.queue.push(job.trees) }
    terminate() {}
  }
  const stand = { x: 0, z: 0, yMin: 0, yMax: 17, trees: new Float32Array(4097 * 8) }
  const mat = { setTexture() { return this } }
  const view = woods(scene, [stand], new Mesh('Canopy', scene), mat, () => mat, 4101)
  t.after(() => {
    view.dispose()
    scene.dispose()
    engine.dispose()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const order = workers.get('order.worker.ts'), grow = workers.get('far.worker.ts')
  const tree = pack({ species: 1, x: 0, z: 70, height: 17, seed: .3 }, 4101)
  function selection(start) {
    order.onmessage({ data: { ids: Uint32Array.from({ length: 96 }, (_, i) => start + i), branches: 0 } })
    order.onmessage({ data: new Float32Array() })
  }
  function complete() {
    for (const trees of grow.queue.splice(0)) {
      grow.onmessage({ data: { ids: trees.map(t => t.id), grown: trees.map(() => tree), ms: 0 } })
    }
  }
  const move = z => view.update(0, 0, z, eye(0).gaze, .8)
  move(0)
  selection(0)
  assert.equal(grow.queue.length, 2)
  move(70)
  complete()
  assert.equal(grow.queue.length, 0)
  assert.equal(view.stats.bodies, 48)
  selection(100)
  assert.deepEqual(grow.queue.map(batch => batch[0].id), [100, 124])
  // Outrun the half-frame allowance of the previous card list.
  move(210)
  complete()
  assert.equal(view.stats.waiting, 0)
  move(210)
  assert.deepEqual(grow.queue.map(batch => batch[0].id), [148, 172])
})
