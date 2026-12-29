import assert from 'node:assert/strict'
import test from 'node:test'
import { observeGPU } from '../scripts/gpu-observer.mjs'
import { resolve } from 'node:path'

// Manual production check, after building the web client.
// node apps/web/tests/context-recovery.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('a late graphics recovery keeps the pilot, clock and flight intact', { timeout: 200_000 }, async (t) => {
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
      args: ['--enable-gpu'],
    })
    t.after(() => browser.close())
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
    await page.addInitScript(observeGPU)
    const errors = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('crash', () => errors.push('Page crashed'))
    const url = new URL('/sandbox.html?start=orbit&at=-0.8,1.88,155000&weather=82&time=12:45', server.resolvedUrls.local[0])
    await page.goto(url.href)
    const ready = async () => {
      await page.waitForSelector('#space[data-state=ready]', { timeout: 80_000 })
      await page.waitForSelector('.hud:not([inert])', { state: 'attached' })
    }
    const resumed = (before) =>
      page.waitForFunction((at) => +document.querySelector('main').dataset.clock > at, before, { timeout: 25_000 })
    await ready()
    // A destination starts with the pilot in control of when flight begins.
    await page.keyboard.press('p')
    await resumed(0)
    const restart = page.getByRole('button', { name: 'Restart flight', exact: true })
    const message = page.getByText('Graphics interrupted', { exact: true })
    const data = () => page.evaluate(() => ({ ...document.querySelector('main').dataset }))
    for (const paused of [false, true]) {
      if (paused) {
        await page.keyboard.press('p')
        await page.waitForSelector('main[data-status=Paused]')
      }
      const probe = await page.evaluateHandle(() => window.gpuProbe)
      await probe.evaluate((gpu) => gpu.interrupt())
      await message.waitFor({ timeout: 5_000 })
      await page.waitForSelector('main[data-status=Paused] .hud[inert]')
      assert.equal(await restart.count(), 0)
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
      await message.waitFor({ state: 'hidden', timeout: 10_000 })
      await ready()
      assert.equal(await restart.count(), 0)
      assert.equal((await data()).mission, held.mission)
      if (paused) {
        assert.equal((await data()).throttle, held.throttle)
        assert.equal((await data()).camera, held.camera)
        assert.equal((await data()).status, 'Paused')
        assert.equal((await data()).clock, held.clock)
        await page.keyboard.press('p')
      }
      await resumed(+held.clock)
      assert.equal(await page.getByRole('alert').count(), 0)
      assert.deepEqual(errors, [])
    }
  })
