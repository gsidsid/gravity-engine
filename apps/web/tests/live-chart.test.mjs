import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { receiving, stands } from '../src/sandbox/berths/operations.ts'
import { wooded } from '../src/sandbox/land/groundwork.ts'
import { globe, goTo } from '../src/sandbox/simulation/body.ts'
import { ports } from '../src/sandbox/simulation/home.ts'
import { directionOn, offsetOn, reseat } from '../src/sandbox/simulation/stations.ts'
import { emptySeat, seating } from '../src/sandbox/simulation/survey.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'

// Use the real chart selection, visibility scheduler, transform tree, gate
// controller and surface lifetime. Replace workers and large GPU builders at
// their module boundaries so a test frame can hold a survey or a terminal.
const standIns = new Set([
  './weather', './fallout', './terminal', './city', '../port/distant',
  '../land', '../land/reading', '../ocean', '../ocean/liquids', '../ocean/inView',
  '../light/substance', '../light/pipeline', '../light/creep', '../light/dust',
])
function install() {
  return registerHooks({
    resolve(name, context, next) {
      const parent = context.parentURL
      if (parent?.includes('/src/sandbox/')) {
        if ((parent.endsWith('/view/surface.ts') || parent.endsWith('/view/reveal.ts')) && standIns.has(name))
          return { shortCircuit: true, url: import.meta.url }
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (/^\.\.?\//.test(name) && !/\.(ts|json|js)$/.test(name)) name += '.ts'
      }
      return next(name, context)
    },
    load(url, context, next) {
      if (url.endsWith('/view/surface.ts')) {
        const source = 'import.meta.env = {DEV: false}\n' + readFileSync(new URL(url), 'utf8')
        return { shortCircuit: true, format: 'module-typescript', source }
      }
      return next(url, context)
    },
  })
}

const noop = () => {}
export const substances = noop, substancesReady = () => true, pipelineOf = noop,
  reading = noop, highest_m = 0, liftsSand = 0, liftsSnow = noop, stir = noop,
  toneOf = () => [.5, .5, .5], seas = {}, inClimate = noop, shoreline = noop, createOcean = noop,
  primeElevations = noop, portHalfExtents = () => [2000, 2000], valleyAir = noop, createFallout = noop

let nextLand, terminalHeld, web
const equipment = new Map()
function track(name) {
  assert(!equipment.has(name), 'duplicate ' + name)
  const device = {
    update(...args) { device.last = args },
    dispose() { assert(equipment.delete(name), 'double disposal of ' + name) },
  }
  equipment.set(name, device)
  return device
}
export function createLand(scene, data, ask, rubble, digs, gravel, work, settlement) {
  assert.equal(work.paint.wooded, wooded(data.theme), 'reused a different surface material')
  const root = new TransformNode('Ground', scene)
  if (data.site) settlement.guide ??= track('guide')
  nextLand = {
    data, root, tiles: { shown: 20, focused: false, settled: true, covered: true },
    plants: [], *plant() {}, unveil: noop, follow: noop, update: noop, fell: noop, receiveRocks: noop,
    warm(observer) { this.warmed = observer.clone() },
    dispose() { root.dispose() },
  }
  return nextLand
}
export function nearbyPort(parent) {
  new TransformNode('Distant city', parent.getScene()).parent = parent
}
export function distantPort(scene) {
  const root = new TransformNode('Preview', scene)
  return { root, survey: noop, stands: true, retire: noop, retireField: () => true,
    *releaseCity() {}, dispose() { root.dispose() } }
}
export function* buildDistricts(scene, world, districts, land, parent) {
  // A lit triangle exercises the real hidden, visible and retired ray scene.
  const roof = new TransformNode('Roof', scene)
  roof.parent = parent
  roof.getVerticesData = () => [0, 0, 0, 1, 0, 0, 0, 0, 1]
  roof.getIndices = () => [0, 1, 2]
  const matrix = Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)
  web.fix(roof, matrix, (i, index, coat) => { coat.r = coat.g = coat.b = coat.glow = 1 })
  return track('districts')
}
export function* createCopper(scene, parent) {
  while (terminalHeld) yield 'wait'
  const root = new TransformNode('Terminal', scene)
  root.parent = parent
  return Object.assign(track('terminal'), { root, receiving: receiving('badlands'), routes: ['road'] })
}
export const createStreetscape = () => track('streets'), signalOptics = () => track('warning'),
  extraction = () => track('scrub'), approachLights = () => track('approach')
