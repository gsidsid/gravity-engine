import { webGPUArgs } from './gpu-observer.mjs'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { cpSync, mkdirSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { root, revision } from './browser.mjs'
import assert from 'node:assert/strict'

// Only the isolated copy is writable. No app process or editor carries state into this test.
const source = revision()
const tmp = mkdtempSync(join(root, 'artifacts/edits-'))
const dir = join(tmp, 'apps/web')
const start = performance.now()
let server, browser
try {
  mkdirSync(dir, { recursive: true })
  for (const input of [
    'src',
    'content',
    'public',
    'tsconfig.json',
    'package.json',
    'package-lock.json',
    'index.html',
    'compat.html',
    'vite.config.ts',
    '../host/client.ts',
    '../host/relay_pb.ts',
    '../host/node_modules',
  ]) {
    cpSync(input, join(dir, input), { recursive: true })
  }
  server = await createServer({
    root: dir,
    server: {
      host: '127.0.0.1',
      port: 0,
      strictPort: false,
      fs: { allow: [tmp, join(root, 'node_modules')] },
    },
    logLevel: 'error',
    cacheDir: join(tmp, 'vite-cache'),
  })
  await server.listen()
  browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome', args: webGPUArgs() })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const url = 'http://127.0.0.1:' + server.httpServer.address().port
  await page.goto(url)
  await page.waitForSelector('canvas[data-status=ready]')
  const cold_ms = performance.now() - start
  const css = join(dir, 'src/style.css')
  const original = readFileSync(css, 'utf8')
  const buttons = page.getByTitle('View layers')
  const times = [],
    wrong = [],
    edits = []
  for (let i = 0; i <= 50; i++) {
    const requested = (i + 1) * 0.01
    // Deliberately use a different expected value every tenth trial, then repair.
    const expect = i > 0 && i % 10 === 9 ? requested + 0.005 : requested
    const t = performance.now()
    writeFileSync(css, original + '\n.apply {letter-spacing:' + requested + 'px}\n')
    await page.waitForFunction(
      (n) =>
        Math.abs(parseFloat(getComputedStyle(document.querySelector('.apply')).letterSpacing) - n) <
        0.0001,
      requested,
    )
    await buttons.click()
    const { value, expanded } = await page.evaluate(() => ({
      value: parseFloat(getComputedStyle(document.querySelector('.apply')).letterSpacing),
      expanded: !!document.querySelector('.layers'),
    }))
    const elapsed = performance.now() - t
    const valid = Math.abs(value - expect) < 0.0001
    if (valid !== (requested === expect) || expanded !== (i % 2 === 0)) wrong.push(i)
    if (i) {
      times.push(elapsed)
      edits.push({ requested, expect, actual: value, valid, expanded, elapsed })
    }
  }
  const sorted = times.toSorted((a, b) => a - b)
  const results = {
    command: 'node scripts/bench.mjs',
    source,
    description: 'Vite CSS HMR, computed style, click and layer visibility',
    browser: browser.version(),
    cold_ms,
    p50_ms: sorted[24],
    p95_ms: sorted[47],
    max_ms: sorted[49],
    misses: times.filter((n) => n > 2000).length,
    wrong,
    errors,
    edits,
  }
  writeFileSync('artifacts/edits.json', JSON.stringify(results, null, 2) + '\n')
  console.log(JSON.stringify({ ...results, edits: edits.length }))
  assert.equal(source, revision(), 'inputs changed during run')
  assert.deepEqual(wrong, [])
  assert.deepEqual(errors, [])
  assert.equal(results.misses, 0)
} finally {
  await browser?.close()
  await server?.close()
  rmSync(tmp, { recursive: true, force: true })
}
