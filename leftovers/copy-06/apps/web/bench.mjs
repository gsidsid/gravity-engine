// node bench.mjs OUT flights before=TREE after=TREE [rounds] : both pages stay open, one draws at a time.
import { mkdirSync, appendFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadavg } from 'node:os'
import { chromium } from 'playwright'
import { createServer } from 'vite'
const [outArg, flights, ...rest] = process.argv.slice(2)
const rounds = +(rest.find((r) => /^\d+$/.test(r)) ?? 8)
let trees = rest.filter((r) => r.includes('=')).map((r) => r.split('='))
// The forest is timed in one tree: shared portraits, unique trees and no plants at all.
const forest = flights === 'forest'
if (forest) trees = [['shared', 'T194-far', '&shared=1'], ['unique', 'T194-far', ''], ['bare', 'T194-far', '&shared=1']]
const out = resolve(outArg); mkdirSync(out, { recursive: true })
const say = (...w) => { console.log(...w); appendFileSync(out + '/bench.log', w.join(' ') + '\n') }
const ports = forest ? [5410, 5410, 5410] : [5410, 5412], servers = []
for (const [i, [, tree]] of trees.entries()) {
  if (ports.indexOf(ports[i]) < i) continue
  const root = resolve(tree, 'apps/web')
  const s = await createServer({ root, configFile: root + '/vite.config.ts', cacheDir: 'node_modules/.vite-tour-' + ports[i], logLevel: 'error', server: { port: ports[i], strictPort: true, hmr: false, watch: null, fs: { strict: false } } })
  await s.listen(); servers.push(s)
}
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1]
for (const spec of flights.split(',')) {
  const pages = []
  for (const [i, [name, , extra = '']] of trees.entries()) {
    const page = await browser.newPage({ viewport: forest ? { width: 1920, height: 1080 } : { width: 1600, height: 900 }, deviceScaleFactor: 1 })
    page.on('pageerror', (e) => say(name, spec, 'PAGE ERROR', e.message.slice(0, 300)))
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window)
      window.__rec = { on: false, frame: [], gpu: [], open: [] }
      let held = []
      window.__run = () => { const h = held; held = undefined; h?.forEach((f) => window.requestAnimationFrame(f)) }
      window.__stop = () => { held ??= [] }
      held = undefined
      window.requestAnimationFrame = (f) => {
        if (held) return held.push(f)
        return raf((t) => {
          if (held) return held.push(f)
          const r = window.__rec
          const gl = r.on && f.length !== 9 ? document.querySelector('#space')?.getContext('webgl2') : undefined
          if (!gl) return f(t)
          const x = gl.getExtension('EXT_disjoint_timer_query_webgl2')
          const a = performance.now(); let q
          if (x && !gl.getQuery(x.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) { q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q) }
          f(t)
          if (q) { gl.endQuery(x.TIME_ELAPSED_EXT); r.open.push(q) }
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
          const d = performance.now() - a
          if (d > 3) r.frame.push(d)
          r.open = r.open.filter((k) => { if (!gl.getQueryParameter(k, gl.QUERY_RESULT_AVAILABLE)) return true
            const v = gl.getQueryParameter(k, gl.QUERY_RESULT) / 1e6; if (v > 0.5 && !gl.getParameter(x.GPU_DISJOINT_EXT)) r.gpu.push(v); return false })
        })
      }
    })
    await page.goto(`http://127.0.0.1:${ports[i]}/sandbox.html?flight=${spec}${extra}`)
    await page.waitForSelector('#space[data-state=ready]', { timeout: 100000 })
    await page.keyboard.press('h')
    await page.waitForTimeout(7000)
    if (name === 'bare') say('hidden', await page.evaluate(() => { let n = 0
      for (const m of window.__scene.meshes) if (/plant|tree|stand|grass|leaf|leaves|needle|shoot|spray|crown|trunk|bark|canopy|shrub|fern|foliage|bough|branch|far |grove/i.test(m.name + ' ' + (m.material?.name ?? '')) && !/surface|ecology/i.test(m.name + (m.material?.name ?? ''))) { m.setEnabled(false); m.isVisible = false; n++ }
      return n + ' of ' + [...new Set(window.__scene.meshes.map((m) => m.name + '/' + (m.material?.name ?? '')))].slice(0, 90).join('; ') }))
    await page.screenshot({ path: `${out}/${spec.replace(/\W/g, '-')}-${name}.jpg`, type: 'jpeg', quality: 90 })
    await page.evaluate(() => window.__stop())
    pages.push({ name, page, frame: [], gpu: [] })
  }
  for (let k = 0; k < rounds; k++)
    for (const p of k % 2 ? pages.slice().reverse() : pages) {
      const r = await p.page.evaluate(async () => {
        window.__run(); await new Promise((d) => setTimeout(d, 400))
        Object.assign(window.__rec, { on: true, frame: [], gpu: [] })
        await new Promise((d) => setTimeout(d, 1800))
        window.__rec.on = false; window.__stop()
        return { frame: window.__rec.frame, gpu: window.__rec.gpu }
      })
      if (r.frame.length) p.frame.push(med(r.frame)); if (r.gpu.length) p.gpu.push(med(r.gpu))
    }
  for (const p of pages) { const f = (a) => (a.length ? `${med(a).toFixed(1)} (lowest ${Math.min(...a).toFixed(1)})` : 'none')
    say(spec, p.name, 'frame', f(p.frame), 'gpu', f(p.gpu), 'rounds', p.frame.length, 'load', loadavg()[0].toFixed(0)); await p.page.close() }
}
await browser.close(); for (const s of servers) await s.close(); process.exit(0)
