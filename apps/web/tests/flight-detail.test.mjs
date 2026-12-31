import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { frameEdges, groups, order, passage, shrubSpan } from './canopy-reference.ts'
import { pack } from '../src/sandbox/genesis/far.ts'
import { passingGround } from '../src/sandbox/land/motionDetail.ts'
import { adopt, look, seen } from '../src/sandbox/view/detail.ts'

const hook = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { woods } = await import('./canopy-fixture.mjs')
hook.deregister()

const gaze = { x: 0, y: 0, z: 1 }, pixel = 2 * Math.tan(0.4) / 720
const edges = frameEdges(Matrix.PerspectiveFovLH(.8, 16 / 9, .1, 6000).m)
const eye = x => ({ x, y: 0, z: 0, gaze, pixel, cone: 1, edges })

test('a late crown order still covers two frames of straight travel at cruise and four times cruise', () => {
  for (const speed of [535, 1605, 2140]) {
    const step = speed / 25, target = passage(eye(0), eye(-step))
    const roots = [], spans = []
    for (let frame = 0; frame <= 2; frame++) {
      const x = step * frame
      assert.ok(Math.abs(x - target.x) < target.travel)
      for (const d of [120, 285, 3859]) for (const sign of [-1, 1]) {
        const at = Math.atan(Math.tan(.4) * 16 / 9) * sign
        roots.push(x + d * Math.sin(at), 0, d * Math.cos(at), d === 285 ? 1 : 17)
        spans.push(d === 285 ? shrubSpan(1, .45) : 0)
      }
    }
    const trees = Float32Array.from(roots)
    const selected = order(trees, target, 3900, Uint8Array.from(spans), groups(trees))
    assert.equal(new Set(selected).size, spans.length)
  }
  const cut = eye(400)
  assert.equal(passage(cut, eye(0)), cut)
  assert.equal(passage(eye(0), eye(-175)).travel, 136)
})

test('braking reconsiders deferred trees on the same order and retains resident shapes', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  engine.createRawTexture2DArray = (data, w, h, layers, ...rest) => engine.createRawTexture(data, w, h, ...rest)
  engine.updateTextureData = () => {}
  const workers = new Map(), original = globalThis.Worker
  globalThis.Worker = class {
    jobs = []
    constructor(url) { workers.set(url.pathname.split('/').at(-1), this) }
    postMessage(job) { if (job.trees?.length) this.jobs.push(job.trees) }
    terminate() {}
  }
  // Keep the farthest spruce above the 66 px branch cutoff at the starting lens.
  const originalLens = seen()
  t.after(() => adopt(originalLens))
  look(.8, 1080)
  const height = 24
  const trees = Float32Array.from([165, -200, 235, -290].flatMap(z => [0, 0, z, height, 0, 0, .3, 1]))
  const stand = { x: 0, yMin: 0, yMax: height, z: 0, trees }
  const mat = { setTexture() { return this } }
  const forest = woods(scene, [stand], new Mesh('Trees', scene), mat, () => mat, 4101)
  t.after(() => {
    forest.dispose()
    scene.dispose()
    engine.dispose()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const growth = workers.get('far.worker.ts')
  const feed = () => {
    const orders = growth.jobs.splice(0).flat()
    const ids = orders.map(o => o.id)
    growth.onmessage({ data: { ids, grown: orders.map(o => pack(o.tree, 4101)), ms: 0 } })
    return ids
  }
  const gate = passingGround({}, .48 * 128)
  gate.course({ x: 0, y: 0, z: 535 })
  gate.move(0, 0, -18, edges)
  const wanted = gate.move(0, 0, 0, edges)
  forest.forecast(wanted)
  const show = () => forest.update(0, 0, 0, gaze, .8)
  show()
  assert.deepEqual(feed(), [0, 2])
  show()
  assert.equal(forest.stats.branches, 2)
  const cost = forest.stats.triangles
  assert.ok(cost > 0)
  gate.course()
  forest.forecast(gate.move(0, 0, 0, edges))
  show()
  assert.deepEqual(feed(), [1, 3])
  show()
  assert.equal(forest.stats.triangles, cost)
  forest.forecast(() => false)
  show()
  assert.equal(forest.stats.triangles, cost)
  forest.update(0, 0, 0, { ...gaze, z: -1 }, .8)
  assert.equal(forest.stats.branches, 2)
  // A wider lens hands only the distant spruce to the crown. The closer
  // lens should recover the same live boughs without another worker job.
  look(1.15, 1080)
  forest.update(0, 0, 0, { ...gaze, z: -1 }, 1.15)
  assert.equal(forest.stats.branches, 1)
  look(.8, 1080)
  forest.update(0, 0, 0, { ...gaze, z: -1 }, .8)
  assert.equal(forest.stats.branches, 2)
  assert.equal(growth.jobs.length, 0)
})
