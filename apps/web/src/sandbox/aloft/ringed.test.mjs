import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { row } from './drift.ts'

test('ring workers retire superseded textures and scene disposal releases shared vertex buffers', async t => {
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      return next(name, context)
    },
  })
  const { createRinged } = await import('./ringed.ts').finally(() => hooks.deregister())
  const engine = new NullEngine(), scene = new Scene(engine)
  const previous = globalThis.Worker, workers = []
  globalThis.Worker = class {
    constructor() { workers.push(this) }
    postMessage() {}
    terminate() { this.closed = true }
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
    if (!scene.isDisposed) scene.dispose()
    engine.dispose()
  })

  createRinged(scene, null)
  const [surface, instances] = workers
  const initial = scene.textures.length
  surface.onmessage({ data: { ask: { kind: 'cover', count: 8 }, pixels: new Uint8Array(8) } })
  assert.equal(scene.textures.length, initial)
  const corners = new Float32Array([0,0,0,0,1,0, 1,0,0,0,1,0, 0,0,1,0,1,0])
  surface.onmessage({ data: { ask: { kind: 'shape', outline: 0, level: 0 }, corners } })
  const rows = new Float32Array(row)
  rows.set([100,0,0,1])
  const update = () => instances.onmessage({ data: { ask: { kind: 'pieces' }, rows } })
  update()
  const mesh = scene.getMeshByName('Ring pieces 0')
  const owner = name => mesh.getVertexBuffer(name).getWrapperBuffer()
  const shape = owner('position'), first = owner('place')
  assert.equal(owner('normal'), shape)
  update()
  const last = owner('motion')
  assert.equal(first.isDisposed, true)
  assert.equal(last.isDisposed, false)
  assert.equal(owner('place'), last)
  assert.equal(shape.isDisposed, false)
  scene.dispose()
  assert.ok(workers.every(worker => worker.closed && worker.onmessage === null))
  assert.equal(shape.isDisposed, true)
  assert.equal(last.isDisposed, true)
})
