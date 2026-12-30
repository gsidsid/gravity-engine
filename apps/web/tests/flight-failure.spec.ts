import { expect, test } from 'playwright/test'

const flight = 'http://127.0.0.1:5195/sandbox.html?flight=station'

test('a World jump accepted after WebGPU fails reopens the chosen destination', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    if (new URLSearchParams(location.search).get('start') === 'orbit') {
      // Distinguish a fresh launch from merely rewriting the URL.
      Object.defineProperty(navigator, 'gpu', { value: undefined })
      return
    }
    const adapter = Promise.withResolvers<null>()
    navigator.gpu.requestAdapter = () => adapter.promise
    const send = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (job: unknown) {
      const request = job as { kind?: string, setup?: { start?: string } }
      if (request?.kind === 'reset' && request.setup?.start === 'orbit') {
        // Keep the real placement check behind the terminal launch fault.
        Worker.prototype.postMessage = send
        Object.assign(window, { sendJump: () => this.postMessage(job) })
        adapter.resolve(null)
        return
      }
      return Reflect.apply(send, this, arguments)
    }
  })
  await page.goto(flight)
  const canvas = page.locator('#space')
  await expect(canvas).toHaveAttribute('data-state', 'loading', { timeout: 20_000 })
  await page.locator('.loading').getByRole('button', { name: 'World' }).click()
  const world = page.getByRole('dialog', { name: 'World' })
  await world.getByLabel('Destination').selectOption('forest')
  await world.getByRole('button', { name: 'Orbit', exact: true }).click()
  await world.getByRole('button', { name: 'Jump to location' }).click()
  await expect(world.getByText('Checking location…')).toBeVisible()
  await expect(canvas).toHaveAttribute('data-state', 'failed', { timeout: 25_000 })
  await page.evaluate(() => (window as Window & { sendJump(): void }).sendJump())
  await expect(page.locator('.fault')).toContainText('WebGPU requires', { timeout: 25_000 })
  const destination = new URL(page.url()).searchParams
  expect(destination.get('flight')).toBe('forest')
  expect(destination.get('start')).toBe('orbit')
  await expect(page.locator('.loading')).toHaveCount(0)
})

for (const failure of ['material', 'compute', 'camera', 'cloud', 'unsupported']) {
  test('flight reports launch failure for ' + failure, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 640, height: 360 })
    await page.addInitScript(mode => {
      if (mode === 'unsupported') {
        Object.defineProperty(navigator, 'gpu', { value: undefined })
        return
      }
      if (mode === 'material') {
        const send = Worker.prototype.postMessage
        Worker.prototype.postMessage = function (job: unknown) {
          const request = job as { kind?: string }
          // Hold the first real observation behind the material failure.
          // A late worker reply must never reset the stopped display.
          if (request?.kind === 'reset') {
            const hold = (event: MessageEvent) => {
              if (event.data?.kind !== 'tick') return
              this.removeEventListener('message', hold, true)
              event.stopImmediatePropagation()
              Object.assign(window, {
                releaseTick: () => this.dispatchEvent(new MessageEvent('message', { data: event.data })),
              })
            }
            this.addEventListener('message', hold, true)
          }
          return Reflect.apply(send, this, arguments)
        }
        // Exercise the actual WGSL compiler and Babylon error observer.
        // The unresolved identifier distinguishes this from a device loss.
        const create = GPUDevice.prototype.createShaderModule
        GPUDevice.prototype.createShaderModule = function (descriptor) {
          if (descriptor.label !== 'fragment') return create.call(this, descriptor)
          GPUDevice.prototype.createShaderModule = create
          return create.call(this, { ...descriptor, code: descriptor.code + '\nconst fault = rejected_flight_material;' })
        }
      } else if (mode === 'camera') {
        const create = GPUDevice.prototype.createRenderPipelineAsync
        GPUDevice.prototype.createRenderPipelineAsync = function (detail) {
          if (detail.label === 'RaySynapse • planetary surfaces') return Promise.reject(Error('Rejected flight camera'))
          return create.call(this, detail)
        }
      } else {
        const label = mode === 'cloud' ? 'Cloud base' : 'Light • contact and sunlight'
        const create = GPUDevice.prototype.createComputePipelineAsync
        GPUDevice.prototype.createComputePipelineAsync = function (detail) {
          if (detail.label === label) return Promise.reject(Error('Rejected flight ' + mode))
          return create.call(this, detail)
        }
      }
    }, failure)
    const unhandled: string[] = []
    page.on('pageerror', error => unhandled.push(error.message))
    await page.goto(flight)
    const canvas = page.locator('#space')
    await expect(canvas).toHaveAttribute('data-state', 'failed', { timeout: 90_000 })
    if (failure === 'material') {
      await page.waitForFunction(() => 'releaseTick' in window)
      await page.evaluate(() => (window as Window & { releaseTick(): void }).releaseTick())
    }
    const problem = page.locator('.fault')
    const expected = failure === 'unsupported' ? 'WebGPU requires' :
      failure === 'material' ? 'rejected_flight_material' : 'Rejected flight ' + failure
    await expect(problem).toContainText(expected)
    await expect(problem.getByRole('button', { name: 'Reload' })).toBeVisible()
    await expect(page.locator('.loading')).toHaveCount(0)
    await page.evaluate(() => new Promise<void>(done =>
      requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    await expect(canvas).toHaveAttribute('data-state', 'failed')
    expect(unhandled).toEqual([])
  })
}
