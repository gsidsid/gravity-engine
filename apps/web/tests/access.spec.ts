// The orbit page with a reader's own settings: text at twice the size, more
// contrast, a forced palette and reduced motion.
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from 'playwright/test'
import { faint, largeText, moving, unreachable } from './reader'

const url = process.env.GRAVITY_WEB_URL ?? 'http://127.0.0.1:5195'

async function open(page: Page) {
  await page.goto(url)
  await expect(page.locator('canvas')).toHaveAttribute('data-status', 'ready', { timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
}

for (const [width, height] of [
  [1440, 900],
  [1280, 720],
] as const)
  test(`text at 200% keeps every control in reach at ${width} by ${height}`, () =>
    largeText({ width, height }, async (page) => {
      await open(page)
      const size = (selector: string) =>
        page.locator(selector).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
      expect(await size('html')).toBe(32)
      expect(await size('.wordmark')).toBeGreaterThanOrEqual(32)

      const panel = page.locator('aside')
      if (!(await panel.isVisible())) await page.getByTitle('Toggle instruments').click()
      await expect(panel).toBeVisible()
      expect(await unreachable(page, 'nav button, aside button, aside input, footer button')).toEqual(
        [],
      )
      await page.getByTitle('Toggle instruments').click()
      await expect(panel).toBeHidden()
      const scene = 'nav button, .switcher button, .tools button, footer button, footer input'
      expect(await unreachable(page, scene)).toEqual([])
      await page.getByTitle('View layers').click()
      expect(await unreachable(page, '.layers button')).toEqual([])
      await page.getByTitle('View layers').click()
      await page.getByTitle('Playback speed').click()
      expect(await unreachable(page, '.speeds button')).toEqual([])
      await page.getByTitle('Playback speed').click()
      await page.getByTitle('Open shared relay').click()
      await expect(page.locator('.relay')).toBeVisible()
      expect(await unreachable(page, '.relay button, .relay select')).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }))

test('text is readable, and more so when more contrast is asked for', async ({ page }) => {
  await open(page)
  await page.getByTitle('View layers').click()
  expect(await faint(page, 4.5)).toEqual([])
  await page.emulateMedia({ contrast: 'more' })
  expect(await faint(page, 7)).toEqual([])
  const pressed = page.locator('.switcher button[aria-pressed=true]')
  await expect(pressed).toHaveCSS('outline-style', 'solid')
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`a forced ${colorScheme} palette keeps text and pressed buttons clear`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme })
    await open(page)
    await page.getByTitle('View layers').click()
    expect(await faint(page, 4.5)).toEqual([])
    const back = (name: string) =>
      page
        .getByRole('button', { name, exact: true })
        .evaluate((el) => getComputedStyle(el).backgroundColor)
    // The page's own dark shade would also differ, so compare with a button that has none.
    expect(await back('Orbit')).toBe(await back('Orbit path'))
    expect(await back('Orbit')).not.toBe(await back('Vehicle'))
    await page.getByRole('button', { name: 'Vehicle', exact: true }).click()
    await expect(page.locator('canvas')).toHaveAttribute('data-mode', 'Vehicle')
    expect(await back('Orbit')).not.toBe(await back('Vehicle'))
  })

test('reduced motion stops transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await page.getByTitle('View layers').click()
  expect(await moving(page)).toEqual([])
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('no setting changes the computed orbit', async ({ page }) => {
  const result = async () => {
    await open(page)
    await page.getByRole('slider', { name: 'Orbit time' }).fill('1234567890')
    await expect(page.locator('canvas')).not.toHaveAttribute('data-at-us', '0')
    const saved = page.waitForEvent('download')
    await page.getByTitle('Export observation').click()
    return readFileSync(await (await saved).path(), 'utf8')
  }
  const plain = await result()
  await page.emulateMedia({ contrast: 'more', forcedColors: 'active', reducedMotion: 'reduce' })
  expect(await result()).toBe(plain)
})
