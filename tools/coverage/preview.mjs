// The capture is always taken from a portable report in a fresh browser context.
// Live requirements never enter evidence.
import { chromium } from '../../apps/web/node_modules/playwright/index.mjs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = fileURLToPath(new URL('../../evidence/progress/', import.meta.url))
const data = JSON.parse(readFileSync(resolve(dir, 'progress.json'), 'utf8'))
const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1460, height: 940 }, deviceScaleFactor: 1 })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(pathToFileURL(resolve(dir, 'index.html')).href)
  await p.waitForSelector('[data-id]', { timeout: 4000 })
  assert.equal(await p.locator('[data-id]').count(), Object.keys(data.modules).length)
  await p.screenshot({ path: resolve(dir, 'overview.png') })
  await p.locator('[data-tab="packages"]').click()
  assert.equal(await p.locator('[data-id]').count(), 26)
  await p.screenshot({ path: resolve(dir, 'packages.png') })
  assert.deepEqual(errors, [])
  console.log(
    'Verified local dashboard',
    Object.keys(data.modules).length,
    'modules and 26 work packages',
  )
} finally {
  await browser.close()
}
