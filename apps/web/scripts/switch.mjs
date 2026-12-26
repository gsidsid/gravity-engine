// How long a launch into another world takes from a flight at the station.   node scripts/switch.mjs LABEL MISSION NAME=DIST...
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const { chromium } = createRequire(new URL('../package.json', import.meta.url))('playwright'), { preview } = await import('vite')
const [label, mission, ...builds] = process.argv.slice(2)
for (const build of builds) {
  const [name, dist] = build.split('=')
  const server = await preview({ configFile: false, build: { outDir: resolve(dist) }, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
  const browser = await chromium.launch(process.platform === 'darwin' ? { channel: 'chromium' } : { executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = []
  page.on('pageerror', (e) => errors.push(e.message)); page.setDefaultTimeout(280000)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/sandbox.html`)
  await page.waitForSelector('#space[data-state=ready]')
  await page.waitForFunction(() => document.querySelector('#space').dataset.scenery !== 'loading')
  await page.evaluate(() => { let last = performance.now(); window.gaps = []; const f = (t) => { window.gaps.push([Math.round(t - window.zero), Math.round(t - last)]); last = t; requestAnimationFrame(f) }; window.zero = last; requestAnimationFrame(f) })
  await click('Choose scenario'); await page.evaluate(() => { window.zero = performance.now(); window.gaps = [] }); await click(label)
  const from = Date.now()
  await page.waitForFunction((m) => document.querySelector('main')?.dataset.mission === m, mission)
  await page.waitForSelector('#space[data-surface]'); const known = Date.now() - from
  await page.waitForSelector('#space[data-state=ready]'); const ground = Date.now() - from
  await page.waitForSelector('#space[data-state=ready][data-scenery=whole]')
  const whole = Date.now() - from, gaps = await page.evaluate(() => window.gaps)
  console.log(JSON.stringify({ name, label, known, ground, whole, frozen: gaps.filter(([t]) => t > ground).map((g) => g[1]).sort((a, b) => b - a).slice(0, 5), errors }))
  await browser.close(); await server.close()
}
