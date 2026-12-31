// GRAVITY_BROWSER=chromium node tests/gpu-budget.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { chartTiming, checkChart, flightWheel, missesCadence, submissionTiming } from '../scripts/budget-timing.mjs'
import { observeCanvas } from '../scripts/gpu-observer.mjs'
import { navigation } from '../src/sandbox/view/navigation.ts'
import { meter } from '../scripts/gpu-budget.mjs'
import { withGPUPage } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('the allocation meter distinguishes volume mips, array layers, MSAA and the actual canvas', async () => {
    const evidence = await withGPUPage(async page => {
      await page.evaluate(meter)
      return page.evaluate(() => {
        const { device } = window.fixture
        const canvas = document.createElement('canvas')
        canvas.width = 129
        const context = canvas.getContext('webgpu')
        context.configure({ device, format: navigator.gpu.getPreferredCanvasFormat() })
        const spec = {
          size: [7, 5, 3], mipLevelCount: 3, format: 'r8unorm', usage: GPUTextureUsage.TEXTURE_BINDING,
        }
        const layers = device.createTexture(spec)
        const volume = device.createTexture({ ...spec, dimension: '3d' })
        const msaa = device.createTexture({
          size: [8, 8], sampleCount: 4, format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT,
        })
        const buffer = device.createBuffer({ size: 64, usage: GPUBufferUsage.VERTEX })
        layers.destroy()
        layers.destroy()
        const remaining = { ...window.memory.now }
        for (const item of [volume, msaa, buffer]) item.destroy()
        const screen = window.budgetScreen(canvas)
        context.unconfigure()
        return { ...window.memory, remaining, screen }
      })
    })
    assert.deepEqual(evidence.unknown, [])
    assert.equal(evidence.screen.width, 129)
    assert.equal(evidence.screen.pixelBytes, 4)
    assert.equal(evidence.screen.samples, 1)
    assert.equal(evidence.peak, 126 + 112 + 2048 + 64)
    assert.deepEqual(evidence.peak_parts, { textures: 238, targets: 2048, buffers: 64 })
    assert.deepEqual(evidence.remaining, { textures: 112, targets: 2048, buffers: 64 })
    assert.deepEqual(evidence.now, { textures: 0, targets: 0, buffers: 0 })
  })

test('submission intervals count missed pictures and retain the animation callback gate', () => {
  const sample = {
    start: 100,
    end: 200,
    views: ['1.0000', '4.0000'],
    callbacks: [10, 10, 10, 10, 10, 10, 10, 10, 10, 10],
    pictures: [105, 115, 155, 165].map((t, i) => ({t, view: i ? '4.0000' : '1.0000'})),
  }
  const result = submissionTiming(sample, false, 25)
  assert.equal(result.frames, 4)
  assert.equal(result.mean_fps, 40)
  assert.equal(result.p95, 40)
  assert.equal(result.late, 1)
  assert.equal(result.animation.p95, 10)
  assert(missesCadence(result, 25))
  const fast = { ...result, p95: 10 }
  assert(!missesCadence(fast, 25))
  assert(missesCadence({ ...fast, animation: {p95: 30} }, 25))
  assert(missesCadence({ ...fast, elapsed_ms: 300 }, 25))
  assert.throws(() => submissionTiming({ ...sample, start: 110 }, false, 25), /measurement window/)
  assert.throws(() => submissionTiming({ ...sample, pictures: sample.pictures.slice(1) }, false, 25), /path/)
  assert.throws(() => submissionTiming(sample, true, 25), /path/)
})

test('chart cadence excludes 3D work and lapses in focus', () => {
  const sample = { start: 20, end: 120, completed: [30, 60, 90], interrupted: false, submitted: 0 }
  const chart = chartTiming(sample, 25)
  assert.equal(chart.hz, 30)
  assert.equal(chart.redraws, 3)
  assert.equal(chart.p95, 30)
  assert(missesCadence({ frames: 8, elapsed_ms: 100, p95: 12, animation: {p95: 10}, chart }, 25))
  for (const fault of [{ submitted: 1 }, { interrupted: true }, { completed: [25] }, { completed: [90, 30] }])
    assert.throws(() => chartTiming({ ...sample, ...fault }, 25))
})

test('wheel timing crosses the cabin and map boundaries and returns to the exterior', () => {
  for (const hz of [7, 10, 24, 30, 60, 90]) {
    const route = navigation(), stops = flightWheel.slice(), views = new Set()
    let final
    for (let i = 0; i <= 12 * hz; i++) {
      if (stops[0]?.[0] <= i / hz) {
        const [, clicks] = stops.shift()
        for (let k = 0; k < Math.abs(clicks); k++) route.scroll(Math.sign(clicks) * 120)
      }
      final = route.step(1 / hz)
      views.add(final.level)
    }
    assert(views.has(1) && views.has(4), 'Missing camera stop at ' + hz + ' Hz')
    assert.equal(final.band, 'ship')
  }
})

if (process.argv.includes('--gpu'))
  test('a selected canvas counts orbit submissions and resumes after a direct chart', async () => {
    await withGPUPage(async page => {
      await page.evaluate(observeCanvas, 'canvas')
      await page.evaluate(() => {
        const {device} = window.fixture
        const host = document.createElement('main'), canvas = document.querySelector('canvas')
        const radar = document.createElement('canvas')
        radar.id = 'radar'
        document.body.append(host)
        host.append(canvas, radar)
        const context = canvas.getContext('webgpu')
        const submit = () => {
          const encoder = device.createCommandEncoder()
          const view = context.getCurrentTexture().createView()
          encoder.beginRenderPass({colorAttachments: [{view, loadOp: 'clear', storeOp: 'store'}]}).end()
          device.queue.submit([encoder.finish()])
        }
        canvas.dataset.ship = 'orbit'
        submit()
        delete canvas.dataset.ship
        canvas.id = 'space'
        let timer
        window.addEventListener('keydown', event => {
          if (event.code !== 'KeyV') return
          const plot = host.toggleAttribute('data-direct-plot')
          host.dataset.navigation = plot ? '0.0000' : '1.0000'
          radar.toggleAttribute('data-focus', plot)
          if (plot) timer = setInterval(() => { radar.dataset.relief = 'survey' }, 25)
          else { clearInterval(timer); submit() }
        })
      })
      const result = await checkChart(page, 25)
      assert(result.redraws >= 2)
      assert.equal(result.submitted, 0)
      assert.deepEqual(await page.evaluate(() => window.__canvasFrames.map(f => f.view)), ['orbit', '1.0000'])
    })
  })
