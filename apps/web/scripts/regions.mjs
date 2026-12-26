// A ship enters and leaves a region with a slower clock, seen through the real browser kit.
// The server's messages are made up, so this needs neither a database nor a world.
//   tools/wasm.sh predictive,foresight apps/host/sdk/pkg
//   node apps/web/scripts/regions.mjs
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, preview } from 'vite'
import react from '@vitejs/plugin-react'
import { faint, largeText } from '../tests/reader.ts'
import { chromium } from 'playwright'

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const root = join(web, 'tests/region')
const artifacts = join(web, 'artifacts/regions')
mkdirSync(artifacts, { recursive: true })
const outDir = mkdtempSync(join(tmpdir(), 'gravity-regions-'))
const config = { root, configFile: false, logLevel: 'error', plugins: [react()], worker: { format: 'es' } }
const badge = (page) => page.locator('.pace')
const news = (page) => page.locator('.pace-news').textContent()
let server, browser

async function open(page, url) {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await page.waitForFunction(() => window.kit)
  await page.evaluate(() => window.kit.follow())
  await page.evaluate(() => document.fonts.ready)
  return errors
}
const enter = (page, speed, behind = 0) =>
  page.evaluate(([speed, behind]) => window.kit.feed().enter(speed, behind), [speed, behind])
const text = (page, wanted) =>
  page.waitForFunction((w) => document.querySelector('.pace')?.textContent === w, wanted, { timeout: 5000 })

try {
  await build({ ...config, build: { outDir, target: 'es2022', emptyOutDir: true } })
  server = await preview({ ...config, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
  const url = server.resolvedUrls.local[0]
  browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = await open(page, url)

  const joined = await page.evaluate(() => window.kit.feed().joined)
  assert.equal(joined.filter((f) => f === 'regions.1').length, 1, 'the kit names the feature once')
  assert.equal(await badge(page).count(), 0, 'nothing shows at normal speed')
  assert.equal(await news(page), '')

  // Into a region whose clock is two seconds behind, in the middle of everything else.
  const crossed = await page.evaluate(async () => {
    const { state, feed, project, forecast, current } = window.kit
    const { link } = state
    await link.until(() => link.worldTime(), 4000)
    const before = link.cut
    const { source } = forecast(before, 1n, [{ atUs: before.frame.atUs }]).request
    const kept = current(source, before)
    const asked = link.lookup('asked-before')
    feed().enter(35, 2)
    const after = link.cut
    const stale = !current(source, { ...before, moves: after.moves })
    const lost = link.worldTime() === undefined
    await link.until(() => link.worldTime(), 4000)
    const time = link.worldTime()
    return {
      kept,
      stale,
      lost,
      moves: after.moves,
      back: Number(before.frame.atUs - after.frame.atUs) / 1e6,
      apart: Math.abs(Number(time.atUs - link.cut.frame.atUs)) - time.errorUs,
      ship: String(project(after).ship.subject),
      receipt: (await asked).outcome,
    }
  })
  assert.ok(crossed.back > 1.8 && crossed.back < 2.1, `the clock went back by ${crossed.back} s`)
  assert.ok(crossed.kept && crossed.stale, 'a forecast from the other clock is out of date')
  assert.ok(crossed.lost, 'the old estimate of the time is gone')
  assert.ok(crossed.apart <= 100_000, `the new estimate is ${crossed.apart} us off`)
  assert.deepEqual([crossed.moves, crossed.ship, crossed.receipt], [1, '1', 'UNKNOWN'])

  await text(page, '35% speed')
  assert.equal(await news(page), 'Time runs slowly here')
  await page.screenshot({ path: join(artifacts, 'slow.png') })
  await page.evaluate(() => (window.kit.feed().speed = 5))
  await text(page, '5% speed')
  await page.evaluate(() => (window.kit.feed().speed = 95))
  await text(page, '95% speed')

  // Back in the sky, at the time of the universe.
  await page.evaluate(() => window.kit.feed().leave())
  await badge(page).waitFor({ state: 'detached' })
  assert.equal(await news(page), '')
  await page.waitForTimeout(500)
  const end = await page.evaluate(() => {
    const { steps, closed, frames, link } = window.kit.state
    return { steps, closed, frames, moves: link.cut.moves, speed: link.cut.frame.speed }
  })
  assert.deepEqual([end.closed, end.moves, end.speed], ['', 2, 0])
  assert.ok(end.steps.within < 0.1 && end.steps.between < 0.5, `ships jumped: ${JSON.stringify(end.steps)} m`)

  // A Welcome to something else is still refused.
  const refused = await page.evaluate(async () => {
    const { state, feed } = window.kit
    feed().welcome('other rules')
    return state.closed
  })
  assert.equal(refused, 'negotiation failed')
  assert.deepEqual(errors, [])

  // Readable with a reader's own settings.
  for (const media of [{ contrast: 'more' }, { forcedColors: 'active', colorScheme: 'light' }]) {
    const page = await browser.newPage()
    await page.emulateMedia(media)
    await open(page, url)
    await enter(page, 35)
    await text(page, '35% speed')
    assert.deepEqual(await faint(page, media.contrast ? 7 : 4.5, 'canvas'), [], JSON.stringify(media))
    await page.screenshot({ path: join(artifacts, media.contrast ? 'contrast.png' : 'forced.png') })
    await page.close()
  }
  for (const width of [1280, 360])
    await largeText({ width, height: 720 }, async (page) => {
      await open(page, url)
      await enter(page, 35)
      await text(page, '35% speed')
      const seen = await badge(page).evaluate((el) => {
        const { left, right, bottom } = el.getBoundingClientRect()
        const whole = left >= 0 && right <= innerWidth && bottom <= innerHeight
        return { whole, size: parseFloat(getComputedStyle(el).fontSize) }
      })
      assert.deepEqual(seen, { whole: true, size: 26 }, `large text at ${width}`)
      await page.screenshot({ path: join(artifacts, `large-${width}.png`) })
    })
  console.log(JSON.stringify({ browser: browser.version(), crossed, end }))
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
