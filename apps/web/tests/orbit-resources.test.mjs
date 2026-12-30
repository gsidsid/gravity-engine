import { strict as assert } from 'node:assert'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { orbitalRest } from '../src/sandbox/aloft/dormant.ts'
import { goTo, RADIUS } from '../src/sandbox/simulation/body.ts'
import { homeSeed } from '../src/sandbox/simulation/home.ts'
import { atlasEdge } from '../src/sandbox/view/handover.ts'

test('only a sustained return under the orbital layer can release the mapping crew', () => {
  const rest = orbitalRest()
  assert.equal(rest(true, 1, 4), false)
  assert.equal(rest(true, 9, 6), false, 'a suspended tab may still be zooming')
  assert.equal(rest(false, 10, 7), false)
  assert.equal(rest(true, 11, 8), false)
  assert.equal(rest(true, 15.99, 420), false)
  assert.equal(rest(true, 16, 421), true)
  assert.equal(rest(false, 16, 422), false, 'zoom requested')
  assert.equal(rest(true, 17, 423), false)
  assert.equal(rest(true, 24, 1), false, 'scene restarted')
  assert.equal(rest(true, 23, 60), false, 'clock restarted')
})

test('a low wait drains orbital replies without discarding the map or losing queued strips', async t => {
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.includes('/src/sandbox/')) {
        if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
        if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
      }
      return next(name, context)
    },
  })
  const { createGlobe } = await import('../src/sandbox/aloft/globe.ts').finally(() => hooks.deregister())
  goTo({ globe: true })
  const engine = new NullEngine(), scene = new Scene(engine)
  const raw = engine.createRawTexture.bind(engine)
  engine.createRawTexture = (...args) => Object.assign(raw(...args), { isReady: true })
  engine.createRawTexture2DArray = (data, w, h, layers, ...rest) => engine.createRawTexture(data, w, h, ...rest)
  engine.updateRawTexture2DArray = () => {}
  const queued = [], active = new Set(), previous = globalThis.Worker
  t.mock.getter(navigator, 'hardwareConcurrency', () => 8)
  globalThis.Worker = class {
    constructor() { active.add(this) }
    postMessage(ask) {
      if (ask.kind === 'whole' && ask.width > 256) {
        assert.ok(ask.end - ask.from <= 8)
        assert.ok(!queued.some(q => q.worker === this), 'no second detailed band')
      }
      queued.push({ ask, worker: this })
    }
    terminate() {
      assert.ok(active.delete(this))
      assert.ok(!queued.some(q => q.worker === this))
    }
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
    scene.dispose()
    engine.dispose()
  })
  const shader = {
    setTexture(k, v) { this[k] = v; return this },
    setFloat() { return this }, setArray3() { return this }, setArray4() { return this },
  }
  const globe = createGlobe(scene, shader)
  const update = (now, height, prime = false, pixel = .04) => globe.update({
    flight: { theme: 'meadow', seed: homeSeed, port: false, globe: true },
    frame: [[0,1,0],[1,0,0],[0,0,-1]], below: [1,0,0], look: [-1,0,0],
    height, pixel, seconds: 0, now, prime,
  })
  function drain(stopAtLand = false) {
    while (queued.length && !(stopAtLand && queued[0].ask.kind === 'whole')) {
      const { ask, worker } = queued.shift()
      assert.ok(active.has(worker))
      assert.notEqual(ask.kind, 'tile')
      const pixels = new Uint8Array(ask.width * (ask.end - ask.from) * (ask.kind === 'sky' ? 4 : 12))
      worker.onmessage({ data: { ask, pixels } })
    }
  }
  update(0, .0001)
  assert.equal(active.size, 0)
  update(2, .1)
  assert.equal(active.size, 5)
  update(3, .0001)
  globe.rest()
  assert.equal(active.size, 5)
  drain()
  assert.equal(globe.available, true)
  const first = shader.baseColour
  assert.equal(first.getSize().width, 256)
  globe.rest()
  globe.rest()
  assert.equal(active.size, 0)
  // A stop at the far end of the chase lens can reach the prefetch
  // band without ever showing the planet. Complete any missing weather,
  // but retain the first map instead of starting the detail survey.
  update(9, (atlasEdge - 100) / RADIUS)
  assert.ok(queued.every(q => q.ask.kind === 'sky'))
  drain()
  update(9.5, (atlasEdge - 100) / RADIUS)
  assert.ok(globe.settled && !queued.length)
  assert.equal(shader.baseColour, first)
  // Only one detailed strip at a time while most of the frame is local,
  // including when a full crew has survived the previous return.
  // As in the high-altitude test below use a coarse projection so the
  // NullEngine needs no detail tile uploads.
  update(10, (atlasEdge + 180) / RADIUS, false, 1.1)
  assert.equal(queued.length, 1)
  assert.equal(queued[0].ask.width, 1024)
  update(11, .1)
  assert.equal(active.size, 5)
  assert.equal(shader.baseColour, first)
  assert.equal(globe.available, true)
  assert.ok(queued.length)
  // Interrupt a second time with only some strips of the next chart
  // in flight. Resume from those replies, without reissuing a row.
  drain(true)
  const started = new Set(queued.filter(q => q.ask.kind === 'whole').map(q => q.ask.from))
  assert.ok(started.size > 0)
  update(12, .0001)
  globe.rest()
  assert.equal(active.size, 5)
  drain()
  globe.rest()
  assert.equal(active.size, 0)
  update(19, .0001, true)
  assert.equal(active.size, 5)
  assert.equal(queued.length, 0, 'repriming starts no work in the old view')
  update(20, .1)
  assert.ok(queued.length)
  assert.ok(queued.every(q => q.ask.kind !== 'whole' || !started.has(q.ask.from)))
  drain()
  assert.equal(globe.weather.sky.getSize().width, 512)
  assert.equal(shader.baseColour.getSize().width, 2048)
  globe.rest()
  assert.equal(active.size, 5)
  globe.dispose()
  assert.equal(active.size, 0)
  assert.equal(scene.textures.length, 0)
})
