import assert from 'node:assert/strict'
import test from 'node:test'
import { ViewImages } from '../src/sandbox/light/images.ts'

function camera(lighting = 'paths', owner = 'reference') {
  const images = []
  function allocate({ width, height }, { label, textureCount = 1, types, generateDepthTexture, ...options }) {
    let live = true
    const target = { label, width, height, options, textureCount, depthStencilTexture: generateDepthTexture && {},
      get live() { return live },
      dispose() { assert.ok(live, 'double release of ' + label); live = false } }
    images.push(target)
    return target
  }
  const engine = { createRenderTargetTexture: allocate, createMultipleRenderTarget: allocate }
  const view = new ViewImages(engine, lighting, 4, owner)
  return { images, view }
}

test('an odd RaySynapse camera rounds only its small guide and keeps the final row', () => {
  for (const lighting of ['paths','probe']) {
    const { images, view } = camera(lighting, 'raysynapse')
    const a = view.resize(1280,720,{width:858,height:483})
    assert.deepEqual([a.w,a.h,a.main.width,a.main.height],[858,483,858,483])
    assert.deepEqual([a.paths.width,a.paths.height],[429,242])
    const b = view.resize(1279,719,{width:1279,height:719})
    assert.deepEqual([b.w,b.h,b.paths.width,b.paths.height],[1279,719,640,360])
    assert.ok(!a.main.live && !a.paths.live)
    assert.ok(!images.some(t => /glare|exposure|supersampled/.test(t.label)))
    view.dispose()
    assert.ok(images.every(t => !t.live))
  }
})

test('an unlit view pays for its visible surfaces, history and display only', () => {
  const { images, view } = camera()
  const t = view.resize(1280, 720, { width: 1280, height: 720 })
  const labels = images.map(t => t.label)
  assert.deepEqual([...new Set(labels)].sort(), [
    'exposure', 'glare', 'glare spread', 'lit', 'path history', 'paths', 'supersampled', 'surfaces', 'wavelet',
  ])
  assert.equal(t.main.textureCount, 4)
  assert.equal(t.wave[1], t.paths, 'two raw planes are reused once gathering completes')
  assert.notEqual(t.wave[0], t.paths)
  assert.equal(labels.filter(label => label === 'wavelet').length, 1)
  for (const image of [t.paths, ...t.past, ...t.wave])
    assert.ok(image.options.creationFlags.every(Boolean), 'compute writes ' + image.label)
  assert.ok(t.depth)
  assert.equal(t.hasWeather(), false)
  const n = images.length
  const lit = t.lit
  for (let i = 0; i < 3; i++) {
    assert.equal(t.weather().textureCount, 3)
    assert.equal(t.hasWeather(), true)
    assert.equal(t.halos().width, 320)
    assert.equal(t.pools().textureCount, 2)
    assert.equal(t.core.height, 720)
    assert.equal(t.shroud().width, 1280)
    const mixed = t.after(lit)
    assert.notEqual(mixed, lit)
    assert.equal(t.after(mixed), lit)
    assert.equal(t.lit, lit)
    assert.equal(images.length, n + 6)
  }
  view.dispose()
  view.dispose()
  assert.ok(images.every(i => !i.live))
})

test('internal size changes keep both display histories, while a new lens retires the complete view', () => {
  const { images, view } = camera()
  const a = view.resize(1451, 807, { width: 1451, height: 807 })
  assert.equal(a.w, 1452)
  assert.equal(a.h, 808)
  assert.ok(a.wave.every(image => image.live) && a.image.every(image => image.live))
  const lamps = a.core, weather = a.weather()
  assert.equal(view.resize(1451, 807, { width: 1452, height: 808 }), a)
  const b = view.resize(1451, 807, { width: 1024, height: 600 })
  assert.ok(!lamps.live && !weather.live && !a.main.live && a.wave.every(image => !image.live))
  assert.ok(a.past.every(t => !t.live))
  for (const group of ['image', 'glow', 'wide', 'meter']) assert.equal(a[group], b[group])
  assert.ok(b.image.every(t => t.live))
  assert.ok(!b.hasWeather())
  const c = view.resize(1650, 1000, { width: 1024, height: 600 })
  assert.notEqual(c.image, b.image)
  assert.ok(b.image.every(t => !t.live))
  assert.ok(!b.meter.live && b.glow.every(t => !t.live))
  view.dispose()
  assert.equal(view.current, undefined)
  assert.ok(images.every(t => !t.live))
})

test('probe lighting retains only one writable guide without stochastic path buffers', () => {
  const { view, images } = camera('probe')
  const t = view.resize(1920, 1080, { width: 1280, height: 720 })
  assert.equal(t.past.length + t.wave.length, 0)
  assert.equal(t.paths.label, 'visibility')
  assert.equal(t.paths.width, 640)
  assert.equal(t.paths.height, 360)
  assert.ok(t.paths.options.creationFlags)
  assert.ok(images.every(({ label }) => !['paths', 'wavelet', 'path history'].includes(label)))
  view.dispose()
})
