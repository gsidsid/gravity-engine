import { test, expect } from 'playwright/test'
import preset from '../content/orbit.json' with { type: 'json' }
for (const [name, width, height] of [
  ['orbit', 1440, 900],
  ['mobile', 393, 852],
] as const) {
  test(name + ' reference frame', async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('http://127.0.0.1:5195')
    const canvas = page.locator('canvas')
    await expect(canvas).toHaveAttribute('data-status', 'ready', { timeout: 15000 })
    await expect(canvas).toHaveAttribute('data-at-us', preset.at_us)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => Number(document.querySelector('canvas')!.dataset.frame) > 10)
    const boxes = await page
      .locator('.anchor button:visible')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))
    expect(boxes.length).toBe(3)
    for (const box of boxes) {
      expect(box.left).toBeGreaterThanOrEqual(0)
      expect(box.right).toBeLessThanOrEqual(width)
      for (const other of boxes)
        if (other !== box) {
          expect(
            box.bottom <= other.top ||
              box.top >= other.bottom ||
              box.left >= other.right ||
              box.right <= other.left,
          ).toBeTruthy()
        }
    }
    await expect(page).toHaveScreenshot(name + '.png', { maxDiffPixelRatio: 0.001, threshold: 0.12 })
  })
}
