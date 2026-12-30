// GRAVITY_BROWSER=chromium node tests/natural-rain.test.mjs --gpu
import { withGPU } from './gpu-fixture.mjs'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { GroundRain, rainReceiverWGSL } from '../src/sandbox/renderer/rainGround.ts'
import { climate } from '../src/sandbox/light/climate.ts'
import { liquids } from '../src/sandbox/light/matter.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('.') && !/\.[a-z]+$/.test(name)) name += '.ts'
    }
    if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
    return next(name, context)
  },
})
const { calmWeather, soakShader } = await import('../src/sandbox/light/rain.ts')
const { temporalShader } = await import('../src/sandbox/light/temporal.wgsl.ts')
const { Pipeline } = await import('../src/sandbox/light/pipeline.ts')
hooks.deregister()

const warm = { temperature_k: 283.15, precipitation: .9, wind_m_s: [1, 0, 0] }
const soaked = { wet: 1, water_mm: 3, snow_m: 0 }
const dry = [0, 0, 0, 0]
function frame() {
  const w = calmWeather(), rain = new GroundRain(), main = {}
  const stage = Object.assign(Object.create(Pipeline.prototype), {
    engine: { _currentRenderTarget: main }, images: { current: { main, w: 71, h: 33 } },
    scene: { metadata: {} }, drawing: true, groundRain: rain,
  })
  function draw(terrain = true) {
    const values = {}
    stage.bindGroundRain({ setFloat4(name, ...v) { values[name] = v } }, terrain)
    return values
  }
  function prepare(ground, air = warm, radius = 1e6) {
    climate(w, 0, 0, air, ground, [], 0, -180)
    rain.prepare(w, air.precipitation, .1, radius, 45, 37, 2330)
    return draw().moisture
  }
  return { stage, draw, prepare, main, w }
}

test('first rain, measured film and drying are separate, including the no-history sample', () => {
  const { prepare } = frame()
  const clear = { ...warm, precipitation: 0 }
  assert.deepEqual(prepare(undefined, clear), dry)
  assert.deepEqual(prepare({ ...soaked, wet: 0, water_mm: 0 }), [1, 0, 0, 0])
  assert.equal(prepare(undefined)[3], 0, 'a rain rate alone cannot fill a depression')
  const onset = wet => prepare({ ...soaked, wet }, clear)[1]
  assert.equal(onset(.01), 0)
  assert.equal(onset(.17), 1)
  for (let i = 10; i < 170; i++) {
    const change = onset((i + 1) / 1000) - onset(i / 1000)
    assert.ok(change >= 0 && change < .01)
  }
  assert.deepEqual(prepare(soaked, clear), [1, 1, 1, 1])
  const draining = [2.5, 2, 1.5, 1, .5].map(water_mm => prepare({ ...soaked, water_mm }, clear))
  assert.ok(draining.every((r, i) => !i || r[3] < draining[i - 1][3]))
  assert.ok(draining.at(-1)[2] > .75 && draining.at(-1)[3] === 0)
  assert.deepEqual(prepare(undefined, clear), dry)
})

test('thaw and snow cover are continuous over the snow grid steps, other liquids stay independent', () => {
  const { prepare, w, draw } = frame()
  const thaw = [275, 276, 277, 279].map(temperature_k => prepare(soaked, { ...warm, temperature_k })[0])
  assert.ok(thaw.every((v, i) => !i || v > thaw[i - 1]))
  const before = prepare({ ...soaked, snow_m: .002499 })[0]
  assert.equal(w.snowDepth, 0)
  const after = prepare({ ...soaked, snow_m: .002501 })[0]
  assert.equal(w.snowDepth, .005)
  assert.ok(before > after && before - after < .001)
  assert.deepEqual(prepare({ ...soaked, snow_m: .05 }), dry)
  w.tide = [-180, 2]
  prepare({ ...soaked, pack: { depth_m: .08, from_m: 1200, full_m: 1600 } })
  assert.deepEqual(draw().shelterAt, [45, 37, 2330, 1])
  const [top, onset, bend] = draw().waterLimits
  assert.deepEqual([top, onset, bend], [-177.2, 1020, .5 / 1e6])
  prepare(soaked, warm, 6371000)
  assert.equal(draw().waterLimits[2], .5 / 6371000)
  assert.equal(draw().shelterAt[3], 0)
  w.liquid = liquids.methane
  assert.deepEqual(prepare(soaked), dry)
})

