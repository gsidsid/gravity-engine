// The orbit page with a reader's own settings: text at twice the size, more
// contrast, a forced palette and reduced motion.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, expect, test, type Page } from 'playwright/test'

const url = process.env.GRAVITY_WEB_URL ?? 'http://127.0.0.1:5195'

async function open(page: Page) {
  await page.goto(url)
  await expect(page.locator('canvas')).toHaveAttribute('data-status', 'ready', { timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
}

/** Names of visible controls that a pointer cannot reach, even after scrolling. */
const unreachable = (page: Page, scope: string) =>
  page.locator(scope).evaluateAll((nodes) =>
    nodes
      .filter((el) => {
        if (!el.checkVisibility()) return false
        el.scrollIntoView({ block: 'center', inline: 'center' })
        const b = el.getBoundingClientRect()
        const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
        const inside =
          b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1
        const cut = el.tagName === 'BUTTON' && el.scrollWidth > el.clientWidth + 1
        return !inside || cut || !(hit && el.contains(hit))
      })
      .map((el) => el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent),
  )

/** Visible text whose contrast with what is behind it is below the limit, and icons below 3. */
const faint = (page: Page, limit: number) =>
  page.evaluate((limit) => {
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const rgba = (color: string) => {
      probe.clearRect(0, 0, 1, 1)
      probe.fillStyle = color
      probe.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data
      return [r, g, b, a / 255]
    }
    const over = (top: number[], under: number[]) =>
      [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]))
    const light = (c: number[]) => {
      const [r, g, b] = c.map((v) =>
        v / 255 <= 0.04045 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4,
      )
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const found = []
    const items: [Element, string, number][] = []
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) {
      const text = walk.currentNode.textContent!.trim()
      if (text) items.push([walk.currentNode.parentElement!, text, limit])
    }
    for (const el of document.querySelectorAll('svg'))
      items.push([el, (el.parentElement!.title || el.parentElement!.textContent) + ' icon', 3])
    for (const [el, name, least] of items) {
      if (!el.checkVisibility()) continue
      if (el.closest('button:disabled, option')) continue
      const layers = []
      for (let e: Element | null = el; e; e = e.parentElement)
        layers.unshift(rgba(getComputedStyle(e).backgroundColor))
      const back = layers.reduce((under, top) => over(top, under), [0, 0, 0])
      const front = over(rgba(getComputedStyle(el).color), back)
      const [a, b] = [light(front), light(back)].sort((x, y) => y - x)
      const ratio = (a + 0.05) / (b + 0.05)
      if (ratio < least) found.push(name + ' ' + ratio.toFixed(2))
    }
    return found
  }, limit)

for (const [width, height] of [
  [1440, 900],
  [1280, 720],
] as const)
  test(`text at 200% keeps every control in reach at ${width} by ${height}`, async () => {
    // Chrome's own text size setting. A style added to the page would skip the media queries.
    const profile = mkdtempSync(join(tmpdir(), 'gravity-text-'))
    mkdirSync(join(profile, 'Default'))
    writeFileSync(
      join(profile, 'Default', 'Preferences'),
      JSON.stringify({ webkit: { webprefs: { default_font_size: 32 } } }),
    )
    const context = await chromium.launchPersistentContext(profile, {
      channel: process.env.GRAVITY_BROWSER ?? 'chrome',
      viewport: { width, height },
    })
    try {
      const page = context.pages()[0]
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
    } finally {
      await context.close()
      rmSync(profile, { recursive: true, force: true })
    }
  })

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
  const moving = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('*')]
        .filter((el) => {
          const s = getComputedStyle(el)
          return s.animationName !== 'none' || s.transitionDuration.split(', ').some((d) => d !== '0s')
        })
        .map((el) => el.className),
    )
  await page.getByTitle('View layers').click()
  expect(await moving()).toEqual([])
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
