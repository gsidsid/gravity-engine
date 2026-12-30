import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { goTo } from '../src/sandbox/simulation/body.ts'
import { keepRoads, roadSite } from '../src/sandbox/simulation/roadPlan.ts'
import { siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'
import { seating } from '../src/sandbox/simulation/survey.ts'
import { crew } from '../src/sandbox/view/crew.ts'
import { cityCells, cityOutline } from '../src/sandbox/view/cityOutline.ts'
import { surveyDevice } from './district-fixture.mjs'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/light/pipeline.ts'))
      return { format: 'module', shortCircuit: true, source: 'export const pipelineOf = scene => scene' }
    return next(url, context)
  },
})
const { nearbyPort, distantPort } = await import('../src/sandbox/port/distant.ts')
hooks.deregister()

const world = worldFor({ mission: 'snowport', ...siteFor('snowport') })
// At the exact port coordinates an arrival now owns the solid city itself.
// Exercise the adjoining town chart with a genuine neighbouring station.
const adjacent = ([lat,lon]) => [lat+500_000,lon]
const town = worldFor({ mission: 'entry', globe: true, place: adjacent(world.place) })
assert(town.town && !town.port)
const plan = {
  version: 2, central: [], districts: [], roads: [], base: 180,
  capital: {
    basins: [], quays: [], walks: [],
    wards: [120, 11750, 35400, 92400].map((z, i) => [80, z, 150, 100, 190, 90, 1, 0, i, 1, 0, 0]),
    houses: Array.from({length: 4}, () => [14, 2, 15, 10, 12, 0, 0, 0]),
  },
}

test('all addresses in the port province belong to exactly one independently uploadable cell', () => {
  const cells = cityCells(plan.capital).next().value
  const locations = []
  for (const cell of cells) {
    const [houses, deck] = [...cityOutline(plan.capital, plan.base, world.theme, cell.wards)].filter(Boolean)
    assert.equal(houses.instances.length, deck.instances.length)
    assert.equal(houses.instances[5], 10)
    assert.equal(deck.instances[5], -80)
    assert(Math.hypot(houses.instances[4]-cell.x, houses.instances[6]-cell.z) <= cell.radius)
    locations.push(houses.instances[6])
  }
  assert.deepEqual(locations, [122, 11752, 35402, 92402])
})

async function survey(t) {
  goTo(world)
  const engine = new NullEngine({ renderWidth: 1920, renderHeight: 1080 })
  const scene = new Scene(engine)
  const { draw, buffers, whole } = await surveyDevice(t, scene)
  const camera = new FreeCamera('survey', new Vector3(0, 2000, 0), scene)
  camera.maxZ = 100000
  camera.fov = .9
  t.mock.method(Mesh.prototype, 'isReady', () => true)
  t.mock.method(engine, 'getDeltaTime', () => 40)
  t.after(() => { scene.dispose(); engine.dispose() })
  function fly(n = 35) {
    for (let i = 0; i < n; i++) {
      scene.onBeforeRenderObservable.notifyObservers(scene)
      scene.onAfterRenderObservable.notifyObservers(scene)
    }
  }
  function roofs() {
    return draw().rows.filter(r => r.count === 72)
  }
  function positions() {
    return roofs().map(r => r.record[6]).sort((a,b) => a-b)
  }
  return { scene, camera, fly, roofs, positions, draw, buffers, whole }
}

test('approach and adjacent charts expose the same roofs, bring the outskirts forward, and evict departed cells', async t => {
  const { scene, fly, positions, draw, buffers, whole } = await survey(t)
  const worker = globalThis.Worker
  globalThis.Worker = class { postMessage() {} terminate() {} }
  t.after(() => { globalThis.Worker = worker })
  const arrival = distantPort(scene, world)
  arrival.survey(plan)
  fly()
  assert.deepEqual(positions(), [122, 11752, 35402])
  assert.deepEqual(draw().draws.map(d => [d.count, d.instances]), [[72, 3], [36, 3]])
  assert.equal(buffers.filter(b => b.label === 'District placements').length, 2)
  const near = whole.slice()
  near[10] = .0001
  assert.deepEqual(draw(near).rows.filter(r => r.count === 72).map(r => r.record[6]), [122])
  assert.deepEqual(positions(), [122, 11752, 35402])
  arrival.dispose()
  assert.deepEqual(positions(), [])
  const ground = new TransformNode('approach', scene)
  nearbyPort(ground, { world, x: 0, z: 0, sin: 0, cos: 1 }, plan)
  fly()
  assert.deepEqual(positions(), [122, 11752, 35402])
  ground.position.z = -90500
  fly()
  assert.deepEqual(positions(), [92402])
  ground.dispose()
  assert.deepEqual(positions(), [])
  assert(buffers.every(b => b.destroyed))
})

