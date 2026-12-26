// node pit.mjs OUT PLAN.json : all versions stay open in one browser and draw in turns.
// plan: { size, rounds, hold, trees: {name: folder}, groups: [{ flight, query, on: [names], views: [tour views] }] }
import { mkdirSync, appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadavg } from 'node:os'
import { chromium } from 'playwright'
import { createServer } from 'vite'
const [outArg, planFile] = process.argv.slice(2)
const plan = JSON.parse(readFileSync(planFile)), out = resolve(outArg); mkdirSync(out, { recursive: true })
const say = (...w) => { console.log(...w); appendFileSync(out + '/pit.log', w.join(' ') + '\n') }
const tour = readFileSync('copy/apps/web/scripts/tour.mjs', 'utf8')
const part = (name) => tour.match(new RegExp(`(async )?function ${name}\\([\\s\\S]*?\\n}\\n`))[0]
const { hooks, install, survey, hover } = new Function('say', ['hooks', 'install', 'survey', 'hover'].map(part).join('\n') + '\nreturn { hooks, install, survey, hover }')(say)
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1]
const names = [...new Set(plan.groups.flatMap((g) => g.on.map((n) => n.split('?')[0])))], port = {}
for (const [i, n] of names.entries()) {
  const root = resolve(plan.trees[n], 'apps/web'); port[n] = 5410 + 10 * i + (i ? 1 : 0)
  const s = await createServer({ root, configFile: root + '/vite.config.ts', cacheDir: 'node_modules/.vite-pit-' + port[n], logLevel: 'error', server: { port: port[n], strictPort: true, hmr: false, watch: null, fs: { strict: false } } })
  await s.listen()
}
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const [width, height] = plan.size ?? [1600, 900], results = []
for (const g of plan.groups) {
  const pages = []
  await Promise.all(g.on.map(async (full, i) => {
    const [n, extra = ''] = full.split('?')
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
    page.on('pageerror', (e) => say(full, g.flight, 'PAGE ERROR', e.message.slice(0, 300)))
    page.on('console', (m) => /ERROR:|Unable to compile/.test(m.text()) && say(full, g.flight, m.text().slice(0, 500)))
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window), r = (window.__rec = { on: false, frame: [], gpu: [], open: [] })
      let held
      window.__run = () => { const h = held; held = undefined; h?.forEach((f) => window.requestAnimationFrame(f)) }
      window.__stop = () => { held ??= [] }
      window.requestAnimationFrame = (f) => held ? held.push(f) : raf((t) => {
        if (held) return held.push(f)
        const gl = r.on ? document.querySelector('#space')?.getContext('webgl2') : undefined
        if (!gl) return f(t)
        const x = gl.getExtension('EXT_disjoint_timer_query_webgl2'), a = performance.now()
        let q
        if (x && !gl.getQuery(x.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) { q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q) }
        f(t)
        if (q) { gl.endQuery(x.TIME_ELAPSED_EXT); r.open.push(q) }
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
        const d = performance.now() - a; if (d > 3) r.frame.push(d)
        r.open = r.open.filter((k) => { if (!gl.getQueryParameter(k, gl.QUERY_RESULT_AVAILABLE)) return true
          const v = gl.getQueryParameter(k, gl.QUERY_RESULT) / 1e6; if (v > 0.5 && !gl.getParameter(x.GPU_DISJOINT_EXT)) r.gpu.push(v); return false })
      })
    })
    await page.route('**/sandbox/view/scene.ts*', hooks)
    await page.goto(`http://127.0.0.1:${port[n]}/sandbox.html?flight=${g.flight}&${g.query ?? ''}&${extra}`)
    await page.waitForSelector('#space[data-state=ready]', { timeout: 140000 })
    await page.waitForFunction(() => (document.querySelector('[data-scenery]')?.dataset.scenery ?? 'whole') === 'whole', null, { timeout: 60000 }).catch(() => say(full, 'scenery not whole'))
    await page.evaluate(install); await page.evaluate(survey, g.flight).catch((e) => say(full, 'survey', e.message.slice(0, 200)))
    if (/bare/.test(extra)) say(full, 'hidden', await page.evaluate(() => { let n = 0
      const rock = /^(Ground |Geological|Contact surface|Talus|Tumbled|Bedrock|Eroded)/
      const hide = (m) => { let p = m.parent; while (p && !p.name.startsWith('Basin • ')) p = p.parent
        if (p && !rock.test(m.name)) { Object.defineProperty(m, 'isVisible', { get: () => false, set() {}, configurable: true }); n++ } }
      window.__scene.meshes.forEach(hide); window.__scene.onNewMeshAddedObservable.add((m) => setTimeout(() => hide(m)))
      return n }))
    if (!g.keep) await page.keyboard.press('h')
    await page.waitForTimeout(1500)
    pages[i] = { full, page }
    await page.evaluate(() => window.__stop())
  }))
  for (const v of g.views) {
    const rows = pages.map(() => ({ frame: [], gpu: [] }))
    for (const [i, p] of pages.entries()) {
      await p.page.evaluate(() => window.__run())
      for (const [what, arg] of v.steps ?? []) { if (what === 'key') await p.page.keyboard.press(arg); else if (what === 'wait') await p.page.waitForTimeout(arg)
        else if (what === 'hover') { await p.page.evaluate(hover, arg); await p.page.waitForFunction(() => window.__fly.calm > 12, null, { timeout: 45000, polling: 50 }).catch(() => say(v.name, 'no hover')) } }
      const aim = () => p.page.evaluate((v) => { const y = (q) => (v.above ? window.__height(q[0], q[2]) : 0)
        window.__sun = v.sun; window.__weather = v.weather; window.__lens = v.eye && { ...v, lift: [y(v.eye), y(v.at)] }; window.__light?.cut() }, v)
      await aim(); await p.page.waitForTimeout((v.wait ?? 2) * 1000)
      if (v.above) { await aim(); await p.page.waitForTimeout(1000) }
      await p.page.screenshot({ path: `${out}/${v.name}-${p.full.replace(/\W/g, '-')}.jpg`, type: 'jpeg', quality: 92 })
      await p.page.evaluate(() => window.__stop())
    }
    for (let k = 0; k < (plan.rounds ?? 6); k++)
      for (const i of k % 2 ? [...pages.keys()].reverse() : pages.keys()) {
        const r = await pages[i].page.evaluate(async (ms) => { window.__run(); await new Promise((d) => setTimeout(d, 300))
          Object.assign(window.__rec, { on: true, frame: [], gpu: [] }); await new Promise((d) => setTimeout(d, ms))
          window.__rec.on = false; window.__stop(); return { frame: window.__rec.frame, gpu: window.__rec.gpu } }, plan.hold ?? 1200)
        if (r.frame.length) rows[i].frame.push(med(r.frame)); if (r.gpu.length) rows[i].gpu.push(med(r.gpu))
      }
    for (const [i, p] of pages.entries()) { const f = (a) => (a.length ? `${med(a).toFixed(1)} (${Math.min(...a).toFixed(1)})` : 'none')
      // Rounds are neighbours in time, so their differences to the first version are steadier than the times.
      const diff = i ? med(rows[i].frame.map((x, k) => x - rows[0].frame[k]).filter(Number.isFinite)).toFixed(1) : '-'
      results.push({ view: v.name, version: p.full, ...rows[i] })
      say(v.name, '|', p.full, '| frame', f(rows[i].frame), '| gpu', f(rows[i].gpu), '| against first', diff, '| load', loadavg()[0].toFixed(0)) }
    writeFileSync(out + '/pit.json', JSON.stringify(results))
  }
  for (const p of pages) await p.page.close()
}
process.exit(0)
