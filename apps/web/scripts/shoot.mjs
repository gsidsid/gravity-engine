// node artifacts/craft.mjs OUT SHOTS.json   shots: {name,flight,query?,craft?|site?,eye,at,fov,sun,weather,frames}
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const [outA, file, only] = process.argv.slice(2)
const out = resolve(outA), shots = JSON.parse(readFileSync(file)).filter(s => !only || only.split(',').some(o => s.name.startsWith(o)))
mkdirSync(out, { recursive: true })
const [W, H] = (process.env.SIZE ?? '960x600').split('x').map(Number)
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false, watch: null }, logLevel: 'error', cacheDir: 'node_modules/.vite-' + process.pid })
await server.listen()
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio'] })
const t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a)
let page, open
try {
  for (const s of shots) {
    const q = `flight=${s.flight}${s.query ? '&' + s.query : ''}`
    if (q !== open) {
      await page?.close()
      page = await browser.newPage({ viewport: { width: W, height: H } })
      page.setDefaultTimeout(150000)
      page.on('pageerror', e => say('PAGE', e.message.slice(0, 600)))
      page.on('console', m => m.type() === 'error' && say('CONSOLE', m.text().slice(0, 1500)))
      await page.goto(`${url}/sandbox.html?${q}`)
      await page.waitForSelector('#space[data-state=ready]')
      say('ready', q)
      await page.keyboard.press('h')
      for (let i = 0; i < 6 && !/Paused/.test(await page.evaluate(() => document.querySelector('main').dataset.status)); i++) { await page.keyboard.press('p'); await page.waitForTimeout(1000) }
      open = q
    }
    await page.evaluate(async s => {
      const scene = __scene
      let node, held
      Object.defineProperty(window, '__lens', { configurable: true, get() {
        if (held) return held
        node ??= s.craft ? scene.meshes.find(m => m.name.startsWith(s.craft)) : scene.meshes.find(m => m.name.includes('launch facilities')) ?? __light?.frame.site
        if (s.site) node = __light?.frame.site
        if (!node) return
        if (s.parcel !== undefined) {
          const m = node._thinInstanceDataStorage.matrixData, w = node.computeWorldMatrix(true), M = w.constructor.FromArray(m, 16 * s.parcel).multiply(w).m
          const at = p => [0,1,2].map(i => p[0]*M[i]+p[1]*M[4+i]+p[2]*M[8+i]+M[12+i])
          return (held = { eye: at(s.eye), at: at(s.at), fov: s.fov })
        }
        const m = node.computeWorldMatrix(true).m
        const at = p => [0,1,2].map(i => p[0]*m[i]+p[1]*m[4+i]+p[2]*m[8+i]+m[12+i])
        return { eye: at(s.eye), at: at(s.at), fov: s.fov }
      } })
      window.__weather = s.weather
      if (s.sun) { const { morning } = await import('/src/sandbox/view/surface.ts'); for (const k in morning) morning[k] = s.sun }
      if (s.eval) console.log(await eval(s.eval))
      if (s.solo && !window.__solo) {
        window.__solo = true
        const keep = m => /^Port • (lighter|ferry|tender)/.test(m.name) || /sky|planet|atmos/i.test(m.name)
        for (const m of scene.meshes) if (!keep(m)) { m.isVisible = false; Object.defineProperty(m, 'isVisible', { get: () => false, set() {} }) }
      }
      __light?.cut()
    }, s)
    await page.waitForFunction(() => !window.__light || __light.web.ready !== false)
    await page.evaluate(n => new Promise(done => { const f = () => n-- ? requestAnimationFrame(f) : done(); f() }), Math.max(48, s.frames ?? 0))
    await page.screenshot({ path: `${out}/${s.name}.png` })
    say(s.name)
  }
} finally { await browser.close(); await server.close() }
