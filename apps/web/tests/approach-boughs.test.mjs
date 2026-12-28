import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { branchEnd, branchLead, branchSurvey } from '../src/sandbox/genesis/branchSurvey.ts'
import { passage } from '../src/sandbox/genesis/order.ts'
import { pack, levels, sides } from '../src/sandbox/genesis/far.ts'
import { bodyRoom, tile } from '../src/sandbox/genesis/farview.ts'

const edges = Float64Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1])
const eye = { x: 0, y: 0, z: 0, gaze: { x: 0, y: 0, z: 1 }, cone: 0.8, pixel: 2 * Math.tan(0.73 / 2) / 720, edges }

test('a continuing flight prepares six frames of boughs, never extrapolating through a cut', () => {
  const forward = z => branchLead(eye, passage(eye, { ...eye, z: -z }))
  assert.deepEqual(forward(535 / 30), { x: 0, y: 0, z: 107 })
  assert.deepEqual(forward(-535 / 30), { x: 0, y: 0, z: -107 })
  assert.equal(forward(141).z, 136)
  assert.equal(forward(0), undefined)
  assert.equal(forward(2000), undefined)
  assert.equal(branchLead(eye, passage(eye, { ...eye, z: -20, edges: edges.map(x => -x) })), undefined)
})

test('real boughs within the view lead the approach and the offscreen rim', () => {
  const end = branchEnd(17, eye.pixel)
  assert.ok(end > 700 && end < 800)
  // The future tree is beyond the current range. An equally real, closer
  // tree behind the camera would normally take the other branch slot.
  const roots = Float32Array.of(0, 0, 680, 17, 0, 0, end + 90, 17, 0, 0, -350, 17)
  const select = branchSurvey(roots, {
    stands: [
      { start: 0, end: 2, x: 0, z: 720, yMin: 0, yMax: 17 },
      { start: 2, end: 3, x: 0, z: -350, yMin: 0, yMax: 17 },
    ],
    kind: Uint8Array.of(1, 1, 1), limbs: 2, bodies: 3,
  })
  const walking = select(eye)
  assert.deepEqual([...walking.ids], [0, 65536])
  const flight = select(eye, { x: 0, y: 0, z: 107 })
  assert.deepEqual([...flight.ids], [0, 1, 65536])
  assert.equal(flight.branches, 2)
  assert.deepEqual(select(eye), walking, 'a stationary request must forget earlier motion')
})

test('atlas recycling keeps both wrapped edges and never consumes a newly protected slot', async t => {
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
  engine.createRawTexture2DArray = (data, w, h, layers, ...options) => engine.createRawTexture(data, w, h, ...options)
  const original = globalThis.Worker, jobs = new Map()
  globalThis.Worker = class {
    queue = []
    constructor(url) { jobs.set(url.pathname.split('/').at(-1), this) }
    postMessage(job) { if (job.trees?.length) this.queue.push(job) }
    terminate() {}
  }
  const plants = new Float32Array((bodyRoom + 200) * 8)
  const textures = new Map()
  const mat = { setTexture(name, tex) { textures.set(name, tex.getInternalTexture()); return this } }
  const stand = { x: 0, z: 0, yMin: 0, yMax: 17, trees: plants }
  const forest = woods(scene, [stand], new Mesh('Canopy', scene), mat, () => mat, 4101)
  t.after(() => {
    forest.dispose()
    scene.dispose()
    engine.dispose()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const tree = pack({ species: 1, x: 0, z: 121, height: 17, seed: .18 }, 4101)
  let first, x = 0
  const filled = []
  engine.updateTextureData = (texture, bytes, x, y, width, height) => {
    if (texture !== textures.get('bodies')) return
    assert.equal(width % tile.wide, 0)
    assert.equal(height, tile.high)
    assert.equal(bytes.byteLength, width * height * 2)
    assert.ok(x + width <= tile.wide * tile.across)
    if (!first) {
      first = new Uint8Array(tile.wide * tile.high * 2)
      for (let j = 0; j < height; j++) first.set(bytes.subarray(j * width * 2, (j * width + tile.wide) * 2), j * tile.wide * 2)
    }
    for (let i = 0; i < width; i += tile.wide) filled.push((x + i) / tile.wide + (y / tile.high) * tile.across)
  }
  const order = jobs.get('order.worker.ts'), grow = jobs.get('far.worker.ts')
  function survey(ids) {
    filled.length = 0
    forest.update(x += 70, 0, 0, eye.gaze, eye.cone)
    order.onmessage({ data: { ids: Uint32Array.from(ids), branches: 0 } })
    while (grow.queue.length) {
      const { trees } = grow.queue.shift()
      grow.onmessage({ data: { ids: trees.map(o => o.id), grown: trees.map(() => tree), ms: 0 } })
    }
    order.onmessage({ data: new Float32Array() })
  }
  const run = (start, length) => Array.from({ length }, (_, i) => start + i)
  survey(run(0, 4096))
  survey(run(4096, bodyRoom - 4096))
  assert.equal(forest.stats.bodies, bodyRoom)
  for (let l = 0; l < levels; l++) for (let a = 0; a < tile.wide; a++) {
    const to = (l * tile.wide + a) * 2, from = (l * sides + ((a + sides - 1) % sides)) * 2
    assert.deepEqual(first.slice(to, to + 2), tree.body.slice(from, from + 2))
  }
  survey([0, 3, ...run(bodyRoom, 48)])
  assert.deepEqual(filled, [1, 2, ...run(4, 46)])
  survey([50, 52, ...run(bodyRoom + 48, 48)])
  assert.deepEqual(filled, [51, ...run(53, 47)])
})
