import { test, expect, type Page } from 'playwright/test'

import { observeGPU } from '../scripts/gpu-observer.mjs'

test.beforeEach(({ page }) => page.addInitScript(observeGPU))

const URL = 'http://127.0.0.1:5195/'

async function open(page: Page, mode: string) {
  const problems: string[] = []
  page.on('request', (request) => {
    if (/glslang|twgsl/i.test(request.url())) problems.push('Unexpected shader compiler request')
  })
  page.on('pageerror', (error) => problems.push(String(error)))
  page.on('console', (m) => {
    if (m.type() === 'error' || /uncaptured error|validation error/i.test(m.text())) problems.push(m.text())
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(URL)
  const canvas = page.locator('canvas')
  await expect(canvas).toHaveAttribute('data-status', 'ready', { timeout: 15000 })
  await page.evaluate(() => document.fonts.ready)
  if (mode !== 'Orbit') await page.getByRole('button', { name: mode, exact: true }).click()
  await expect(canvas).toHaveAttribute('data-mode', mode)
  // A reset on restore would be invisible if we only tested the default view.
  const initial = (await canvas.screenshot()).toString('base64')
  await page.getByTitle('Zoom in', { exact: true }).click()
  const from = Number(await canvas.getAttribute('data-frame'))
  await page.waitForFunction(
    (n) => Number(document.querySelector('canvas')!.dataset.frame) > n,
    from + 10,
  )
  const image = (await canvas.screenshot()).toString('base64')
  expect((await compare(page, initial, image)).over2).toBeGreaterThan(0.006)
  return {
    problems,
    graphics: await canvas.getAttribute('data-graphics'),
    image,
  }
}
/** Share of pixels where a channel differs by more than 2, 30 and 64 of 255, and the mean difference.
 * `lit` is the share that is brighter than the sky, so that two empty pictures do not pass. */
function compare(page: Page, a: string, b: string) {
  return page.evaluate(
    async ([a, b]) => {
      const read = async (data: string) => {
        const bitmap = await createImageBitmap(
          await (await fetch('data:image/png;base64,' + data)).blob(),
        )
        const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!
        context.drawImage(bitmap, 0, 0)
        return context.getImageData(0, 0, bitmap.width, bitmap.height)
      }
      const [x, y] = [await read(a), await read(b)]
      if (x.width !== y.width || x.height !== y.height) throw Error('sizes differ')
      let over2 = 0,
        over30 = 0,
        over64 = 0,
        sum = 0,
        lit = 0
      for (let i = 0; i < x.data.length; i += 4) {
        let most = 0
        for (let c = 0; c < 3; c++) most = Math.max(most, Math.abs(x.data[i + c] - y.data[i + c]))
        if (most > 2) over2++
        if (most > 30) over30++
        if (most > 64) over64++
        if (Math.max(x.data[i], x.data[i + 1], x.data[i + 2]) > 60) lit++
        sum += most
      }
      const pixels = x.data.length / 4
      return {
        over2: over2 / pixels,
        over30: over30 / pixels,
        over64: over64 / pixels,
        mean: sum / pixels,
        lit: lit / pixels,
      }
    },
    [a, b] as const,
  )
}

for (const mode of ['Orbit', 'Vehicle'])
  test('WebGPU restores the same ' + mode.toLowerCase() + ' view after device loss', async ({ page }, info) => {
    const a = await open(page, mode)
    expect(a.graphics).toBe('webgpu')
    expect(a.problems).toEqual([])
    const canvas = page.locator('canvas')
    await page.evaluate(() => window.gpuProbe.interrupt())
    await expect(page.getByText('Graphics interrupted')).toBeVisible()
    await page.evaluate(() => window.gpuProbe.resume())
    await expect(canvas).toHaveAttribute('data-status', 'restored', { timeout: 15000 })
    const frame = Number(await canvas.getAttribute('data-frame'))
    await page.waitForFunction(
      (n) => Number(document.querySelector('canvas')!.dataset.frame) > n,
      frame + 10,
    )
    await expect(canvas).toHaveAttribute('data-mode', mode)
    const result = await compare(page, a.image, (await canvas.screenshot()).toString('base64'))
    info.annotations.push({ type: 'difference', description: JSON.stringify(result) })
    expect(a.problems).toEqual([])
    expect(result.lit).toBeGreaterThan(0.02)
    expect(result.over2).toBeLessThan(0.006)
    expect(result.over30).toBeLessThan(0.0025)
    expect(result.over64).toBeLessThan(0.0001)
  })

const faults: Record<string, () => void> = {
  'no WebGPU in the browser': () =>
    Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined, configurable: true }),
  'no graphics adapter': () => {
    if (navigator.gpu) navigator.gpu.requestAdapter = async () => null
  },
  'a request that is never answered': () => {
    if (navigator.gpu) navigator.gpu.requestAdapter = () => new Promise(() => {})
  },
  'a device that fails to start': () => {
    if (!navigator.gpu) return
    const ask = navigator.gpu.requestAdapter.bind(navigator.gpu)
    navigator.gpu.requestAdapter = async (options) => {
      const adapter = await ask(options)
      if (adapter) adapter.requestDevice = () => Promise.reject(Error('isolated device fault'))
      return adapter
    }
  },
}
for (const [name, fault] of Object.entries(faults))
  test('telemetry stays available with ' + name, async ({ page }) => {
    test.setTimeout(60000)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.addInitScript(fault)
    await page.goto(URL)
    await expect(page.getByText('WebGPU unavailable · telemetry only')).toBeVisible({ timeout: 40000 })
    await expect(page.locator('canvas')).not.toHaveAttribute('data-graphics', /.+/)
    const readings = page.locator('aside')
    const before = await readings.innerText()
    await page.getByRole('button', { name: 'Play', exact: true }).click()
    await expect.poll(() => readings.innerText()).not.toBe(before)
    expect(errors).toEqual([])
  })
