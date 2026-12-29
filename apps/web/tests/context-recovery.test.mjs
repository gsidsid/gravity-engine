import assert from 'node:assert/strict'
import test from 'node:test'
import { observeGPU, webGPUArgs } from '../scripts/gpu-observer.mjs'
import { resolve } from 'node:path'

// Manual production check, after building the web client.
// node apps/web/tests/context-recovery.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('a late graphics recovery keeps the pilot, clock and both flight lenses intact', { timeout: 360_000 }, async (t) => {
    const { chromium } = await import('playwright')
    const { preview } = await import('vite')
    const root = resolve(import.meta.dirname, '..')
    const server = await preview({
      root,
      configFile: false,
      logLevel: 'error',
      build: { outDir: resolve(root, 'dist') },
      preview: { host: '127.0.0.1', port: 0 },
    })
    t.after(() => server.close())
    const browser = await chromium.launch({
      channel: process.env.GRAVITY_BROWSER ?? 'chromium',
      headless: !process.env.GRAVITY_HEADED,
      args: webGPUArgs(),
    })
    t.after(() => browser.close())
    const page = await browser.newPage({ viewport: { width: 640, height: 360 }, reducedMotion: 'reduce' })
    await page.addInitScript(observeGPU)
    await page.addInitScript(() => {
      const probe = window.recovery = { misses: 0, requests: 0, anchors: [] }
      const gpu = Object.getPrototypeOf(navigator.gpu)
      const request = gpu.requestAdapter
      gpu.requestAdapter = function (...args) {
        probe.requests++
        if (probe.misses > 0) {
          probe.misses--
          return Promise.resolve(null)
        }
        return request.apply(this, args)
      }
      // The orbit plot projects body-fixed ports through the actual camera.
      // Record those screen positions independently of navigation labels.
      const context = CanvasRenderingContext2D.prototype
      const clear = context.clearRect, move = context.translate
      context.clearRect = function (...args) {
        if (this.canvas.id === 'plot') probe.anchors = []
        return clear.apply(this, args)
      }
      context.translate = function (x, y) {
        if (this.canvas.id === 'plot' && this.canvas.dataset.visible) {
          const name = this.canvas.dataset.visible.split(',')[probe.anchors.length]
          if (name) probe.anchors.push([name, x, y])
        }
        return move.call(this, x, y)
      }
    })
    const errors = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('crash', () => errors.push('Page crashed'))
    const url = new URL('/sandbox.html?start=orbit&at=-0.8,1.88,155000&weather=82&time=12:45', server.resolvedUrls.local[0])
    await page.goto(url.href)
    const ready = async () => {
      await page.waitForSelector('#space[data-state=ready]', { timeout: 100_000 })
      await page.waitForSelector('.hud:not([inert])', { state: 'attached' })
    }
    const resumed = (before) =>
      page.waitForFunction((at) => +document.querySelector('main').dataset.clock > at, before, { timeout: 25_000 })
    await ready()
    assert.equal(await page.evaluate(() => window.recovery.requests), 1, 'cold boot must not probe')
    const zoom = async from => {
      await page.evaluate(() => document.querySelector('#space').dispatchEvent(
        new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 160 })))
      await page.waitForFunction(level => +document.querySelector('main').dataset.navigation > level + .01, from)
    }
    await zoom(2)
    // A destination starts with the pilot in control of when flight begins.
    await page.keyboard.press('p')
    await resumed(0)
    const restart = page.getByRole('button', { name: 'Restart flight', exact: true })
    const message = page.getByText('Graphics interrupted', { exact: true })
    const data = () => page.evaluate(() => ({ ...document.querySelector('main').dataset }))
    const settled = () => page.evaluate(() => new Promise(done =>
      requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    for (const paused of [false, true]) {
      let places
      if (paused) {
        await page.keyboard.press('p')
        await page.waitForSelector('main[data-status=Paused]')
        await page.keyboard.press('m')
        await page.waitForSelector('main[data-band=orbit]')
        await zoom(4)
        await page.waitForFunction(() => window.recovery.anchors.length > 0)
        const before = await page.evaluate(() => window.recovery.anchors)
        await page.keyboard.press('h')
        await page.mouse.move(315, 161)
        await page.mouse.down()
        await page.mouse.move(350, 175, { steps: 4 })
        await page.mouse.up()
        await page.keyboard.press('h')
        await settled()
        await page.waitForFunction(previous => {
          const current = window.recovery.anchors
          return current.some(([name, x, y]) => previous.some(([other, a, b]) =>
            name === other && Math.hypot(a - x, b - y) > 2))
        }, before)
        places = await page.evaluate(() => window.recovery.anchors)
      }
      const probe = await page.evaluateHandle(() => window.gpuProbe)
      await probe.evaluate((gpu, misses) => {
        Object.assign(window.recovery, { misses, requests: 0, anchors: [] })
        gpu.interrupt()
      }, paused ? 2 : 0)
      await message.waitFor({ timeout: 5_000 })
      await page.waitForSelector('main[data-status=Paused] .hud[inert]')
      assert.equal(await restart.count(), 0)
      await settled()
      const held = await data()
      if (paused) {
        await page.keyboard.press('a')
        await page.keyboard.press('z')
        await page.keyboard.press('c')
        const locked = await data()
        assert.equal(locked.throttle, held.throttle)
        assert.equal(locked.camera, held.camera)
      } else {
        await restart.waitFor({ timeout: 18_000 })
        assert.equal((await data()).clock, held.clock)
      }
      // Keep the same JS handle through the wait. A forced navigation fails here.
      await probe.evaluate((gpu) => gpu.resume())
      await probe.dispose()
      await message.waitFor({ state: 'hidden', timeout: 30_000 })
      await ready()
      assert.equal(await restart.count(), 0)
      assert.equal(await page.evaluate(() => window.recovery.requests), paused ? 4 : 2)
      const restored = await data()
      for (const name of ['mission', 'camera', 'view', 'band', 'navigation', 'zoom'])
        assert.equal(restored[name], held[name], name)
      if (paused) {
        assert.equal(restored.throttle, held.throttle)
        assert.equal(restored.status, 'Paused')
        assert.equal(restored.clock, held.clock)
        const points = await page.evaluate(() => window.recovery.anchors)
        assert.equal(points.length, places.length)
        for (const [i, [name, x, y]] of places.entries()) {
          const [after, a, b] = points[i]
          assert.equal(after, name)
          assert.ok(Math.hypot(a - x, b - y) < .1, 'port moved on the recovered globe: ' + name)
        }
        await page.keyboard.press('p')
      }
      await resumed(+held.clock)
      assert.equal(await page.getByRole('alert').count(), 0)
      assert.deepEqual(errors, [])
    }
    // Persistent absence is a visible fault. Never reload or silently
    // continue the simulation without the graphics the pilot needs.
    await page.evaluate(() => {
      Object.assign(window.recovery, { misses: 100, requests: 0 })
      window.gpuProbe.interrupt()
    })
    await page.waitForSelector('main[data-status=Paused] .hud[inert]')
    await settled()
    const held = await data()
    await page.getByRole('alert').filter({ hasText: 'WebGPU adapter is still unavailable' }).waitFor({ timeout: 17_000 })
    assert.equal((await data()).clock, held.clock)
    assert.equal(await page.locator('#space').getAttribute('data-state'), 'failed')
    assert.ok(await page.evaluate(() => window.recovery.requests > 1 && window.recovery.requests < 12))
    assert.deepEqual(errors, [])
  })
