import { runBrowser, contextRecovery } from './browser.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import assets from '../src/assets.json' with { type: 'json' }

await runBrowser(
  async ({ page, url, start, browser }) => {
    await page.goto(url + '/compat.html')
    const canvas = page.locator('canvas')
    await page.waitForSelector('canvas[data-status=ready]', { timeout: 45000 })
    const first_ms = performance.now() - start
    assert.equal(await canvas.getAttribute('data-asset'), assets.model.sha256)
    const socket = async () => JSON.parse(await canvas.getAttribute('data-socket'))
    const original = await socket()
    original.forEach((n, i) => assert(Math.abs(n - assets.sockets[0].position[i]) < 0.001))
    await canvas.click({ position: { x: 400, y: 240 } })
    assert.equal(await page.locator('output').textContent(), assets.instance.id)
    const times = []
    for (let i = 1; i <= 50; i++) {
      const t = performance.now()
      await page.getByLabel('Socket x').fill((i * 0.02).toFixed(2))
      await page.waitForFunction(
        (x) => Math.abs(x - JSON.parse(document.querySelector('canvas').dataset.socket)[0]) < 0.001,
        i * 0.02,
      )
      times.push(performance.now() - t)
    }
    const device = await canvas.evaluate((c) => {
      const gl = c.getContext('webgl2')
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    })
    await contextRecovery(page)
    await canvas.screenshot({ path: 'artifacts/compat.png' })
    const r = {
      browser: browser.version(),
      device,
      first_ms,
      asset: assets.model,
      original,
      modified: await socket(),
      context_restored: true,
      socket_edit_p95_ms: times.toSorted((a, b) => a - b)[47],
      times,
    }
    writeFileSync('artifacts/compat.json', JSON.stringify(r, null, 2))
    console.log(JSON.stringify(r))
  },
  { width: 800, height: 520 },
)
