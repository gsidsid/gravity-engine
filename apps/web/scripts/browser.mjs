import { createServer, preview } from 'vite'
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

export const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
mkdirSync('artifacts', { recursive: true })
export function revision() {
  const h = createHash('sha256')
  for (const path of [
    'index.html',
    'content/orbit.json',
    'content/relay.json',
    'content/relay.schema.json',
    'scripts/pack.mjs',
    'public/credits.txt',
    '../host/package-lock.json',
    'public/earth.jpg',
    'public/night.jpg',
    'public/relay.glb',
    'public/gravity.svg',
    'scripts/capture.mjs',
    'scripts/browser.mjs',
    'package-lock.json',
    'vite.config.ts',
    '../host/client.ts',
    '../host/relay_pb.ts',
    ...readdirSync('src', { recursive: true, withFileTypes: true })
      .filter((d) => d.isFile())
      .map((d) => d.parentPath + '/' + d.name)
      .sort(),
  ]) {
    h.update(path).update(readFileSync(path))
  }
  return h.digest('hex')
}
export async function runBrowser(
  callback,
  { width = 1440, height = 900, built = false, port = 0, serveDir, failureDir = 'artifacts' } = {},
) {
  const start = performance.now()
  const options = { host: '127.0.0.1', strictPort: !!port, port }
  const server = built
    ? await preview({
        preview: options,
        logLevel: 'error',
        ...(serveDir && { configFile: false, build: { outDir: serveDir } }),
      })
    : await createServer({ server: options, logLevel: 'error' })
  let browser
  try {
    if (!built) await server.listen()
    const url = 'http://127.0.0.1:' + server.httpServer.address().port
    browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome' })
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text())
        console.error(m.text())
      }
    })
    // Rendering a trace filmstrip of each WebGL frame is expensive. Record
    // it on diagnostic runs only. Screenshots and errors are always kept.
    const trace = process.env.GRAVITY_TRACE === '1'
    if (trace) await context.tracing.start({ snapshots: true, screenshots: true })
    try {
      await callback({ page, url, start, browser, context, errors })
      if (errors.length) throw Error(JSON.stringify(errors))
    } catch (e) {
      // Saving evidence can fail too. Report that, but throw the original error.
      const note = (problem) => console.error('Evidence not saved: ' + problem.message)
      if (trace) await context.tracing.stop({ path: failureDir + '/failure.zip' }).catch(note)
      await page.screenshot({ path: failureDir + '/failure.png' }).catch(note)
      throw e
    }
  } finally {
    await Promise.all([browser?.close(), server.close()])
  }
}
export async function contextRecovery(page, whileLost) {
  const canvas = page.locator('canvas')
  const previous = Number(await canvas.getAttribute('data-frame'))
  await canvas.evaluate((c) => {
    const ext = c.getContext('webgl2').getExtension('WEBGL_lose_context')
    if (!ext) throw Error('WEBGL_lose_context unavailable')
    window.restore = () => ext.restoreContext()
    ext.loseContext()
  })
  await page.waitForSelector('canvas[data-status=lost]')
  if (whileLost) await whileLost()
  await page.evaluate(() => window.restore())
  await page.waitForSelector('canvas[data-status=restored]')
  await page.waitForFunction(
    (f) => Number(document.querySelector('canvas').dataset.frame) > f + 2,
    previous,
  )
}
