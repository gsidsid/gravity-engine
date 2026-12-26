// node time.mjs OUT flight name eye at ... : cost of loose rock in the real sandbox. One page, three ways in turns.
import { createRequire } from 'node:module'
import { mkdirSync, appendFileSync } from 'node:fs'
import { loadavg } from 'node:os'
const web = new URL('../../../apps/web/', import.meta.url), need = createRequire(new URL('package.json', web))
const { chromium } = need('playwright'), { createServer } = await import(need.resolve('vite').replace('index.cjs', 'dist/node/index.js'))
const [out, ...rest] = process.argv.slice(2); mkdirSync(out, { recursive: true })
const say = (...w) => { console.log(...w); appendFileSync(out + '/time.log', w.join(' ') + '\n') }
const root = decodeURIComponent(web.pathname)
const s = await createServer({ root, configFile: root + 'vite.config.ts', cacheDir: 'node_modules/.vite-stones', logLevel: 'error', server: { port: 5431, strictPort: true, hmr: false, watch: null, fs: { strict: false } } })
await s.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
let page, open
for (let i = 0; i < rest.length; i += 4) {
  const [flight, name, eye, at] = rest.slice(i, i + 4)
  if (flight !== open) {
    await page?.close(); open = flight
    page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
    page.on('pageerror', (e) => say('PAGE ERROR', e.message.slice(0, 300)))
    page.on('console', (m) => m.type() === 'error' && say('console', m.text().slice(0, 300)))
    await page.goto('http://127.0.0.1:5431/sandbox.html?flight=' + flight)
    // A first visit makes the server bundle again, and the page must start over.
    for (let k = 0; ; k++) try { await page.waitForSelector('#space[data-state=ready]', { timeout: 40000 }); break } catch (e) { if (k > 1) throw e; await page.reload() }
    await page.keyboard.press('h')
  }
  const got = await page.evaluate(async ([eye, at]) => {
    const sc = window.__scene, wait = (ms) => new Promise((d) => setTimeout(d, ms))
    const rocks = () => sc.meshes.filter((m) => m.metadata?.node?.meshes && m.metadata.rows), ground = () => rocks()[0]?.parent
    for (let k = 0; k < 40 && !ground(); k++) await wait(500)
    if (!ground()) return { none: true }
    clearInterval(window.__pin)
    const pin = () => { const r = ground()?.position; if (r) window.__lens = { eye: [eye[0] + r.x, eye[1] + r.y, eye[2] + r.z], at: [at[0] + r.x, at[1] + r.y, at[2] + r.z] } }
    pin(); window.__pin = setInterval(pin, 5)
    let last = -1, same = 0, t0 = performance.now()
    while ((same < 8 || !rocks().some((m) => m.isEnabled(false)) || performance.now() - t0 < 12000) && performance.now() - t0 < 50000) { await wait(500); const n = rocks().length; same = n === last ? same + 1 : 0; last = n }
    window.__settled = performance.now() - t0
    return { settled: window.__settled }
  }, [JSON.parse(eye), JSON.parse(at)])
  if (got.none) { say(flight, name, 'no loose rock'); continue }
  await page.screenshot({ path: `${out}/${flight}-${name}.jpg`, type: 'jpeg', quality: 92 })
  const r = await page.evaluate(async () => {
    const sc = window.__scene, gl = document.querySelector('#space').getContext('webgl2'), x = gl.getExtension('EXT_disjoint_timer_query_webgl2'), px = new Uint8Array(4)
    const rocks = sc.meshes.filter((m) => m.metadata?.node?.meshes && m.metadata.rows && m.isEnabled()), body = rocks.filter((m) => !/Shade/.test(m.material.name))
    const med = (a) => a.slice().sort((p, q) => p - q)[a.length >> 1]
    const way = { with: () => rocks.forEach((m) => (m.isVisible = true)), noShade: () => rocks.forEach((m) => (m.isVisible = body.includes(m))), without: () => rocks.forEach((m) => (m.isVisible = false)) }
    const once = async (set) => { set(); const frame = [], gpu = []; let n = 0, s, q
      await new Promise((done) => {
        const a = sc.onBeforeRenderObservable.add(() => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); s = performance.now(); if (x && !gl.getQuery(x.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) { q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q) } })
        const c = sc.onAfterRenderObservable.add(() => { if (q) { gl.endQuery(x.TIME_ELAPSED_EXT); if (n > 3) gpu.push(q); q = undefined } gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (n++ > 3) frame.push(performance.now() - s); if (n > 24) { a.remove(); c.remove(); done() } }) })
      await new Promise((d) => setTimeout(d, 60))
      return { frame: med(frame), gpu: med(gpu.filter((k) => gl.getQueryParameter(k, gl.QUERY_RESULT_AVAILABLE)).map((k) => gl.getQueryParameter(k, gl.QUERY_RESULT) / 1e6)) ?? NaN } }
    const all = { with: [], noShade: [], without: [] }
    for (let k = 0; k < 9; k++) for (const w of k % 2 ? ['without', 'noShade', 'with'] : ['with', 'noShade', 'without']) all[w].push(await once(way[w]))
    way.with()
    const planes = sc.frustumPlanes, seen = body.filter((m) => m.isInFrustum(planes))
    const pair = (a, b, f) => med(all[a].map((v, i) => v[f] - all[b][i][f]))
    return { out: Object.fromEntries(Object.entries(all).map(([k, v]) => [k, [med(v.map((o) => o.gpu)), Math.min(...v.map((o) => o.gpu)), med(v.map((o) => o.frame)), Math.min(...v.map((o) => o.frame))].map((n) => +n.toFixed(2))])),
      rockGpu: pair('with', 'without', 'gpu').toFixed(2), rockFrame: pair('with', 'without', 'frame').toFixed(2), shadeGpu: pair('with', 'noShade', 'gpu').toFixed(2), draws: seen.length, triangles: seen.reduce((n, m) => n + (m.subMeshes?.[0]?.indexCount ?? 0) / 3, 0) | 0 }
  })
  say(flight, name, 'settled', (got.settled / 1000).toFixed(1), 's; gpu median/lowest, frame median/lowest', JSON.stringify(r), 'load', loadavg()[0].toFixed(0))
}
await browser.close(); await s.close(); process.exit(0)
