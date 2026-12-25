import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { runBrowser, revision, contextRecovery } from './browser.mjs'
import assets from '../src/assets.json' with { type: 'json' }
import fixture from '../content/orbit.json' with { type: 'json' }

if (
  digestFile('content/relay.json') !== assets.definition ||
  assets.maps.some((m) => digestFile('public/' + m.file) !== m.sha256)
)
  throw Error('Stale asset manifest. Run npm run pack first.')
function digestFile(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}
const source = revision()
const start = performance.now()
const build = spawnSync(
  process.execPath,
  ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'error'],
  { stdio: 'inherit' },
)
if (build.status !== 0) throw Error('Vite failed')
const build_ms = performance.now() - start
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const wasm = readFileSync('src/pkg/gravity_bg.wasm')
const {
  viewport: [width, height],
} = fixture
const results = {
  revision: source,
  wasm_sha256: digest(wasm),
  wasm_gzip_bytes: gzipSync(wasm).length,
  fixture,
  command: 'npm run capture',
  build_ms,
  model: assets.model,
  assertions: [],
}
function checked(condition, name) {
  assert(condition, name)
  results.assertions.push(name)
}
await runBrowser(
  async ({ page, start, browser, url }) => {
    await page.goto(url)
    await page.waitForSelector('canvas[data-status=ready]')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => Number(document.querySelector('canvas').dataset.frame) > 10)
    const canvas = page.locator('canvas')
    const state = await canvas.evaluate((c) => ({ ...c.dataset }))
    const ready_ms = performance.now() - start
    checked(state.atUs === fixture.at_us, 'fixture time')
    checked(state.model === assets.model.sha256, 'pinned GLB')
    checked((await page.locator('body').evaluate((el) => el.scrollWidth)) === width, 'viewport width')
    const ship = JSON.parse(state.ship)
    checked(ship.visible && ship.x > 0 && ship.y > 0, 'projected model')
    const backend = await canvas.evaluate((c) => {
      const gl = c.getContext('webgl2')
      return {
        width: gl.drawingBufferWidth,
        height: gl.drawingBufferHeight,
        device: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      }
    })
    const capture = await page.screenshot({ path: 'artifacts/orbit.png' })
    const by = (name) => page.getByRole('button', { name, exact: true })
    const download = page.waitForEvent('download')
    await page.getByTitle('Export observation').click()
    const exported = JSON.parse(readFileSync(await (await download).path()))
    const view = exported.observation
    checked(
      view.at_us === fixture.at_us && view.path_m.length === 513 * 3,
      'exported observation and horizon',
    )
    checked(Math.abs(Math.hypot(...view.position_m) - view.radius_m) < 0.001, 'SI radius')
    checked(
      Math.abs(Math.hypot(...view.path_m.slice(0, 3)) - 6371000 - fixture.plan.altitude_m) < 0.001,
      'periapsis',
    )
    const digits = Math.round((view.radius_m - 6371000) / 1000).toLocaleString('en-US')
    checked(
      (await page.locator('.height').textContent()).startsWith(digits),
      'altitude telemetry matches observation',
    )
    const intervals = await page.evaluate(async () => {
      const ts = []
      for (let i = 0; i < 90; i++) ts.push(await new Promise(requestAnimationFrame))
      return ts
        .slice(1)
        .map((t, i) => t - ts[i])
        .sort((a, b) => a - b)
    })
    await canvas.click({ position: { x: ship.x, y: ship.y } })
    await page.waitForSelector('canvas[data-mode=Vehicle]')
    await page.screenshot({ path: 'artifacts/vehicle.png' })
    await by('Orbit').click()
    await page.waitForSelector('canvas[data-mode=Orbit]')
    results.assertions.push('real mesh selection and second view')
    await by('Play').click()
    await page.waitForFunction(
      (t) => Number(document.querySelector('canvas').dataset.atUs) > t,
      Number(state.atUs),
    )
    await by('Pause').click()
    await page.getByTitle('Return to periapsis').click()
    await page.waitForSelector('canvas[data-at-us="0"]')
    await page.waitForFunction(() => document.querySelector('.height').textContent.startsWith('1,350'))
    results.assertions.push('play, pause and exact seek')
    await page.getByLabel('Periapsis altitude in km').fill('1750')
    await by('Apply orbit').click()
    await page.waitForSelector('canvas[data-generation="2"]')
    await page.waitForFunction(() => document.querySelector('.height').textContent.startsWith('1,750'))
    results.assertions.push('typed edit reaches new WASM generation')
    await page.getByTitle('View layers').click()
    await by('Reduced detail').click()
    await page.waitForFunction(() => document.querySelector('canvas').width < window.innerWidth * 0.65)
    await page.getByTitle('View layers').click()
    await contextRecovery(page)
    checked((await canvas.getAttribute('data-at-us')) === '0', 'context restored at same epoch')
    await page.setViewportSize({ width: 393, height: 852 })
    await page.reload()
    await page.waitForSelector('canvas[data-status=ready]')
    await page.evaluate(() => document.fonts.ready)
    checked(await page.locator('body').evaluate((el) => el.scrollWidth === 393), 'mobile viewport')
    await page.screenshot({ path: 'artifacts/mobile.png' })
    checked(revision() === source, 'inputs unchanged')
    Object.assign(results, {
      browser: browser.version(),
      backend,
      ready_ms,
      frame_interval_ms: { p50: intervals[44], p95: intervals[84], max: intervals[88], count: 89 },
      ship,
      observation: { ...view, path_m: undefined },
      capture_sha256: digest(capture),
    })
  },
  { width, height, built: true },
)
writeFileSync('artifacts/capture.json', JSON.stringify(results, null, 2) + '\n')
console.log(JSON.stringify(results))
