import { test, expect, type Page } from 'playwright/test'

// Turning the orbit camera with a real mouse. The canvas reports where it drew the ship, so a
// changed place on the screen means that the camera moved.
const URL = 'http://127.0.0.1:5195/'
type Point = { x: number; y: number }

async function open(page: Page, query = '') {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(URL + query)
  await expect(page.locator('canvas')).toHaveAttribute('data-status', 'ready', { timeout: 15000 })
}
const ship = (page: Page) =>
  page.evaluate(() => JSON.parse(document.querySelector('canvas')!.dataset.ship!) as Point)
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
/** Wait until `n` more frames are drawn. */
async function frames(page: Page, n: number) {
  const from = await page.evaluate(() => Number(document.querySelector('canvas')!.dataset.frame))
  await page.waitForFunction(
    (to) => Number(document.querySelector('canvas')!.dataset.frame) >= to,
    from + n,
  )
}
/** Drag from the middle of the Earth. Return the ship's place at the last move and after a while. */
async function drag(page: Page, dx = 120, dy = 20) {
  const box = (await page.locator('canvas').boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 12 })
  await frames(page, 3)
  const stopped = await ship(page)
  await page.mouse.up()
  await frames(page, 90)
  return { stopped, end: await ship(page) }
}

for (const [name, query, broken] of [
  ['WebGL 2', '', false],
  ['WebGPU, or WebGL 2 where it is missing', '?graphics=webgpu', false],
  ['WebGL 2 after a failed WebGPU start', '?graphics=webgpu', true],
] as const)
  test(`a drag turns the camera with ${name}`, async ({ page }) => {
    if (broken)
      await page.addInitScript(() => {
        if (navigator.gpu) navigator.gpu.requestAdapter = async () => null
      })
    await open(page, query)
    const start = await ship(page)
    const { end } = await drag(page)
    expect(apart(start, end)).toBeGreaterThan(60)
    // The drag ended on the Earth. Only a click there puts the view back.
    const box = (await page.locator('canvas').boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await frames(page, 5)
    expect(apart(start, await ship(page))).toBeLessThan(1)
  })

test('a click on the canvas closes the menu, leaves a field and keeps the keys working', async ({
  page,
}) => {
  await open(page)
  const box = (await page.locator('canvas').boundingBox())!
  const sky = [box.x + 40, box.y + 300] as const
  await page.getByTitle('View layers').click()
  await page.mouse.click(...sky)
  await expect(page.getByTitle('View layers')).toHaveAttribute('aria-expanded', 'false')
  const field = page.locator('input:visible').first()
  await field.focus()
  await page.mouse.click(...sky)
  await expect(field).not.toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
})

test('with reduced motion the camera stops with the pointer and goes as far', async ({ page }) => {
  await open(page)
  const start = await ship(page)
  const normal = await drag(page)
  expect(apart(normal.stopped, normal.end)).toBeGreaterThan(10)
  // The setting also counts when it changes while the page is open.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.keyboard.press('f')
  await frames(page, 5)
  expect(apart(start, await ship(page))).toBeLessThan(1)
  const calm = await drag(page)
  expect(apart(calm.stopped, calm.end)).toBeLessThan(0.01)
  expect(apart(normal.end, calm.end)).toBeLessThan(5)
  // One notch of the wheel zooms at once, and as far.
  await page.mouse.wheel(0, 100)
  await frames(page, 5)
  const zoomed = await ship(page)
  await frames(page, 60)
  expect(apart(zoomed, await ship(page))).toBeLessThan(0.01)
  expect(apart(calm.end, zoomed)).toBeGreaterThan(10)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.keyboard.press('f')
  await frames(page, 5)
  await drag(page)
  await page.mouse.wheel(0, 100)
  await frames(page, 90)
  expect(apart(zoomed, await ship(page))).toBeLessThan(5)
})
