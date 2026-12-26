// Loads one flight many times, each in a new browser, and tells how often the
// browser loses its graphics context, when, and what its graphics process says.
//   node scripts/black.mjs FLIGHT TIMES
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const [flight = 'forest', times = '8'] = process.argv.slice(2)
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const start = { east: -778, south: -2300, height: 62, velocity: [0, 0, 0] }
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
  plugins: [{
    name: 'start', enforce: 'pre',
    transform(code, id) {
      const head = /export function approachFor\([^)]*\)\s*\{/
      if (/simulation\/worlds\.ts/.test(id)) return code.replace(head, (f) => f + `return ${JSON.stringify(start)} as never;`)
    },
  }],
})
await server.listen()
const sh = (c) => { try { return execSync(c, { encoding: 'utf8' }).trim() } catch { return '?' } }
console.log('machine', sh('sysctl -n machdep.cpu.brand_string hw.memsize').replace('\n', ' '))
let lost = 0, ran = 0
for (let i = 0; i < +times; i++) {
  const said = new Map()
  const note = (m) => { m = m.replace(/^.*?\] ?/, '').slice(0, 220); if (/gpu|metal|context|watchdog|memory|angle|lost/i.test(m)) said.set(m, (said.get(m) ?? 0) + 1) }
  const browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER, args: ['--mute-audio', '--enable-logging=stderr'],
    logger: { isEnabled: (n) => n === 'browser', log: (_, __, m) => String(m).split('\n').forEach(note) },
  })
  const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(0)
  let state = 'ok', ready = '-', scenery = '-'
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    page.setDefaultTimeout(150000)
    page.on('console', (m) => /context|lost|GL_|gpu/i.test(m.text()) && note('] page: ' + m.text()))
    page.on('pageerror', (e) => said.set('page error: ' + e.message.slice(0, 160), 1))
    await page.addInitScript(() => {
      window.addEventListener('webglcontextlost', () => (window.__dark ??= performance.now() / 1000), true)
    })
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/sandbox.html?flight=${flight}`)
    await page.waitForFunction(() => window.__dark || document.querySelector('#space[data-state=ready]'))
    ready = at()
    await page.waitForFunction(() => window.__dark || !(document.querySelector('[data-scenery]')?.dataset.scenery ?? 'whole').replace('whole', ''), null, { timeout: 60000 }).catch(() => (state = 'ok, scenery unfinished'))
    scenery = at()
    await page.waitForFunction(() => window.__dark, null, { timeout: 20000 }).catch(() => {})
    const facts = await page.evaluate(() => {
      const wide = { 1: 4, 2: 2 }, deep = { 0: 1, 4: 3, 6: 1, 7: 2, 8: 1, 11: 4 }
      let bytes = 0, n = 0
      for (const t of window.__scene?.getEngine().getLoadedTexturesCache() ?? []) {
        n++
        bytes += (t.width || 0) * (t.height || 0) * Math.max(1, t.depth || 1) * (t.isCube ? 6 : 1) * (wide[t.type] ?? 1) * (deep[t.format] ?? 4) * (t.generateMipMaps ? 1.33 : 1) * Math.max(1, t.samples || 1)
      }
      return { dark: window.__dark, textures: n, texture_mb: Math.round(bytes / 1e6), heap_mb: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) }
    })
    if (facts.dark) state = 'LOST at ' + facts.dark.toFixed(0) + ' s'
    const gpu = sh("ps -axo rss,command | grep 'type=gpu-process' | grep -v grep | sort -rn | head -1 | awk '{print int($1/1024)}'")
    console.log(`load ${i + 1}: ${state} | ready ${ready} s, scenery ${scenery} s | ${JSON.stringify(facts)} | gpu process ${gpu} MB | ${sh('sysctl -n vm.swapusage')}`)
    if (facts.dark) lost++
  } catch (e) {
    console.log(`load ${i + 1}: FAILED at ${at()} s, ready ${ready}: ${e.message.split('\n')[0].slice(0, 200)}`)
  }
  ran++
  for (const [m, n] of [...said].slice(0, 14)) console.log(`   ${n}x ${m}`)
  await browser.close().catch(() => {})
}
console.log(`RESULT lost ${lost} of ${ran}`)
await server.close()
process.exit(0)
