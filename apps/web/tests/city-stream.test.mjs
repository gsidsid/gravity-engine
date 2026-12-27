import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { advance, finish } from '../src/sandbox/view/slices.ts'
import { bakeVisibility } from '../src/sandbox/vessel/occlusion.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { Streets } = await import('../src/sandbox/urban/batches.ts')
const { Workshop } = await import('../src/sandbox/urban/admiralty/workshop.ts')
const { drawSection } = await import('../src/sandbox/urban/admiralty/drawing.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
hooks.deregister()

test('a near street waits for worker lighting and never exposes a partial model', t => {
  const previous = globalThis.Worker
  const jobs = []
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const material = new StandardMaterial('terminal shell', scene)
  const eye = new Vector3(1, 20, 12)
  scene.activeCamera = new FreeCamera('approach', eye, scene)
  const root = new TransformNode('street', scene)
  const streets = new Streets(root, { material })
  t.after(() => {
    scene.dispose()
    engine.dispose()
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
  })
  globalThis.Worker = class {
    postMessage(q) {
      jobs.push(() => {
        const light = bakeVisibility(q.pos, q.tri, q.norm, q.rgba, q.span, q.encoding)
        const sky = Float64Array.from({ length: q.rgba.length / 4 }, (_, i) => q.rgba[4 * i + 3])
        this.onmessage({ data: { id: q.id, sky, light } })
      })
    }
    terminate() {}
  }

  let stages = 0
  function* floor(g) {
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 35; i++) {
        g.heatedFloor(() => g.box(0x476a51, [i, 1, row], [.9, .1, .9]))
      }
      stages++
      yield
    }
  }

  const expected = streets.part('ordinary upload', floor)
  finish(streets.load(expected))
  assert.equal(jobs.length, 0)
  stages = 0
  const near = streets.part('close terminal', floor, true)
  assert.ok(streets.begin(eye))
  assert.equal(streets.request(near, 10), false)
  streets.end()

  // Advance a deterministic clock beyond budget at every interruption.
  let now = 0
  t.mock.method(performance, 'now', () => ++now)
  streets.stream()
  assert.equal(stages, 1)
  for (let i = 0; i < 12; i++) streets.stream()
  assert.equal(stages, 4)
  assert.equal(jobs.length, 1)
  assert.equal(near.mesh, undefined)
  assert.equal(root.getChildMeshes().length, 1)
  jobs.shift()()
  for (let i = 0; i < 12; i++) streets.stream()
  assert.ok(near.mesh)
  assert.equal(near.mesh.isVisible, false)
  assert.equal(near.mesh.parent, root)
  assert.deepEqual(near.mesh.getIndices(), expected.mesh.getIndices())
  for (const kind of expected.mesh.getVerticesDataKinds()) {
    assert.deepEqual(near.mesh.getVerticesData(kind), expected.mesh.getVerticesData(kind))
  }
  assert.ok(streets.begin(eye))
  assert.equal(streets.request(near, 10), true)
  streets.stand(near, 1, 0, 1, 1, 0)
  streets.end()
  assert.equal(near.mesh.isVisible, true)
  assert.equal(near.mesh.thinInstanceCount, 1)
})

test('late terminal replies cannot replace another drawing, and a failed worker keeps the authored fallback', t => {
  const previous = globalThis.Worker
  const pending = []
  globalThis.Worker = class {
    postMessage(order) {
      const complete = this.onmessage
      pending.push({ order, worker: this, complete })
    }
    terminate() { this.closed = true }
  }
  const factory = new Workshop()
  t.after(() => {
    factory.dispose()
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
  })
  const job = { section: 'spine', level: 1, theme: 'ice', rise: 112 }
  const cancelled = factory.build({ ...job, section: 'apron' })
  assert.equal(advance(cancelled, 10), false)
  cancelled.return()
  assert.equal(pending[0].worker.closed, true)
  let result
  function* receive() { result = yield* factory.build(job) }
  const current = receive()
  assert.equal(advance(current, 10), false)
  pending[0].complete({ data: 'old' })
  assert.equal(advance(current, 10), false)
  const direct = transferable => {
    const g = new Works()
    finish(drawSection(g, job))
    return finish(prepareWorks(g, false, transferable))
  }
  const expected = direct(false)
  const prepared = direct(true)
  assert.ok(ArrayBuffer.isView(prepared.data.indices))
  pending[1].complete({ data: structuredClone(prepared) })
  assert.equal(advance(current, 10), true)
  result.data.indices = Array.from(result.data.indices)
  assert.deepEqual(result, expected)

  const failed = receive()
  assert.equal(advance(failed, 10), false)
  pending[2].worker.onerror()
  assert.equal(advance(failed, 10), true)
  assert.equal(result, undefined)
  assert.equal(pending[2].worker.closed, true)
  assert.equal(advance(receive(), 10), true)
  assert.equal(pending.length, 3)
})
