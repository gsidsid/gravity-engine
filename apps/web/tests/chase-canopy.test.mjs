import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { branchEnd, branchSurvey, handover } from '../src/sandbox/genesis/branchSurvey.ts'
import { pack } from '../src/sandbox/genesis/far.ts'
import { bunchesAt, fewestSprays, kept, quadsFrom, sprayCount, sprayQuads, sprays, twigEnd } from '../src/sandbox/genesis/farview.ts'
import { adopt, grain, look, seen } from '../src/sandbox/view/detail.ts'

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

const pixel = 2 * Math.tan(0.73 / 2) / (1080 * (2 / 3))
const gaze = { x: 0, y: 0, z: 1 }
const eye = { x: 0, y: 0, z: 0, gaze, cone: 0.8, pixel }

test('branch scale follows projected tree height, keeping the old near forms and distant sprays', () => {
  assert.equal(branchEnd(2, pixel), handover.far[1])
  assert.ok(branchEnd(14, pixel) > 400)
  assert.ok(branchEnd(21, pixel) > 600)
  assert.ok(branchEnd(21, pixel) < 1000)
  assert.ok(branchEnd(11, pixel / 2) > 1.9 * branchEnd(11, pixel))
  // In the last ring the four trunk strips precede all remaining sprays.
  for (const d of [200, 300, 600, 680]) {
    assert.ok(bunchesAt(d) >= 36)
    assert.equal(quadsFrom(193), 4 + Math.ceil(bunchesAt(d)))
  }
})

test('a small fir retains its measured body while a broadleaf still needs branches, and zoom restores both', () => {
  const sites = Float32Array.of(0,0,310,16, 0,0,310,16)
  const select = branchSurvey(sites, {
    stands: [{ x: 0, z: 310, yMin: 0, yMax: 16, start: 0, end: 2 }],
    kind: Uint8Array.of(3,1), bodies: 2, limbs: 2,
  })
  const wide = select(eye)
  assert.deepEqual([...wide.ids], [1,0])
  assert.equal(wide.branches, 1)
  assert.equal(wide.candidates, 1)
  assert.equal(select({ ...eye, pixel: pixel / 2 }).branches, 2)
  assert.equal(branchEnd(12, pixel, true), 12 / (66 * pixel))
  assert.equal(branchEnd(3, pixel, true), handover.far[1])
})

test('sprays merge continuously as leaves fall below a pixel and the draw always covers the active prefix', () => {
  assert.equal(sprayCount(13, pixel), bunchesAt(13))
  assert.equal(sprayCount(50, pixel * .25), bunchesAt(50))
  assert.ok(sprayQuads(46, pixel * 1.5) < .5 * quadsFrom(46))
  assert.equal(sprayCount(900, pixel), 36)
  for (const grain of [0, pixel * .25, pixel, 1.5 * pixel, .01]) {
    let previous = Infinity
    for (let i = 0; i <= 4000; i++) {
      const d = i / 10
      const count = sprayCount(d, grain)
      assert.ok(count <= previous && count >= 36)
      assert.ok(Math.abs(sprayCount(d + .0001, grain) - count) < .01)
      const needed = 4 + (d < 130 ? 40 : 0) + Math.ceil(count)
      assert.ok(sprayQuads(d, grain) >= needed)
      // Move to the far edge of the cell along both axes. The vertical
      // term in the foot can disappear with a new terrain sample.
      assert.ok(sprayQuads(Math.max(0, d + 5 * Math.SQRT2 - 8), grain) >= needed)
      previous = count
    }
  }
})

test('the smallest bough mesh covers every live twig and spray for the entire camera cell', () => {
  const capacity = quadsFrom(193)
  assert.equal(capacity, 4 + kept.least)
  assert.ok(bunchesAt(twigEnd) * sprays.share < kept.least - 1)
  assert.equal(fewestSprays(twigEnd - .001, pixel), false)
  assert.equal(fewestSprays(twigEnd, sprays.coarse / twigEnd), true)
  assert.equal(fewestSprays(twigEnd, (sprays.coarse - .001) / twigEnd), false)
  for (const grain of [0, pixel / 3, pixel, .01]) {
    for (let i = 0; i < 4500; i++) {
      const horizontal = i / 10
      if (!fewestSprays(horizontal - 8, grain)) continue
      for (const height of [0, 30, 200]) {
        const nearest = Math.hypot(horizontal - Math.hypot(5,5), height)
        assert.ok(nearest > twigEnd)
        assert.equal(sprayCount(nearest, grain) + 4, capacity)
      }
    }
  }
})

