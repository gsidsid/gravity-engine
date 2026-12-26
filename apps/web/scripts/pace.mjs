// How long the flight worker of the real sandbox takes for each step.
//   node scripts/pace.mjs ENGINE_FOLDER...
// Flies the same approaches with each build of the engine, in turns on one
// machine. The time is taken inside the worker, so slow drawing does not count.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { cpSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { basename, resolve } from 'node:path'

const engines = process.argv.slice(2).map((p) => resolve(p))
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const timed = `
{
  const run = self.onmessage, tell = self.postMessage.bind(self), out = new BroadcastChannel('pace')
  let tick
  self.postMessage = (m, ...rest) => { if (m.kind === 'tick') tick = m.tick; if (m.kind === 'error') out.postMessage({ error: m.message }); tell(m, ...rest) }
  self.onmessage = async (e) => {
    const from = performance.now()
    await run(e)
    if (e.data.dt > 0) out.postMessage({ ms: performance.now() - from, dt: e.data.dt, time: tick?.craft.state.time_s, height: tick ? tick.craft.altitude_m - (tick.air?.ground_m ?? 0) : 0, ended: !!(tick?.air?.landed || tick?.air?.crashed) })
  }
}`
const at = (list, share) => list[Math.min(list.length - 1, Math.floor(share * list.length))] ?? NaN
let failed = 0
const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome' })
for (const round of [1, 2])
  for (const engine of engines) {
    rmSync('src/pkg', { recursive: true, force: true })
    cpSync(engine, 'src/pkg', { recursive: true })
    const server = await createServer({
      server: { host: '127.0.0.1', port: 0, hmr: false },
      logLevel: 'error',
      plugins: [{ name: 'pace', enforce: 'post', transform: (code, id) => (/flight\.worker\.ts/.test(id) ? code + timed : undefined) }],
    })
    await server.listen()
    const port = server.httpServer.address().port
    for (const flight of ['alpine', 'dustport', 'snowport', 'ocean']) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
      page.on('pageerror', (e) => (failed++, console.log('page error:', e.message.slice(0, 300))))
      await page.addInitScript(() => {
        window.__pace = []
        new BroadcastChannel('pace').onmessage = (e) => window.__pace.push(e.data)
      })
      await page.goto(`http://127.0.0.1:${port}/sandbox.html?flight=${flight}`)
      await page.waitForSelector('#space[data-state=ready]', { timeout: 180000 })
      await page.waitForTimeout(3000)
      await page.evaluate(() => (window.__pace.length = 0))
      const t0 = Date.now()
      await page.keyboard.press('p')
      await page.waitForTimeout(20000)
      const all = await page.evaluate(() => window.__pace),
        real = (Date.now() - t0) / 1000
      for (const e of all.filter((s) => s.error).slice(0, 2)) (failed++, console.log('worker error:', e.error))
      const steps = all.filter((s) => s.ms !== undefined && !s.ended),
        ms = steps.map((s) => s.ms).sort((a, b) => a - b),
        first = steps[0],
        last = steps.at(-1)
      if (steps.length < 20) failed++
      console.log(
        `${basename(engine)} ${round} ${flight}: ${steps.length} steps, median ${at(ms, 0.5).toFixed(2)} ms, 95% ${at(ms, 0.95).toFixed(2)}, worst ${at(ms, 1).toFixed(2)}, ` +
          `flew ${((last?.time ?? 0) - (first?.time ?? 0)).toFixed(1)} s in ${real.toFixed(1)} s, height ${first?.height.toFixed(0)} to ${last?.height.toFixed(0)} m`,
      )
      await page.close()
    }
    await server.close()
  }
await browser.close()
process.exitCode = failed ? 1 : 0