test('primary terrain and leaves see one snapshot, captures and warmups cannot inherit tags', () => {
  const { prepare, draw, main, stage } = frame()
  const valid = prepare(soaked)
  assert.deepEqual(draw(false), { moisture: valid })
  stage.engine._currentRenderTarget = {}
  assert.deepEqual(draw().moisture, dry)
  stage.engine._currentRenderTarget = main
  stage.scene.metadata.portCapture = true
  assert.deepEqual(draw().moisture, dry)
  stage.scene.metadata.portCapture = false
  stage.drawing = false
  assert.deepEqual(draw().moisture, dry)
  stage.drawing = true
  assert.deepEqual(draw().moisture, valid)
  assert.ok(soakShader.includes(rainReceiverWGSL) && temporalShader.includes(rainReceiverWGSL))
  assert.ok(soakShader.indexOf('rainReceiver(&raw.material)') > 0)
  assert.ok(temporalShader.includes('rainReceiver(&material);'))
})

test('an active receiver cannot take a clipped prewarm or fall back to raw metal', () => {
  const { stage, prepare, main, w } = frame()
  const noop = () => {}, calls = []
  let soak
  stage.targets.weather = () => soak ??= { textures: ['normal', 'base', 'decoded'] }
  stage.targets.hasWeather = () => !!soak
  main.textures = ['emission', 'normal', 'base', 'raw']
  stage.scene.activeCamera = { globalPosition: Vector3.Zero() }
  Object.assign(stage.engine, {
    getRenderingCanvas: () => ({ dataset: { launch: 'preparing' } }),
    enableScissor: () => calls.push('clip'), disableScissor: noop,
  })
  Object.assign(stage, {
    web: {}, frame: { weather: w, haze: [1], overWater: true }, toSite: Matrix.Identity(),
    canopy: noop, see: noop, aboard: noop, snow: { textures: noop, bind: noop },
    bind: () => new Proxy({}, { get: () => noop }), draw: () => calls.push('draw'),
    wetSquares: () => { calls.push('failed copy'); return false },
  })
  stage.rain()
  assert.deepEqual(calls.splice(0), ['clip', 'draw'])
  assert.equal(stage.skin(3), 'raw')
  soak = undefined
  prepare(soaked)
  w.wet = w.shipWet = 0 // even if the sample changes between submission and weather
  stage.rain()
  assert.deepEqual(calls.splice(0), ['draw'])
  assert.equal(stage.skin(3), 'decoded')
  w.yard = -1
  w.tide = [-10, 1]
  prepare(soaked)
  stage.rain()
  assert.deepEqual(calls.splice(0), ['failed copy', 'draw'])
  assert.equal(stage.skin(3), 'decoded')
  w.tide = [0, 0]
  prepare(undefined, { ...warm, precipitation: 0 })
  stage.rain()
  assert.deepEqual(calls, [])
  assert.equal(stage.skin(3), 'raw')
})

if (process.argv.includes('--gpu')) test('actual plants, every receiver byte, mixed sea tiles and shelter', async () => {
  const report = await withGPU(async () => {
    const { weather, checkReceivers } = await import('/tests/gpu-weather-browser.mjs')
    await checkReceivers(window.fixture)
    return weather(window.fixture, true)
  })
  assert.deepEqual(report.results, [[false, 0], [true, 0], [false, 0], [false, 0], [false, 0], [true, 0]])
  assert.equal(report.leaked, false)
  assert.deepEqual(report.soil, [0, 1, 200, 165])
  assert.deepEqual(report.leaf.slice(0,2), [0, 3])
  assert.ok(report.leaf[2] < 180 && report.leaf[3] >= 137 && report.leaf[3] <= 160, JSON.stringify(report))
  assert.deepEqual(report.film.slice(0,2), [0, 1])
  assert.ok(report.film[3] < 20)
  assert.deepEqual(report.body.slice(0,2), [224, 11])
  assert.equal(report.metal[0], 191)
  assert.deepEqual(report.sheltered, [0, 3, 200, 165])
})
