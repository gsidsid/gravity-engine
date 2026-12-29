import { expect, test } from 'playwright/test'

const flight = 'http://127.0.0.1:5195/sandbox.html?flight=station'

for (const failure of ['material', 'compute', 'cloud', 'unsupported']) {
  test('flight reports launch failure for ' + failure, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 640, height: 360 })
    await page.addInitScript(mode => {
      if (mode === 'unsupported') {
        Object.defineProperty(navigator, 'gpu', { value: undefined })
        return
      }
      // A failed job is different from failing to start the compiler.
      // Inject the first reply only after the real worker is ready.
      if (mode === 'material') {
        const send = Worker.prototype.postMessage
        Worker.prototype.postMessage = function (job: unknown) {
          const request = job as { id?: number, stage?: string, source?: string }
          if (request?.stage === 'fragment' && request.source && request.id) {
            Worker.prototype.postMessage = send
            const data = { id: request.id, error: 'Rejected flight material' }
            queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data })))
            return
          }
          return Reflect.apply(send, this, arguments)
        }
      } else {
        const label = mode === 'cloud' ? 'Cloud base' : 'Light • temporal resolve'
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
    const problem = page.locator('.fault')
    await expect(problem).toContainText(failure === 'unsupported' ? 'WebGPU requires' : 'Rejected flight ' + failure)
    await expect(problem.getByRole('button', { name: 'Reload' })).toBeVisible()
    await expect(page.locator('.loading')).toHaveCount(0)
    await page.evaluate(() => new Promise<void>(done =>
      requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    await expect(canvas).toHaveAttribute('data-state', 'failed')
    expect(unhandled).toEqual([])
  })
}
