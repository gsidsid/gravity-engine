// What the accessibility checks of both pages share.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, type Page } from 'playwright/test'

/** Run with Chrome's own text size at 200%. A style added to the page would skip the media queries. */
export async function largeText(
  viewport: { width: number; height: number },
  run: (page: Page) => Promise<void>,
) {
  const profile = mkdtempSync(join(tmpdir(), 'gravity-text-'))
  mkdirSync(join(profile, 'Default'))
  writeFileSync(
    join(profile, 'Default', 'Preferences'),
    JSON.stringify({ webkit: { webprefs: { default_font_size: 32 } } }),
  )
  const context = await chromium.launchPersistentContext(profile, {
    channel: process.env.GRAVITY_BROWSER ?? 'chrome',
    viewport,
  })
  try {
    await run(context.pages()[0])
  } finally {
    await context.close()
    rmSync(profile, { recursive: true, force: true })
  }
}

/** Elements that still have an animation or a transition. */
export const moving = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('*')]
      .filter((el) => {
        const s = getComputedStyle(el)
        return s.animationName !== 'none' || s.transitionDuration.split(', ').some((d) => d !== '0s')
      })
      .map((el) => el.getAttribute('class')),
  )

/** Names of visible controls that a pointer cannot reach, even after scrolling. */
export const unreachable = (page: Page, scope: string) =>
  page.locator(scope).evaluateAll((nodes) =>
    nodes
      .filter((el) => {
        if (!el.checkVisibility()) return false
        el.scrollIntoView({ block: 'center', inline: 'center' })
        const b = el.getBoundingClientRect()
        const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
        const inside =
          b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1
        const cut = el.tagName === 'BUTTON' && el.textContent && el.scrollWidth > el.clientWidth + 1
        return !inside || cut || !(hit && el.contains(hit))
      })
      .map((el) => el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent),
  )

/**
 * Visible text whose contrast with what is behind it is below the limit, and icons below 3.
 * Leave out what lies on a drawing, since only the page's own backgrounds are known here.
 */
export const faint = (page: Page, limit: number, drawn = '') =>
  page.evaluate(
    ([limit, drawn]) => {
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
        if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        if (el.closest('button:disabled, option') || (drawn && el.closest(drawn))) continue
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
    },
    [limit, drawn] as const,
  )