export function* airTraffic(scene, parent, theme, routes) { return Object.assign(track('traffic'), { routes }) }
export function* regionalTransit() { return track('transit') }
export function* neighbourhoods() { return track('city') }

const copper = ports.find(p => p.layout === 'badlands')
// A small, flat survey with one real cargo route. The production crew still
// has to assemble all the bands, select materials and plan the flights.
const plan = {
  version: 2, base: 180, roads: [], central: [[500, 0, 50, 50, 50]],
  districts: [{ x: 2000, z: 0, base: 180, halfX: 100, halfZ: 100,
    kind: 'cargo', seed: 9, blocks: [[2000, 0, 50, 50, 50]] }],
  stationBoxes: [[100, 500, 50, 50, 180, 20, 1, 0]],
}
const workers = new Set()
class Landscape {
  constructor() { workers.add(this) }
  terminate() { workers.delete(this) }
  postMessage({ kind, world, part, tile, to, from, end, strip }) {
    const reply = { kind }
    const axis = Float64Array.of(-131072, 131072)
    switch (kind) {
      case 'retire': return this.terminate()
      case 'terrain':
        reply.part = part
        reply.data = { east: axis, south: axis, vertices: [], biomes: [], soils: [],
          waves: [], sea: 0, wind: [1, 0], site: world.port && !part ? plan : undefined }
        break
      case 'seat':
        Object.assign(reply, { from, strip }, emptySeat((end - from) * (strip?.[1] ?? seating.rows)))
        break
      case 'paint': reply.paint = { wooded: wooded(world.theme) }; break
      case 'tile': Object.assign(reply, { tile, to, data: {} }); break
      case 'ground': Object.assign(reply, { geometry: {}, nearby: world.town ? plan : undefined }); break
      case 'rocks': reply.rocks = []; break
      default: assert.fail('unexpected request ' + kind)
    }
    queueMicrotask(() => this.onmessage({ data: reply }))
  }
}

async function flight(t) {
  nextLand = undefined
  terminalHeld = false
  const hooks = install()
  const worker = globalThis.Worker
  globalThis.Worker = Landscape
  t.after(() => { hooks.deregister(); globalThis.Worker = worker })
  const { createSurface } = await import('../src/sandbox/view/surface.ts')
  const { openWeb } = await import('../src/sandbox/light/web.ts')
  const engine = new NullEngine(), scene = new Scene(engine)
  web = openWeb(scene)
  const renderer = createSurface(scene, { fov: .8 }, assert.fail)
  t.after(() => { renderer.dispose(); scene.dispose(); engine.dispose(); goTo() })
  let setup = { mission: 'entry', globe: true }
  goTo(setup)
  function fly(east, south = 0, altitude_m = 1000, climb = 0) {
    const up = directionOn(copper.place, east, south)
    const position_m = up.map(x => x * (globe.radius_m + altitude_m))
    const [x, y] = position_m, w = globe.spin_rad_s
    const velocity_m_s = [-y * w, x * w, 0].map((v, i) => v + climb * up[i])
    const state = { time_s: 0, position_m, velocity_m_s }
    setup = reseat(setup, state, altitude_m, altitude_m - plan.base)
    const environment = { offset_m: offsetOn(setup.place, state), relative_air_m_s: [0, 0, 0],
      wind_m_s: [0, 0, 0], temperature_k: 290, cloud: 0, visibility_m: 80000, precipitation: 0 }
    return { setup, craft: { state, altitude_m }, pose: { attitude_xyzw: [0, 0, 0, 1] },
      air: { environment, ground_m: plan.base } }
  }
  return { renderer, scene, fly }
}

