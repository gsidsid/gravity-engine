import { test, expect, type Page } from 'playwright/test'

// The orbit page draws with WebGL 2 unless the address asks for WebGPU. Both must show the same
// picture, and a browser that cannot start WebGPU must still get the WebGL 2 one.
const URL = 'http://127.0.0.1:5195/'

async function open(page: Page, query: string, mode = 'Orbit') {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(String(error)))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text())
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(URL + query)
  const canvas = page.locator('canvas')
  await expect(canvas).toHaveAttribute('data-status', 'ready', { timeout: 15000 })
  await page.evaluate(() => document.fonts.ready)
  if (mode !== 'Orbit') await page.getByRole('button', { name: mode, exact: true }).click()
  await expect(canvas).toHaveAttribute('data-mode', mode)
  const from = Number(await canvas.getAttribute('data-frame'))
  await page.waitForFunction(
    (n) => Number(document.querySelector('canvas')!.dataset.frame) > n,
    from + 10,
  )
  return {
    problems,
    graphics: await canvas.getAttribute('data-graphics'),
    image: (await canvas.screenshot()).toString('base64'),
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
  test(`WebGPU draws the same ${mode.toLowerCase()} view as WebGL 2`, async ({
    page,
    context,
  }, info) => {
    const gpu = await context.newPage()
    const offered = await gpu
      .goto(URL)
      .then(() => gpu.evaluate(async () => !!(await navigator.gpu?.requestAdapter())))
    test.skip(!offered, 'This browser offers no WebGPU adapter.')
    const a = await open(page, '', mode)
    const b = await open(gpu, '?graphics=webgpu', mode)
    expect([a.graphics, b.graphics]).toEqual(['webgl2', 'webgpu'])
    expect([...a.problems, ...b.problems]).toEqual([])
    const result = await compare(page, a.image, b.image)
    info.annotations.push({ type: 'difference', description: JSON.stringify(result) })
    console.log(mode, JSON.stringify(result))
    // The two smooth edges a little differently. Nothing else may change.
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
  test(`WebGL 2 takes over with ${name}`, async ({ page, context }) => {
    const normal = await open(page, '')
    const broken = await context.newPage()
    await broken.addInitScript(fault)
    const fallback = await open(broken, '?graphics=webgpu')
    expect(fallback.graphics).toBe('webgl2')
    const result = await compare(page, normal.image, fallback.image)
    expect(result.lit).toBeGreaterThan(0.02)
    expect(result.over2).toBeLessThan(0.0001)
    // The replaced canvas still takes input.
    await broken.getByTitle('View layers').click()
    await expect(broken.getByTitle('View layers')).toHaveAttribute('aria-expanded', 'true')
    await broken.locator('canvas').click({ position: { x: 40, y: 300 } })
    await expect(broken.getByTitle('View layers')).toHaveAttribute('aria-expanded', 'false')
  })

test('WebGPU is not touched unless the address asks for it', async ({ page }) => {
  await page.addInitScript(() => {
    if (!navigator.gpu) return
    navigator.gpu.requestAdapter = async () => {
      document.documentElement.dataset.asked = 'yes'
      return null
    }
  })
  expect((await open(page, '')).graphics).toBe('webgl2')
  expect(await page.evaluate(() => document.documentElement.dataset.asked)).toBeUndefined()
})
