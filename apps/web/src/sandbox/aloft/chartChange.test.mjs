import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import test from 'node:test'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js'
import {Scene} from '@babylonjs/core/scene.js'
import {goTo, RADIUS} from '../simulation/body.ts'
import {chartChange} from './chartChange.ts'

test('only charts shown to the pilot are retained, and only one at a time', () => {
  const change = chartChange()
  let disposed = 0
  const map = () => ({dispose() { disposed++ }})
  assert.ok(change.retire(map(), map()))
  assert.equal(disposed, 2)
  change.shown()
  assert.ok(change.retire(map(), map()))
  assert.equal(change.retire(map(), map()), false)
  change.update(35)
  assert.equal(change.share, 0)
  for (let i = 1; i <= 36; i++) {
    change.update(35 + i / 60)
    assert.ok(Math.abs(change.share - i / 36) < 1e-10)
  }
  change.update(36)
  assert.equal(change.prior, undefined)
  change.shown()
  assert.ok(change.retire(map(), map()))
  change.clear()
  change.clear()
  assert.equal(disposed, 6)
  assert.equal(change.share, 1)
})

async function globeFixture(t) {
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.includes('/src/sandbox/')) {
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
      }
      return next(name, context)
    },
  })
  const {createGlobe} = await import('./globe.ts').finally(() => hooks.deregister())
  goTo({globe:true})
  const engine = new NullEngine(), scene = new Scene(engine)
  // NullEngine lacks raw array uploads. No tile is visible at this sample pitch.
  const raw = engine.createRawTexture.bind(engine)
  engine.createRawTexture = (...args) => Object.assign(raw(...args), {isReady:true})
  engine.createRawTexture2DArray = (data, w, h, layers, ...rest) => engine.createRawTexture(data, w, h, ...rest)
  engine.updateRawTexture2DArray = () => {}
  const jobs = [], previous = globalThis.Worker
  t.mock.getter(navigator, 'hardwareConcurrency', () => 12)
  globalThis.Worker = class {
    postMessage(ask) { jobs.push({ask, worker:this}) }
    terminate() {}
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
    scene.dispose()
    engine.dispose()
  })
  const effect = {
    setTexture(k, v) { this[k] = v; return this },
    setFloat(k, v) { this[k] = v; return this },
    setArray3() { return this }, setArray4() { return this }, setFloat3() { return this },
  }
  const sky = new Set(), ground = new Set()
  const globe = createGlobe(scene, effect)
  const update = (now, seed = 2026, height = .1, prime = false, day = 0) => globe.update({
    flight:{theme:'meadow', seed, day, port:false, globe:true},
    frame:[[0,1,0],[1,0,0],[0,0,-1]], below:[1,0,0], look:[-1,0,0],
    height, pixel:.04, seconds:0, now, prime,
  })
  function reply() {
    const {ask, worker} = jobs.shift()
    assert.notEqual(ask.kind, 'tile')
    if (ask.kind === 'sky') sky.add(ask.from)
    if (ask.width === 256 && ask.world.seed === 2026 && !ask.world.day) {
      for (let y = ask.from; y < ask.end; y++) ground.add(y)
    }
    const pixels = new Uint8Array(ask.width * (ask.end - ask.from) * (ask.kind === 'sky' ? 4 : 12))
    worker.onmessage({data:{ask, pixels}})
  }
  function check(width, prior, share) {
    const ray = {...effect}
    globe.lend(ray)
    globe.lend(effect, true)
    assert.equal(ray.chartMix, share)
    assert.equal(effect.chartMix, share)
    assert.equal(ray.priorRelief, effect.priorRelief)
    assert.equal(ray.baseRelief, effect.baseRelief)
    // No corner of the rolling detail window can contribute at this pitch.
    assert.equal(ray.tileRelief.getSize().width, 1)
    assert.equal(effect.tileColour.getSize().width, 1)
    assert.equal(effect.priorColour.getSize().width, prior)
    assert.equal(effect.priorRelief.getSize().width, prior)
    assert.equal(effect.baseColour.getSize().width, width)
    assert.equal(effect.baseRelief.getSize().width, width)
    assert.equal(globe.available, true)
  }
  return { globe, scene, update, jobs, reply, check, sky, ground }
}

test('a brief chase zoom bounds seasonal work and orbit can publish a preview before the full chart', async t => {
  const {globe, scene, update, jobs, reply, check} = await globeFixture(t)
  // Chase brushes the horizon and immediately reverses. Bound the
  // unavoidable remainder and let the current strip finish exactly once.
  update(0, 2026, 4100 / RADIUS, false, 39)
  assert.equal(jobs.length, 1)
  assert.equal(jobs[0].ask.kind, 'whole')
  assert.equal(jobs[0].ask.width, 96)
  assert.equal(jobs[0].ask.world.day, 39)
  assert.equal(jobs[0].ask.end - jobs[0].ask.from, 16)
  update(.0001, 2026, 200 / RADIUS, false, 39)
  reply()
  assert.equal(jobs.length, 0)
  // A deliberate orbit request is held at the distant stop until the
  // chart arrives. It must be able to use the full crew even below it.
  update(.0002, 2026, 200 / RADIUS, true, 39)
  assert.equal(jobs.length, 2)
  reply()
  assert.equal(globe.available, false)
  reply()
  check(96, 96, 1)
  update(.0003, 2026, .1, true, 39)
  assert.equal(new Set(jobs.map(j => j.worker)).size, 6)
  while (jobs.some(j => j.ask.width === 256)) {
    jobs.sort((a,b) => a.ask.width - b.ask.width)
    reply()
  }
  check(256, 96, 0)
  while (jobs.length) reply()
  update(.1, 2027)
  assert.equal(globe.available, false)
  assert.equal(jobs[0].ask.width, 96)
  assert.equal(jobs[0].ask.world.seed, 2027)
  globe.dispose()
  assert.equal(scene.textures.length, 0)
})

test('a fast final survey waits for the incoming chart and both ray passes use the same heights', async t => {
  const {globe, scene, update, jobs, reply, check, sky, ground} = await globeFixture(t)
  update(0)
  // Return before the first callbacks. Duplicate strips are valid but
  // must not trigger publication before the far side of the map exists.
  update(.001, 2027)
  update(.002)
  assert.equal(globe.available, false)
  while (jobs.some(j => j.ask.width === 256)) {
    jobs.sort((a,b) => a.ask.width - b.ask.width || a.ask.from - b.ask.from)
    reply()
    assert.equal(globe.available, ground.size === 128)
  }
  check(256, 256, 1)
  const initial = scene.textures.length
  while (jobs.length) {
    jobs.sort((a,b) => a.ask.width - b.ask.width || a.ask.from - b.ask.from)
    reply()
  }
  assert.equal(sky.size, 16)
  assert.equal(globe.weather.sky.getSize().width, 512)
  for (let frame = 0; frame < 16; frame++) {
    update(10 + frame / 10)
    check(1024, 256, frame / 16)
    assert.equal(scene.textures.length, initial + 2)
  }
  update(11.6)
  check(2048, 1024, 0)
  assert.equal(scene.textures.length, initial + 2)
  // A world switch in the middle of a transition releases the prior maps.
  update(11.7, 2027)
  assert.equal(globe.available, false)
  assert.equal(scene.textures.length, initial)
  globe.dispose()
  assert.equal(scene.textures.length, 0)
})