test('carry live ground into Copper, operate its bay and release the whole city on exit or interruption', async t => {
  const { renderer, scene, fly } = await flight(t)
  let sample = fly(132000), frame, time = 0
  assert(worldFor(sample.setup).town)
  const surface = renderer.set(sample)
  await setImmediate()
  nextLand.tiles.focused = true
  async function draw() {
    await setImmediate()
    assert.equal(renderer.set(sample), surface, 'a live chart transition restarted the renderer')
    frame = surface.update(sample, time += .04, Vector3.Up(), 1, true, 1200, 0, .04, Vector3.Zero(), 0)
    assert(frame.ground?.isEnabled(), 'lost visible ground')
    web.update(Infinity)
    scene.onAfterRenderObservable.notifyObservers(scene)
  }
  async function until(ready) {
    for (let n = 0; n < 60; n++) {
      await draw()
      if (ready()) return
    }
    assert.fail('stalled on ' + JSON.stringify(surface.world))
  }
  async function transfer(...position) {
    const old = frame.ground
    sample = fly(...position)
    await draw()
    await setImmediate()
    const fresh = nextLand
    assert.notEqual(fresh.root, old, 'missing survey request')
    for (let n = 0; n < 3; n++) {
      await draw()
      assert.equal(frame.ground, old)
      assert(old.isEnabled() && !fresh.root.isEnabled())
      // A second chart can have a completely different origin. City
      // visibility must use the same camera as its visible street grid.
      const city = equipment.get('city')?.last?.[1]
      if (city) {
        const [x, , z] = equipment.get('streets').last[1]
        assert(Math.hypot(city.x - x, city.z - z) < .001, 'city observer used a hidden chart')
      }
    }
    fresh.tiles.focused = true
    await until(() => frame.ground === fresh.root)
    assert(old.isDisposed())
  }

  await until(() => frame.whole)
  // Turn back through the outer threshold before the port survey has
  // enough visible tiles. A late reply must never take over the screen.
  const first = frame.ground
  sample = fly(116000)
  await draw()
  await setImmediate()
  const aborted = nextLand.root
  assert(equipment.has('guide') && !aborted.isEnabled())
  sample = fly(132000)
  await draw()
  assert(frame.ground === first && aborted.isDisposed())
  assert.deepEqual([...equipment.keys()], [])

  await transfer(116000)
  assert(surface.world.port)
  await until(() => frame.litPort && equipment.get('city')?.last)
  const terminal = equipment.get('terminal')
  assert(web.hasStatic && web.triangles === 1)
  assert.equal(terminal.receiving.progress, 0)
  const bay = stands('badlands').find(s => s.type === 'bay')
  await transfer(bay.x, bay.z, 220)
  assert(terminal.root.isEnabled() && terminal.root.metadata.doorCycle > 0)
  assert.equal(terminal.receiving.signal.bay.id, bay.id)
  assert.deepEqual(surface.fleet.routes, ['road'])
  assert.equal(surface.fleet.flights[0].fleet, 'lighter')
  for (const name of ['warning', 'scrub', 'approach', 'traffic', 'terminal', 'districts', 'streets', 'transit', 'city'])
    assert(equipment.get(name)?.last, name)

  await transfer(126500)
  assert(surface.world.town && !surface.world.port && terminal.root.isEnabled())
  assert.equal(surface.fleet, undefined)
  await transfer(142000)
  await transfer(158000)
  assert(!surface.world.town && !surface.world.port)
  assert(terminal.root.isDisposed())
  assert(!web.hasStatic && web.triangles === 0)
  assert.deepEqual([...equipment.keys()], [])
  assert.deepEqual(scene.transformNodes.map(n => n.name), ['Ground'])

  // Leave again between completion of the districts and the first
  // terminal hardware. No completed resource may depend on a later yield.
  await transfer(140000)
  terminalHeld = true
  await transfer(116000)
  await until(() => equipment.has('districts'))
  assert(!equipment.has('terminal') && !web.hasStatic)
  renderer.dispose()
  assert.deepEqual([...equipment.keys()], [])
  assert.equal(scene.transformNodes.length, 0)
  assert.equal(workers.size, 0)
})

test('re-entry warms the landing chart while the globe still hides the old, distant terrain', async t => {
  const { renderer, scene, fly } = await flight(t)
  const orbit = fly(188000, 0, 125000)
  assert.equal(renderer.set({ ...orbit, setup: { ...orbit.setup, start: 'orbit' }, air: undefined }), undefined)
  assert.equal(workers.size, 0)
  async function over(sample) {
    const surface = renderer.set(sample)
    await setImmediate()
    const frame = surface.update(sample, 0, Vector3.Up(), 0, false, 1200, 0, .04, Vector3.Zero(), 0)
    assert.equal(frame.ground, undefined)
    scene.onAfterRenderObservable.notifyObservers(scene)
    return frame
  }
  const initial = fly(188000, 0, 119000, -2000)
  assert(!worldFor(initial.setup).port)
  for (let n = 0; !(await over(initial)).whole; n++) assert(n < 60)
  const old = nextLand
  // The craft has crossed more than the old 30 km chart radius. At 2 km/s
  // down the new tiles are needed well before they would become visible.
  const falling = fly(116000, 0, 39000, -2000)
  assert(worldFor(falling.setup).port)
  for (let n = 0; n < 4; n++) await over(falling)
  assert(nextLand !== old && nextLand.data.port, 'destination survey deferred until low flight')
  assert(Math.abs(nextLand.warmed.x - 116000) < .001, 'preparing tiles on the wrong chart')
})
