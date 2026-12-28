import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { branchEnd, branchSurvey, handover } from '../src/sandbox/genesis/branchSurvey.ts'
import { pack } from '../src/sandbox/genesis/far.ts'
import { boughQuads, branchCell, bunchesAt, mayShowWood, quadsFrom } from '../src/sandbox/genesis/farview.ts'
import { falls } from '../src/sandbox/genesis/fall.ts'
import { grown, natives, organs } from '../src/sandbox/genesis/natives.ts'
import { order } from '../src/sandbox/genesis/order.ts'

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

const pixel = 2 * Math.tan(0.73 / 2) / (1080 * (2 / 3))
const gaze = { x: 0, y: 0, z: 1 }
const eye = { x: 0, y: 0, z: 0, gaze, cone: 0.8, pixel }

test('the remaining bough prefix covers all nondegenerate shader quads across the whole view cell', () => {
  for (const [i,s] of natives.entries()) {
    if (s.form !== 'boughs') continue
    for (const dry of [0,.4]) {
      const species = Math.fround(i+dry)
      const broad = species > 2.5 && !(species > grown-.5 && s.leaf===organs.needles)
      assert.equal(mayShowWood(species), broad || falls[i])
    }
  }
  // The branch shader snaps only Y. A level view is the shortest
  // possible distance even if terrain, altitude and lens all change.
  const edge = branchCell / Math.sqrt(2)
  for (let i=0;i<4000;i++){
    const horizontal=i/16
    for (const lean of [-edge,0,edge]) for(const rise of [0,7,50]) {
      const d=Math.fround(Math.hypot(horizontal+lean,rise))
      const sprays=Math.ceil(Math.max(36,Math.fround(340*Math.min(1,Math.fround((44/d)**1.6)))))
      for(const broad of [false,true]) {
        const need=4+sprays+(broad&&d<130?40:0)
        const got=boughQuads(384,horizontal**2,broad?horizontal**2:Infinity)
        assert.ok(got>=need&&got<=384)
        assert.equal(boughQuads(80,horizontal**2,broad?horizontal**2:Infinity),Math.min(80,got))
      }
    }
  }
  // A nearby evergreen and a slightly more distant bare tree share a draw.
  assert.equal(boughQuads(384,20**2,90**2),384)
  assert.equal(boughQuads(384,20**2,220**2),344)
})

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
  list.set([0, 0, 270, 16, 0, 0, 0.37, 1])
  const stand = { x: 0, yMin: 0, yMax: 16, z: 192, trees: list }
  const forest = woods(scene, [stand], new Mesh('Canopy', scene), material, () => material, 4101)
  t.after(() => {
    forest.dispose()
    scene.dispose()
    engine.dispose()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const sorter = workers.get('order.worker.ts'), grow = workers.get('far.worker.ts')
  const { trees, survey, far } = sorter.sent.shift()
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
  sorter.onmessage({ data: order(trees, obsolete, far) })
  face(1)
  sorter.onmessage({ data: order(trees, sorter.sent.shift().eye, far) })
  const current = sorter.sent.shift().eye
  sorter.onmessage({ data: choose(current) })
  sorter.onmessage({ data: order(trees, current, far) })
  const [{ id, tree }] = grow.sent.find(r => r.trees.length).trees
  assert.equal(flag, 0)
  grow.onmessage({ data: { ids: [id], grown: [pack(tree, 4101)], ms: 0 } })
  face(1)
  assert.equal(arrival, 47)
  assert.equal(flag, 3)
  assert.equal(forest.stats.triangles, 80)
  // The same occupied slot and distance ring must grow back on approach.
  const triangles = (z, cone = .8) => {
    forest.update(0, 0, z, gaze, cone)
    assert.equal(forest.stats.branchDraws, 1)
    const shown = forest.meshes.filter(m=>m.isEnabled())
    assert.equal(shown.length,1)
    assert.equal(shown[0].subMeshes[0].indexCount/3,forest.stats.triangles)
    return forest.stats.triangles
  }
  const fewer = triangles(135)
  const full = forest.stats.untrimmedTriangles
  assert.ok(fewer < full)
  assert.equal(triangles(137.4,.48),fewer)
  assert.ok(triangles(160,.95)>fewer)
  assert.equal(forest.stats.untrimmedTriangles,full)
  assert.equal(triangles(135),fewer)
  assert.equal(triangles(0),80)
  face(-1)
  assert.equal(flag, 0)
  face(1)
  assert.equal(flag, 3)
  forest.hide([id])
  face(1)
  assert.equal(flag, 0)
})