test('overlapping chart replacements keep the city and its active pixel coverage on one set of buffers', async t => {
  const { scene, fly, roofs } = await survey(t)
  const first = new TransformNode('first', scene)
  const next = new TransformNode('next', scene)
  next.setEnabled(false)
  first.position.y = -7250
  next.position.set(450, -7250, -355)
  const site = { world, x: 300, z: 200, sin: 0, cos: 1 }
  nearbyPort(first, site, plan)
  fly()
  const rows = roofs()
  assert.equal(rows.length, 3)
  const anchor = scene.getTransformNodeByName('Port • neighboring districts')
  const seen = []
  for (let i=0; i<20; i++) {
    seen.push(roofs()[0].upper)
    fly(1)
  }
  assert.equal(seen[0], 0)
  assert.equal(seen.at(-1), 1)
  assert(seen.every((n,i) => !i || (seen[i-1]<=n && n-seen[i-1]<.15)))
  nearbyPort(next, { ...site, x: -150, z: 555 }, structuredClone(plan))
  const same = () => assert.deepEqual(roofs().map(r=>r.id), rows.map(r=>r.id))
  fly()
  same()
  next.setEnabled(true)
  first.dispose()
  fly()
  same()
  assert.deepEqual(anchor.position.asArray(), [300, plan.base-7250, 200])
  assert.deepEqual(roofs()[0].world.slice(12,15), [300, plan.base-7250, 200])
  assert.equal(roofs()[0].upper, 1)
  next.dispose()
  assert(anchor.isDisposed())
  assert(rows.every(r => r.page.destroyed))
})

test('a paved neighbour reuses the decoded plan, while only the small perimeter travels to workers', async t => {
  const old = globalThis.Worker
  const messages = [], views = []
  globalThis.Worker = class {
    postMessage(task) {
      messages.push(task)
      let reply
      if (task.kind === 'terrain')
        reply = { kind: task.kind, part: task.part, data: {east: new Float64Array(2),
          vertices: new Float32Array(), biomes: new Float32Array(), soils: new Uint8Array()} }
      if (task.kind === 'seat')
        reply = { kind: task.kind, from: task.from, heights: new Float32Array((task.end-task.from)*seating.rows), cover: new Uint8Array() }
      if (task.kind === 'ground') reply = { kind: task.kind, geometry: {} }
      if (task.kind === 'paint') reply = { kind: task.kind, paint: {} }
      if (task.kind === 'tile') reply = { kind: task.kind, tile: task.tile, data: {} }
      if (reply) queueMicrotask(() => this.onmessage({data: reply}))
    }
    terminate() {}
  }
  keepRoads({ world: roadSite(town), terrain: 'cuts', site: JSON.stringify(plan), numbers: Float64Array.of(1) })
  const workers = crew(town, result => { if (result.kind==='terrain') views.push(result.data) }, assert.fail)
  t.after(() => { workers.dispose(); globalThis.Worker=old })
  const step = () => new Promise(done => setImmediate(done))
  await step()
  workers.move([13000,0], town)
  await step()
  const different = worldFor({ mission: 'entry', globe: true, place: adjacent(siteFor('dustport').place) })
  workers.move([0,0], different)
  await step()
  assert.equal(views.length, 3)
  assert.deepEqual(views[0].nearby.capital.houses, plan.capital.houses)
  assert.equal(views[1].nearby, views[0].nearby)
  assert.equal(views[2].nearby, undefined)
  const jobs = messages.filter(q => q.kind==='roads')
  assert(jobs.length >= 3)
  for (const job of jobs) {
    const sent = JSON.parse(job.blocks)
    assert.deepEqual(sent.capital.houses, [])
    assert(sent.capital.wards.every(w => !w[9]))
  }
  assert(messages.filter(q => q.kind==='ground').every(q => !q.data.nearby))
})
