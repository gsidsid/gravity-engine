// node --test apps/web/src/sandbox/view/pace.test.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bakeVisibility } from '../vessel/occlusion.ts'
import { advance, finish } from './slices.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { Streets } = await import('../urban/batches.ts')
hooks.deregister()

test('city workers bake ahead, upload in order and keep the exact heated geometry', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const material = new StandardMaterial('blocks', scene)
  const pending = []
  let crash
  const saved = globalThis.Worker
  // Return actual bake results in a controlled order, without a scheduler
  // race or an installed browser. Worker return values own their buffers.
  globalThis.Worker = class {
    postMessage(q) {
      crash = () => this.onerror()
      pending.push(() => {
        const light = bakeVisibility(q.pos, q.tri, q.norm, q.rgba, q.span, q.encoding)
        const sky = Float64Array.from({ length: q.rgba.length / 4 }, (_, i) => q.rgba[4 * i + 3])
        this.onmessage({ data: { id: q.id, sky, light } })
      })
    }
    terminate() {}
  }
  const make = (count = 17, bulk = false) => {
    const root = new TransformNode('city', scene)
    const streets = new Streets(root, { material })
    const rows = Array.from({ length: count }, (_, i) =>
      streets.part('floor ' + i, (g) => {
        g.heatedFloor(() => g.box(0x476a51, [i, 1, 0], [3, 1, 2]))
        g.box(0xbab7a7, [-1, i + 1, 3], [2, 4, 6])
        if (bulk) for (let j = 0; j < 720; j++) g.box(0x453545, [j, i, 0], [1, 1, 2])
      }),
    )
    return { root, rows, work: streets.prepare() }
  }

  try {
    const expected = make()
    finish(expected.work)
    assert.equal(pending.length, 0)
    const { root, rows, work } = make()
    assert.equal(advance(work, 1000), false)
    assert.equal(pending.length, 12)
    while (pending.length > 1) pending.pop()()
    assert.equal(advance(work, 1000), false)
    assert.ok(rows.every((row) => !row.mesh))
    let done = false
    for (let turns = 0; turns < 10 && !done; turns++) {
      assert.ok(pending.length <= 12)
      while (pending.length) pending.pop()()
      done = advance(work, 1000)
      const ready = rows.filter((row) => row.mesh).length
      assert.ok(rows.slice(0, ready).every((row) => row.mesh))
    }
    assert.ok(done)
    for (const [i, { mesh }] of rows.entries()) {
      const built = expected.rows[i].mesh
      assert.equal(mesh.parent, root)
      assert.equal(mesh.isVisible, false)
      assert.equal(mesh.metadata.city, true)
      assert.ok(mesh.getVerticesData('portFace').some((x, j) => j % 4 === 0 && x < 0))
      assert.deepEqual(mesh.getIndices(), built.getIndices())
      assert.deepEqual(mesh.getVerticesDataKinds(), built.getVerticesDataKinds())
      for (const kind of mesh.getVerticesDataKinds())
        assert.deepEqual(mesh.getVerticesData(kind), built.getVerticesData(kind))
    }

    // A late worker cannot complete an installation after cancellation.
    const cancelled = make()
    assert.equal(advance(cancelled.work, 1000), false)
    cancelled.work.return()
    while (pending.length) pending.pop()()
    assert.ok(cancelled.rows.every((row) => !row.mesh))

    // Large models hit the vertex bound before the twelve-ticket limit.
    const large = make(6, true)
    assert.equal(advance(large.work, 1000), false)
    assert.equal(pending.length, 4)
    large.work.return()
    crash()
    pending.length = 0

    // A failed bake falls back to the same vertex colours on the main thread.
    const failed = make(1)
    assert.equal(advance(failed.work, 1000), false)
    crash()
    pending.length = 0
    assert.equal(advance(failed.work, 1000), true)
    assert.deepEqual(failed.rows[0].mesh.getVerticesData('color'), expected.rows[0].mesh.getVerticesData('color'))
  } finally {
    if (saved === undefined) delete globalThis.Worker
    else globalThis.Worker = saved
    scene.dispose()
    engine.dispose()
  }
})
