// What each part of the scenery takes on two visits to an address.   node scripts/parts.mjs DIST QUERY VISITS
import { createRequire } from 'node:module'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
const { chromium } = createRequire(new URL('../package.json', import.meta.url))('playwright'), { preview } = await import('vite')
const [dist, query, visits] = process.argv.slice(2)
const server = await preview({ configFile: false, build: { outDir: resolve(dist) }, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
const browser = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'parts-')), { viewport: { width: 1280, height: 720 }, ...(process.platform === 'darwin' ? { channel: 'chromium' } : { executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }) })
for (let v = 0; v < Number(visits); v++) {
  const page = await browser.newPage()
  page.setDefaultTimeout(280000)
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/sandbox.html?${query}`)
  const now = () => page.evaluate(() => Math.round(performance.now()))
  await page.waitForSelector('#space[data-state=ready]'); const ground = await now()
  await page.waitForSelector('#space[data-scenery=whole]')
  console.log(`VISIT ${v} ground ${ground} whole ${await now()}`)
  for (const p of await page.evaluate(() => window.__parts ?? [])) console.log('PART', p.join(' '))
  await page.waitForTimeout(3000); await page.close()
}
await browser.close(); await server.close()
