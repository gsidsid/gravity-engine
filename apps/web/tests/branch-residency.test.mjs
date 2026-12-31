import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { trackFlight } from '../src/sandbox/renderer/motionDetail.ts'
import { adopt, look, seen } from '../src/sandbox/view/detail.ts'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { branchFade } from '../src/sandbox/genesis/branchFade.ts'
import { branchSurvey } from '../src/sandbox/genesis/branchSurvey.ts'
import { natives } from '../src/sandbox/genesis/natives.ts'
import { harvest, pack } from '../src/sandbox/genesis/far.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { woods } = await import('./canopy-fixture.mjs')
hooks.deregister()

const root = (z, h = 16) => [0, 0, z, h, 0, 0, .5, 1]

function fixture(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  engine.createRawTexture2DArray = (data, w, h, layers, ...options) =>
    engine.createRawTexture(data, w, h, ...options)
  const original = globalThis.Worker, workers = new Map(), views = []
  globalThis.Worker = class {
    jobs = []
    constructor(url) { workers.set(url.pathname.split('/').at(-1), this) }
    postMessage(job) { if (job.trees?.length || job.eye) this.jobs.push(job) }
    terminate() {}
  }
  let frame = 1
  scene.getFrameId = () => frame
  const arrivals = []
  engine.updateTextureData = (tex, data, x, y) => {
    if (tex.label === 'roots' && y === 2) arrivals.push(data[2])
  }
  t.after(() => {
    for (const view of views) view.dispose()
    scene.dispose()
    engine.dispose()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  return (trees, ranks, prior) => {
    const stands = [{ x: 0, z: 192, yMin: 0, yMax: 16, trees, ...ranks }]
    const mat = {
      setTexture(name, t) { t.getInternalTexture().label = name; return this },
    }
    const view = woods(scene, stands, new Mesh('Trees', scene), mat, (_, form) => { mat.form = form; return mat }, 4101, undefined, undefined, prior?.stands)
    views.push(view)
    const sort = workers.get('order.worker.ts'), grow = workers.get('far.worker.ts')
    const spec = sort?.jobs.shift()
    const advance = (age, z = 1, arrival = age / 32) => {
      frame = 47 + age
      view.update(0, 0, 0, { x: 0, y: 0, z }, .8, arrival, age)
    }
    const choose = (limbs = spec.survey.limbs) => {
      const { eye } = sort.jobs.shift()
      const selection = branchSurvey(spec.trees, { ...spec.survey, limbs })(eye)
      sort.onmessage({ data: selection })
      return selection
    }
    const requests = () => grow.jobs.flatMap(job => job.trees.map(t => t.id))
    const finish = () => {
      // All roots in the stress stand have the same seed, height and species.
      let shape
      const done = []
      while (grow.jobs.length) {
        const { trees } = grow.jobs.shift()
        const ids = trees.map(t => t.id)
        shape ??= pack(trees[0].tree, 4101)
        done.push(...ids)
        grow.onmessage({ data: { ids, grown: trees.map(() => shape), ms: 0 } })
      }
      return done
    }
    return { scene, mat, view, stands, advance, choose, finish, requests, arrivals, sort, spec, grow }
  }
}

test('the entire chart chooses the branch shader before the worker takes its records', t => {
  const draw = fixture(t)
  const trees = new Float32Array(4097 * 8)
  trees.set(root(100))
  const forest = draw(trees)
  assert.equal(forest.mat.form, 'boughs')
  assert.equal(forest.view.meshes.length, 7)
  // A distant palm is outside the lens at launch. It can still become
  // visible without creating another chart or warming another pipeline.
  const mixed = trees.slice()
  mixed.set(root(-5000), 4096 * 8)
  mixed[mixed.length - 1] = natives.findIndex(row => row.id === 'palm')
  const other = draw(mixed)
  assert.equal(other.mat.form, 'limbs')
  assert.equal(other.view.meshes.length, forest.view.meshes.length * 6)
})

test('zooming in restores a 16 m fir at 310 m without growing its measured body twice', t => {
  const original = seen()
  t.after(() => adopt(original))
  const trees = new Float32Array(8 * 4097)
  trees.set(root(310))
  const f = fixture(t)(trees)
  const deliver = part => {
    const job = f.grow.jobs.shift()
    assert.equal(job.trees.length, 1)
    const [{ id, tree, part: wanted }] = job.trees
    assert.equal(wanted, part)
    f.grow.onmessage({ data: { ids: [id], grown: [harvest(tree, job.world, part)], ms: 0 } })
  }
  look(.8, 1080)
  f.advance(0)
  assert.equal(f.choose().branches, 0)
  deliver('body')
  f.advance(1)
  assert.equal(f.view.stats.bodies, 1)
  assert.equal(f.view.stats.branches, 0)
  look(.28, 1080)
  f.advance(2)
  assert.equal(f.choose().branches, 1)
  deliver('limbs')
  f.advance(3)
  assert.equal(f.view.stats.branches, 1)
  look(.8, 1080)
  f.advance(4)
  assert.equal(f.view.stats.branches, 0)
  assert.equal(f.view.stats.bodies, 1)
  assert.deepEqual(f.requests(), [])
})

test('a mass reveal preserves live branches until the new crowns are ready to draw', t => {
  const trees = new Float32Array(8 * 4097)
  // Both ranks must still need live branches at this lens setting.
  for (let i = 0; i < 1488; i++) {
    trees.set(root(310, 32), 8 * i)
    trees.set(root(200, 32), 8 * (1488 + i))
  }
  const f = fixture(t)(trees, { added: 1488 })
  f.advance(0)
  const { branches, candidates } = f.choose()
  assert.equal(branches, 1488)
  assert.equal(candidates, 2976)
  const done = f.finish()
  assert.equal(new Set(done).size, 2976, 'partial crowns also receive measured bodies')
  f.advance(19)
  assert.equal(f.view.stats.branches, 1488)
  assert.deepEqual(f.requests(), [])
  f.advance(20)
  const early = f.finish()
  assert.equal(early.length, 48)
  assert.ok(early.every(id => id >= 1488))
  f.advance(21)
  assert.equal(f.view.stats.branches, 1488)
  // The nearest rank matures without movement or a second card sort.
  f.advance(22)
  assert.equal(f.sort.jobs.length, 0)
  const next = f.finish()
  assert.equal(new Set([...early, ...next]).size, 1488)
  assert.ok(next.every(id => id >= 1488))
  f.advance(23)
  assert.equal(f.view.stats.branches, 1536)
  assert.deepEqual(f.arrivals, [47, 67, 69])
})

test('body-only trees stay out of free limb slots and a turn invalidates a deferred order', t => {
  const trees = new Float32Array(8 * 4097)
  trees.set(root(440, 6))
  trees.set(root(190), 8)
  const f = fixture(t)(trees, { added: 1 })
  f.advance(0)
  const list = f.choose()
  assert.deepEqual([...list.ids], [1, 0])
  assert.equal(list.candidates, 1)
  assert.deepEqual(f.finish(), [1, 0])
  f.advance(1)
  assert.equal(f.view.stats.branches, 0)
  assert.equal(f.arrivals.length, 0)
  f.advance(22, -1)
  assert.deepEqual(f.requests(), [])
})

test('the last rank matures without a second request from a stationary camera', t => {
  const trees = new Float32Array(8 * 4097)
  trees.set(root(200))
  const f = fixture(t)(trees, { added: 0 })
  f.advance(0)
  const { eye } = f.sort.jobs.shift()
  const { trees: places, survey } = f.spec
  f.sort.onmessage({ data: branchSurvey(places, survey)(eye) })
  assert.deepEqual(f.finish(), [0])
  f.advance(32)
  assert.deepEqual(f.finish(), [0])
  f.advance(32)
  assert.equal(f.view.stats.branches, 1)
  assert.equal(f.sort.jobs.length, 0)
})

test('a sparse handoff waits for interrupted and fresh ranks on their own clocks', t => {
  const create = fixture(t)
  const a = create(Float32Array.of(...root(290, 32)), {})
  a.advance(0)
  a.finish()
  a.advance(1)
  const b = create(Float32Array.of(...root(290, 32), ...root(220, 32), ...root(190, 32)),
    { added: 2, advancing: [{ start: 1, left: 25 }] }, a)
  a.view.dispose()
  assert.equal(b.view.stats.branches, 1)
  assert.deepEqual(b.finish(), [2, 1])
  b.advance(13)
  assert.deepEqual(b.finish(), [1])
  b.advance(14)
  assert.equal(b.view.stats.branches, 1)
  assert.deepEqual(b.requests(), [])
  b.advance(15)
  assert.equal(b.view.stats.branches, 2)
  b.advance(20)
  assert.deepEqual(b.finish(), [2])
  b.advance(21)
  assert.equal(b.view.stats.branches, 2)
  assert.deepEqual(b.requests(), [])
  b.advance(22)
  assert.equal(b.view.stats.branches, 3)
})

test('speed caps branch production even during zoom and brakes warm slots without a premature handoff', t => {
  const trees = new Float32Array(4100 * 8)
  for (let i = 0; i < 4100; i++) trees.set(root([50, 130, 180, 330][i] ?? 4100, 42), i * 8)
  const f = fixture(t)(trees)
  f.scene.getEngine().getDeltaTime = () => 50
  trackFlight(f.scene, 0, [300, 0, 0])
  f.advance(32)
  assert.equal(f.choose().branches, 1)
  assert.deepEqual(f.finish(), [0, 1], 'only the near branch and next body')
  f.advance(32)
  assert.equal(f.view.weights.y, 1)
  assert.equal(f.view.stats.branches, 1)

  const brake = trackFlight(f.scene, .25, [190, 0, 0])
  assert.equal(brake.tier, 2)
  assert.equal(brake.preparing, 0)
  f.advance(32)
  assert.equal(f.choose().branches, 4)
  f.finish()
  f.advance(32)
  assert.equal(f.view.stats.branches, 1)
  assert.equal(f.view.stats.records, 4100)
  trackFlight(f.scene, .5, [0, 0, 0])
  for (let i = 1; i <= 12; i++) {
    f.advance(32 + i, 1, 1)
    if (i === 6) assert.equal(f.view.weights.y, .5)
  }
  assert.equal(f.view.weights.y, 0)
  assert.equal(f.view.stats.branches, 4)
  assert.equal(f.sort.jobs.length, 0, 'the braking forecast already warmed every slot')
})

test('resident forests share one dissolve and recover interrupted speed changes without a jump', () => {
  let frame = 0
  const scene = {getFrameId: () => frame, getEngine: () => ({getDeltaTime: () => 50})}
  const f = branchFade(scene)
  assert.equal(f.advance(0), 980)
  for (const tier of [1,2,1,0]) {
    const start = f.weights.clone()
    for (let i = 1; i <= 12; i++) {
      frame++
      const reach = f.advance(tier)
      const current = f.weights.clone()
      assert.equal(branchFade(scene).advance(tier), reach)
      assert.ok(current.equals(f.weights), 'another survey shares the same frame')
      if (i === 6) {
        assert.equal(current.x, (start.x + +(tier === 1)) / 2)
        assert.equal(current.y, (start.y + +(tier === 2)) / 2)
      }
    }
    assert.equal(f.advance(tier), [980,200,100][tier])
  }
  for (let i = 0; i < 6; i++) { frame++; f.advance(2) }
  assert.equal(f.weights.y,.5)
  frame++
  assert.equal(f.advance(1),980)
  assert.ok(f.weights.y > .48 && f.weights.y < .5 && f.weights.x > 0)
})

test('live limb coverage returns under a close tree as the camera accelerates', t => {
  const f = fixture(t)(new Float32Array(root(16)))
  f.scene.getEngine().getDeltaTime = () => 50
  trackFlight(f.scene, 0, [0, 0, 0])
  f.advance(32)
  f.finish()
  f.view.close([0])
  f.advance(33, 1, 1)
  assert.equal(f.view.stats.branches, 0)
  trackFlight(f.scene, .25, [300, 0, 0])
  f.advance(34, 1, 1)
  assert.ok(f.view.weights.y > 0 && f.view.weights.y < .05)
  assert.equal(f.view.stats.branches, 1)
  assert.deepEqual(f.requests(), [])
})

test('a crown promoted in flight obtains its missing branches without a second survey', t => {
  const trees = new Float32Array(4097 * 8)
  trees.set(root(200))
  const f = fixture(t)(trees, { added: 0 })
  f.advance(0)
  f.choose()
  const deliver = part => {
    const request = f.grow.jobs.shift()
    assert.equal(request.trees.length, 1)
    const [{ id, tree, part: wanted }] = request.trees
    assert.equal(wanted, part)
    const item = harvest(tree, request.world, part)
    f.grow.onmessage({ data: { ids: [id], grown: [item], ms: 0 } })
  }
  // The new rank becomes visible while its initial outline is pending.
  f.advance(32)
  assert.equal(f.grow.jobs.length, 1)
  deliver('body')
  assert.equal(f.view.stats.bodies, 1)
  deliver('limbs')
  f.advance(32)
  assert.equal(f.view.stats.branches, 1)
  assert.equal(f.sort.jobs.length, 0)
  assert.equal(f.grow.jobs.length, 0)
})

test('separately requested branch and crown bytes match whole trees for every species', () => {
  for (const [species, plant] of natives.entries()) {
    if (!plant.tree) continue
    const tree = { species, x: -18.5, z: 52, height: plant.genome.height_m * .85, seed: .44 }
    const full = pack(tree, 4101)
    const crown = harvest(tree, 4101, 'body'), branches = harvest(tree, 4101, 'limbs')
    assert.equal(crown.table, undefined)
    assert.equal(branches.body, undefined)
    assert.deepEqual({ ...branches, ...crown }, full, plant.id)
  }
})

test('the branch worker transfers exactly the requested channels in survey order', async t => {
  const previous = globalThis.self, messages = []
  globalThis.self = {
    postMessage(reply, transfer) {
      const buffers = reply.grown.flatMap(g => [g.table?.buffer, g.body?.buffer].filter(Boolean))
      assert.deepEqual(transfer, buffers)
      messages.push(structuredClone(reply, { transfer }))
    },
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.self
    else globalThis.self = previous
  })
  await import('../src/sandbox/genesis/far.worker.ts')
  const tree = { species: 1, x: -64, z: 30, height: 16, seed: .61 }
  const trees = ['body', 'limbs', 'both'].map((part, id) => ({ id, tree, part }))
  globalThis.self.onmessage({ data: { trees, world: 4101, measured: true } })
  assert.equal(messages.length, 1)
  const [{ ids, grown: [body, limbs, complete] }] = messages
  assert.deepEqual(ids, [0, 1, 2])
  assert.equal(body.table, undefined)
  assert.equal(limbs.body, undefined)
  assert.deepEqual({ ...limbs, ...body }, complete)
})
