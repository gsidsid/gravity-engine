import { test, expect, type Page } from 'playwright/test'

test('failed module worker holds controls until a fresh WASM generation arrives', async ({ page }) => {
  await page.route(
    '**/assets/orbit.worker-*.js',
    (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: "throw new Error('isolated startup fault')",
      }),
    { times: 1 },
  )
  await page.goto('http://127.0.0.1:5195')
  const play = page.getByRole('button', { name: 'Play', exact: true })
  const retry = page.getByRole('button', { name: 'Retry', exact: true })
  await expect(retry).toBeVisible()
  await expect(page.getByText('Worker unavailable')).toBeVisible()
  await expect(play).toBeDisabled()
  await expect(page.getByTitle('Export observation')).toBeDisabled()
  await retry.click()
  const canvas = page.locator('canvas')
  await expect(canvas).toHaveAttribute('data-generation', '2', { timeout: 15000 })
  await expect(canvas).toHaveAttribute('data-status', 'ready', { timeout: 15000 })
  await expect(canvas).toHaveAttribute('data-at-us', '0')
  await expect(retry).toBeHidden()
  await expect(page.getByTitle('Export observation')).toBeEnabled()
  await play.click()
  await page.waitForFunction(() => Number(document.querySelector('canvas')!.dataset.atUs) > 0)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
})

const URL = 'http://127.0.0.1:5195'
const reload = (page: Page) => page.getByRole('button', { name: 'Reload', exact: true })
const frame = (page: Page) =>
  page.evaluate(() => Number(document.querySelector('canvas')!.dataset.frame))
/** The readings do not depend on graphics. */
async function readingsRun(page: Page) {
  const readings = page.locator('aside')
  const before = await readings.innerText()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(() => readings.innerText()).not.toBe(before)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
}

/** Hold back the ship model, and return a function that lets it through. */
async function holdModel(page: Page) {
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  await page.route('**/*.glb*', async (route) => {
    await held
    await route.continue()
  })
  return release
}
const loseContext = (page: Page) =>
  page.evaluateHandle(() => {
    const canvas = document.querySelector('canvas')!
    const context = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!
    context.loseContext()
    return context
  })

test('graphics lost while the scene loads say so, and come back', async ({ page }) => {
  test.setTimeout(60000)
  const release = await holdModel(page)
  await page.goto(URL)
  const canvas = page.locator('canvas')
  await expect(canvas).toHaveAttribute('data-graphics', 'webgl2')
  // Lost and back before the ship arrives: still loading.
  let context = await loseContext(page)
  await expect(page.getByText('Graphics interrupted')).toBeVisible()
  await context.evaluate((c) => c.restoreContext())
  await expect(page.getByText('Loading scene')).toBeVisible()
  // Lost again, and the ship arrives meanwhile.
  context = await loseContext(page)
  await expect(page.getByText('Graphics interrupted')).toBeVisible()
  const loaded = page.waitForResponse('**/*.glb*')
  release()
  await loaded
  await expect(page.getByText('Graphics did not come back')).toBeVisible({ timeout: 15000 })
  await expect(reload(page)).toBeVisible()
  await context.evaluate((c) => c.restoreContext())
  await expect(page.locator('.message')).toBeHidden()
  await expect.poll(() => frame(page)).toBeGreaterThan(5)
})

test('a view and layers chosen before the scene loads take effect', async ({ page }) => {
  const release = await holdModel(page)
  await page.goto(URL)
  await expect(page.getByText('Loading scene')).toBeVisible()
  await page.getByTitle('View layers').click()
  await page.getByRole('button', { name: 'Labels', exact: true }).click()
  await page.getByRole('button', { name: 'Vehicle', exact: true }).click()
  release()
  const canvas = page.locator('canvas')
  await expect(canvas).toHaveAttribute('data-status', 'ready', { timeout: 15000 })
  await expect(canvas).toHaveAttribute('data-mode', 'Vehicle')
  await page.getByRole('button', { name: 'Orbit', exact: true }).click()
  await expect(canvas).toHaveAttribute('data-mode', 'Orbit')
  // The labels have no size of their own, so look at the attribute.
  const labels = page.locator('.anchor:not([hidden])')
  await expect(labels).toHaveCount(0)
  await page.getByRole('button', { name: 'Labels', exact: true }).click()
  await expect(labels).not.toHaveCount(0)
})

test('a scene that never loads says so, and goes on when it does load', async ({ page }) => {
  test.setTimeout(60000)
  const release = await holdModel(page)
  await page.goto(URL)
  await expect(page.getByText('Loading scene')).toBeVisible()
  await expect(reload(page)).toBeHidden()
  await expect(page.getByText('The scene has not loaded')).toBeVisible({ timeout: 25000 })
  await expect(page.getByText('Loading scene')).toBeHidden()
  await expect(reload(page)).toBeVisible()
  await readingsRun(page)
  release()
  await expect(page.locator('canvas')).toHaveAttribute('data-status', 'ready', { timeout: 15000 })
  await expect(page.locator('.message')).toBeHidden()
})

test('lost graphics that do not come back offer a reload', async ({ page }) => {
  test.setTimeout(90000)
  await page.goto(URL)
  const canvas = page.locator('canvas')
  await expect(canvas).toHaveAttribute('data-status', 'ready', { timeout: 15000 })
  await expect(page.locator('.message')).toBeHidden()
  const context = await page.evaluateHandle(() =>
    document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!,
  )
  // A quick recovery shows no button.
  await context.evaluate((c) => c.loseContext())
  await expect(page.getByText('Graphics interrupted')).toBeVisible()
  await expect(reload(page)).toBeHidden()
  await context.evaluate((c) => c.restoreContext())
  await expect(canvas).toHaveAttribute('data-status', 'restored')
  await expect(page.locator('.message')).toBeHidden()
  // Each loss has its own wait of ten seconds.
  await page.waitForTimeout(6000)
  await expect(page.locator('.message')).toBeHidden()
  await context.evaluate((c) => c.loseContext())
  await page.waitForTimeout(7000)
  await expect(page.getByText('Graphics interrupted')).toBeVisible()
  await expect(page.getByText('Graphics did not come back')).toBeVisible({ timeout: 15000 })
  await readingsRun(page)
  // A late recovery clears the message, and drawing goes on.
  await context.evaluate((c) => c.restoreContext())
  await expect(page.locator('.message')).toBeHidden()
  const at = await frame(page)
  await expect.poll(() => frame(page)).toBeGreaterThan(at + 5)
  // The next loss starts a new wait.
  await context.evaluate((c) => c.loseContext())
  await expect(page.getByText('Graphics interrupted')).toBeVisible()
  await expect(reload(page)).toBeHidden()
  await reload(page).click({ timeout: 15000 })
  await expect(canvas).toHaveAttribute('data-status', 'ready', { timeout: 15000 })
  await expect(page.locator('.message')).toBeHidden()
})