test('a dense survey favours visible branches, preserves stand IDs and caps both resident tables', () => {
  const count = 12000
  const roots = new Float32Array((count + 4) * 4), kind = new Uint8Array(count + 4).fill(1)
  for (let i = 0; i < count; i++) roots.set([0, 0, -170, 18], 4 * i)
  roots.set([0, 0, 100, 8, 0, 0, 300, 17, 0, 0, 320, 6, 0, 0, 140, 0.5], count * 4)
  kind[count + 2] = 2
  kind[count + 3] = 0
  const stand = { x: 0, z: 0, yMin: 0, yMax: 18 }
  const select = branchSurvey(roots, {
    stands: [{ ...stand, start: 0, end: count }, { ...stand, z: 192, start: count, end: count + 4 }],
    kind, limbs: 3, bodies: 96,
  })
  const edge = z => Float64Array.of(0, 0, z, 0, 0, z, 0, 0, z, 0, 0, z)
  const front = select({ ...eye, edges: edge(1) })
  assert.deepEqual([...front.ids.slice(0, front.branches)], [65536, 65537, 65538])
  assert.equal(new Set(front.ids).size, 96)
  const back = select({ ...eye, edges: edge(-1) })
  assert.equal(back.branches, 3)
  assert.ok(back.ids[1] < count)
  assert.equal(select({ ...eye, y: 1000 }).ids.length, 0)
  assert.deepEqual(select({ ...eye, edges: edge(1) }), front)
})

test('an asynchronous branch replaces its own crown only while drawn, including a cut and a return', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  engine.createRawTexture2DArray = (data, w, h, layers, ...options) =>
    engine.createRawTexture(data, w, h, ...options)
  const original = globalThis.Worker, workers = new Map()
  globalThis.Worker = class {
    sent = []
    constructor(url) { workers.set(url.pathname.split('/').at(-1), this) }
    postMessage(job) { this.sent.push(job) }
    terminate() { this.closed = true }
  }
  const tex = new Map()
  const material = { setTexture(name, value) { tex.set(name, value.getInternalTexture()); return this } }
  const list = new Float32Array(8 * 4097)
  list.set([0, 0, 270, 28, 0, 0, 0.37, 1])
  const stand = { x: 0, yMin: 0, yMax: 28, z: 192, trees: list }
  const forest = woods(scene, [stand], new Mesh('Canopy', scene), material, () => material, 4101)
  t.after(() => {
    forest.dispose()
    scene.dispose()
    engine.dispose()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const sorter = workers.get('order.worker.ts'), grow = workers.get('far.worker.ts')
  const { trees, survey } = sorter.sent.shift()
  const choose = branchSurvey(trees, survey)
  const face = z => forest.update(0, 0, 0, { ...gaze, z }, eye.cone)
  let flag = 0, arrival
  scene.getFrameId = () => 47
  engine.updateTextureData = (texture, data, x, y) => {
    if (texture === tex.get('plots') && x === 0 && y === 0) flag = data[1]
    if (texture === tex.get('roots') && y === 2) arrival = data[2]
  }
  face(1)
  const obsolete = sorter.sent.shift().eye
  face(-1)
  sorter.onmessage({ data: choose(obsolete) })
  assert.ok(!grow.sent.some(r => r.trees.length), 'no branch jobs from the stale heading')
  face(1)
  sorter.onmessage({ data: choose(sorter.sent.shift().eye) })
  const current = sorter.sent.shift().eye
  sorter.onmessage({ data: choose(current) })
  const [{ id, tree }] = grow.sent.find(r => r.trees.length).trees
  assert.equal(flag, 0)
  grow.onmessage({ data: { ids: [id], grown: [pack(tree, 4101)], ms: 0 } })
  face(1)
  assert.equal(arrival, 47)
  assert.equal(flag, 3)
  assert.equal(forest.stats.triangles, 80)
  const near = () => forest.update(0, 0, 195, gaze, eye.cone)
  near()
  const merged = forest.stats.triangles
  assert.equal(merged, 2 * sprayQuads(67, grain()))
  const originalLens = seen()
  try {
    // At 150 m this root lies in a mixed ring. It can share the shortest
    // mesh at the wide lens, but cannot stay there on a stationary zoom.
    const middle = () => forest.update(0, 0, 120, gaze, eye.cone)
    look(.82, 720)
    middle()
    assert.equal(forest.stats.triangles, 2 * quadsFrom(193))
    // A zoom without movement must restore the full branch prefix.
    look(.03, 1080)
    middle()
    assert.equal(forest.stats.triangles, 2 * sprayQuads(142, grain()))
    assert.ok(forest.stats.triangles > 2 * quadsFrom(193))
    near()
    assert.ok(forest.stats.triangles > 2 * merged)
    assert.equal(flag, 3)
  } finally { adopt(originalLens) }
  near()
  assert.equal(forest.stats.triangles, merged)
  face(-1)
  assert.equal(flag, 0)
  face(1)
  assert.equal(flag, 3)
  forest.hide([id])
  face(1)
  assert.equal(flag, 0)
})
