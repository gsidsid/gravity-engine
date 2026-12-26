// How long the page stands still when the pilot sits down for the first time.
//   node scripts/enter.mjs FLIGHT WxH TIMES NAME=DIST...     PROFILE=1 lists where the time goes
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
const { chromium } = createRequire(new URL('../package.json', import.meta.url))('playwright')
const [flight, size, times, ...builds] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' }
const browser = await chromium.launch(process.platform === 'darwin' ? { channel: 'chromium', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] } : { executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
for (let turn = 0; turn < Number(times); turn++)
  for (const build of builds) {
    const [name, dist] = build.split('='), root = resolve(dist)
    const server = createServer((q, r) => {
      const path = join(root, decodeURIComponent(q.url.split('?')[0]))
      if (!existsSync(path) || !statSync(path).isFile()) return r.writeHead(404).end()
      r.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path))
    }).listen(0, '127.0.0.1')
    await new Promise((done) => server.once('listening', done))
    const context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage(), errors = []
    page.setDefaultTimeout(280000)
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.addInitScript(() => {
      window.__frames = []
      let last = 0
      const tick = (t) => { if (last) window.__frames.push([Math.round(t), Math.round(t - last)]); last = t; requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    })
    try {
      await page.goto(`http://127.0.0.1:${server.address().port}/sandbox.html?flight=${flight}`)
      await page.waitForSelector('#space[data-state=ready]')
      const ground = await page.evaluate(() => performance.now())
      await page.waitForSelector('#space[data-state=ready]:not([data-scenery=loading])')
      const ready = await page.evaluate(() => performance.now())
      await page.waitForTimeout(Number(process.env.REST ?? 6000))
      const cdp = process.env.PROFILE && (await context.newCDPSession(page))
      if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start') }
      const from = await page.evaluate(() => performance.now())
      await page.getByRole('button', { name: 'Cockpit', exact: true }).click()
      const back = await page.evaluate(() => performance.now())
      await page.waitForTimeout(Number(process.env.STAY ?? 6000))
      const frames = await page.evaluate(() => window.__frames)
      const pick = (a, b) => frames.filter(([t]) => t > a && t <= b).map((f) => f[1]).sort((x, y) => y - x)
      const calm = pick(ready + 2000, from), idle = pick(ready, from)
      console.log(JSON.stringify({ name, turn, ground: Math.round(ground), building: pick(ground - 1000, ready).slice(0, 5), cabin: await page.evaluate(() => document.querySelector('#space').dataset.cockpit ?? ''), whole: Math.round(ready), click: Math.round(back - from), longest: pick(from, Infinity).slice(0, 5), before: calm[calm.length >> 1], ahead: idle.slice(0, 5), errors: errors.slice(0, 3) }))
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${name}.png` })
      if (cdp) {
        const { profile } = await cdp.send('Profiler.stop'), own = new Map(), all = new Map()
        const nodes = new Map(profile.nodes.map((n) => [n.id, n])), up = new Map()
        for (const n of profile.nodes) for (const c of n.children ?? []) up.set(c, n.id)
        const label = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`
        profile.samples.forEach((s, i) => {
          const d = profile.timeDeltas[i] / 1000, seen = new Set()
          own.set(label(nodes.get(s)), (own.get(label(nodes.get(s))) ?? 0) + d)
          for (let k = s; k; k = up.get(k)) { const l = label(nodes.get(k)); if (!seen.has(l)) { seen.add(l); all.set(l, (all.get(l) ?? 0) + d) } }
        })
        for (const [title, m] of [['own', own], ['with calls', all]]) { console.log(title); for (const [l, d] of [...m].sort((a, b) => b[1] - a[1]).slice(0, 45)) console.log('  ', Math.round(d), l) }
      }
    } catch (e) { console.log(name, 'FAILED', e.message.split('\n')[0], errors.slice(0, 3)) }
    await context.close(); server.close()
  }
await browser.close()
