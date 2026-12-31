import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Canopy, canopyOf } from '../src/sandbox/light/canopy.ts'
import { stillGround } from '../src/sandbox/light/creep.ts'
import { deposits } from '../src/sandbox/light/matter.ts'
import { Wash } from '../src/sandbox/light/wash.ts'
import { SurveyBudget } from '../src/sandbox/light/survey.ts'
import { climate } from '../src/sandbox/light/climate.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/') || context.parentURL?.includes('/src/gpu/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createFallout } = await import('../src/sandbox/view/fallout.ts')
const { stillSky } = await import('../src/sandbox/light/flakes.ts')
const { SnowSheets } = await import('../src/sandbox/light/snow.ts')
const { Pipeline } = await import('../src/sandbox/light/pipeline.ts').finally(() => hooks.deregister())

test('a raised camera leaves falling rain and snow at the bank, and windblown particles at the ground', () => {
  const airborne = stillSky()
  const fallout = createFallout({ airborne })
  const sky = { theme: 'ice', seconds: 0, wind_m_s: [15, 0, 10], precipitation: .7, base_m: 2400, top_m: 3000 }
  const see = (height, temperature, above = height - 2080, weather = sky) => {
    fallout.update(weather, temperature, new Vector3(55, height, -50), [20, 0, 0], 1, above)
    return [airborne.amount, airborne.rain, airborne.snow, airborne.drift]
  }
  assert.ok(see(2081, 245)[3] > 0)
  assert.deepEqual(see(2300, 245), [1, 0, .7, 0])
  assert.deepEqual(see(2300, 288), [1, .7, 0, 0])
  assert.ok(see(2960, 288)[1] > see(2990, 288)[1])
  for (const k of [245, 288]) {
    assert.deepEqual(see(3000, k), [0, 0, 0, 0])
    assert.deepEqual(see(3200, k), [0, 0, 0, 0])
  }
  const sand = { ...sky, theme: 'dune', precipitation: 0 }
  assert.ok(see(2081, 300, 1, sand)[3] > 0)
  assert.deepEqual(see(2280, 300, 200, sand), [0, 0, 0, 0])
  assert.deepEqual(see(10401, 288, 8321, { ...sky, top_m: 15200 }), [0, 0, 0, 0])
})

test('an accepted restart clears wind, snow and ground marks at the same instant, camera cuts retain them', () => {
  // Keep the real simulation-facing state without allocating GPU targets.
  const p = Object.create(Pipeline.prototype)
  const scene = { light: p }
  p.scene = scene
  p.wash = new Wash()
  p.frame = { weather: {}, creep: stillGround(), airborne: stillSky(), dust: { lying: 1 } }
  const crown = canopyOf(scene)
  const wind = [11, 0, -7]
  const heavy = { time_s: 25, fall_mm_h: 10, depth_m: .18, wind_m_s: 1, temperature_k: 252 }
  const exposed = { ...heavy, fall_mm_h: 0, wind_m_s: 27 }
  const gust = { x: 3, z: 9, radius: 4 }
  p.wash.update(24.5, [], .15, 0)
  p.wash.update(25, [gust], .15, 0)
  crown.update(heavy, deposits.snow, 1)
  crown.settle(Vector3.Zero(), p.wash.packed)
  p.frame.creep.creep.ready = true
  p.frame.creep.dry = 1
  const fallout = createFallout(p.frame)
  const air = (seconds, temperature, precipitation, transport_m) => {
    fallout.update({ theme: 'ice', seconds, wind_m_s: wind, precipitation, transport_m },
      temperature, Vector3.Zero(), [0, 0, 0], 1)
  }
  air(24.5, 252, 1, [11, 0, 0])
  air(25, 252, 1, [22, 0, 0])
  const before = [...p.frame.airborne.run]
  assert.deepEqual(before, [16.5, 0, -3.5])
  assert.ok(p.frame.airborne.snow > .1)
  p.cut()
  air(25, 252, 1, [22, 0, 0])
  assert.deepEqual(p.frame.airborne.run, before)
  assert.ok(crown.laden.x > .8 && crown.scars.some(Boolean))
  assert.ok(p.bared(gust.x, gust.z) > .2)
  assert.equal(p.frame.creep.creep.ready, true)

  // The first frame of the replacement uses its own weather even if
  // physical time, terrain and camera are unchanged.
  p.restartWeather()
  fallout.restart()
  assert.equal(p.bared(gust.x, gust.z), 0)
  assert.ok(!p.wash.packed.some(Boolean) && !crown.scars.some(Boolean))
  assert.equal(p.frame.creep.creep.ready, false)
  assert.equal(p.frame.dust.lying, undefined)
  crown.update(exposed, deposits.snow, 0)
  const fresh = new Canopy()
  fresh.update(exposed, deposits.snow, 0)
  assert.deepEqual(crown.laden, fresh.laden)
  assert.ok(crown.laden.x < .01)
  air(25, 294, 1, [-16, 0, 11])
  assert.deepEqual(p.frame.airborne.run, [-16, 0, 11])
  assert.ok(p.frame.airborne.rain > .9 && !p.frame.airborne.snow)
  const sample = { precipitation: 1, temperature_k: 294, wind_m_s: wind }
  climate(p.frame.weather, 25, 0, sample)
  assert.ok(p.frame.weather.rain > 10 && p.frame.weather.wet > .9)
  climate(p.frame.weather, 25, 0, { ...sample, precipitation: 0 })
  assert.equal(p.frame.weather.rain, 0)
  assert.equal(p.frame.weather.wet, 0)
  fallout.dispose()
  assert.equal(p.frame.airborne.amount, 0)
})

test('a launch can reuse exact snow and roof heights without showing old banks or scars', () => {
  const noop = () => {}
  const budget = new SurveyBudget()
  let targets = 0
  const snow = new SnowSheets({
    onContextRestoredObservable: { add: noop, remove: noop },
    createRenderTargetTexture() { targets++; return { texture: {}, dispose: noop } },
    updateTextureWrappingMode: noop, unBindFramebuffer: noop,
    enableScissor: noop, disableScissor: noop,
  }, { write: () => stages.push('skyline'), publish: noop }, budget)
  const masks = {}
  const effect = {
    setFloat4(name, ...values) { masks[name] = values },
    setFloat: noop, setFloat2: noop, setFloatArray4: noop, _bindTexture: noop,
  }
  const p = Object.assign(Object.create(Pipeline.prototype), {
    snow, scene: {}, wash: new Wash(), frame: { creep: stillGround() },
  })
  const web = { root: 11, texture: { uniqueId: 12 } }, eye = { x: 1, y: 2, z: 1 }
  const stage = name => { stages.push(name); return effect }
  const stages = []
  const held = () => {
    snow.lend(effect)
    return masks.nearTiles.slice(2).reduce((n, v) => n + v.toString(2).replaceAll('0', '').length, 0)
  }
  function settle(depth, count = 1, allowance) {
    stages.length = 0
    while (count-- > 0) {
      budget.begin(true, allowance)
      snow.advance(stage, noop, web, eye, depth, 1, deposits.snow)
    }
  }
  function refill(depth) {
    for (let i = 0; i < 360; i++) {
      settle(depth)
      if (!budget.queued) return
    }
    assert.fail('the beds did not settle')
  }
  function firstPiece(depth) {
    const stripe = 128 * 1024
    settle(depth, 1, stripe)
    assert.equal(held(), 0, 'a stripe alone must remain unpublished')
    for (let i = 0; i < 20 && !held(); i++) {
      assert.ok(stages.includes('settle') && !stages.includes('skyline'))
      settle(depth, 1, stripe)
    }
    assert.equal(held(), 1)
  }
  try {
    refill(.2)
    const opened = targets
    assert.equal(held(), 36)
    p.restartWeather()
    settle(.2)
    assert.equal(held(), 36)
    assert.deepEqual(stages, [], 'exactly matching beds survive')
    snow.scars[3] = .8
    refill(.2)
    assert.equal(held(), 36)
    p.restartWeather()
    assert.equal(held(), 0)
    firstPiece(.2)
    refill(.2)
    assert.equal(held(), 36)
    settle(.201)
    assert.deepEqual(stages, [], 'ordinary flurries do not rebuild the banks')
    p.restartWeather()
    firstPiece(.201)
    assert.equal(opened, targets)
  } finally {
    snow.dispose()
  }
})
