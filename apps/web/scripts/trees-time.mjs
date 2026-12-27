// Draws the same woods in several versions of the sandbox, under a
// staged gale with and without lying snow. All versions are open at once and draw
// in turn, one frame each, while the others are held, so a busy machine slows all
// alike. Times whole frames with the graphics card drained before and after.
//   node scripts/trees-time.mjs OUT NAME=PORT [NAME=PORT ...]
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
const [out, ...versions] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const frames = Number(process.env.FRAMES ?? 60), rounds = Number(process.env.ROUNDS ?? 2)
const places = { bare: '-46.365,146.056', leafy: '61.1933,11.1491' }
const env = (snow) => ({ cloud: 0.6, precipitation: 0, rain_mm_h: 0, snow_mm_h: 0, visibility_m: 60000, dust_kg_m3: 0, temperature_k: snow ? 264 : 285, humidity: 0.5, wind_m_s: [24, 0, -12], steady_m_s: [24, 0, -12], ground_wind_m_s: [24, -12], transport_m: [500, 0, -250] })
const states = { gale: { env: env(0), ground: { wet: 0, water_mm: 0, snow_m: 0 } }, snow: { env: env(1), ground: { wet: 0, water_mm: 0, snow_m: 0.3 } } }
const rows = []
/** Runs before all else: lets the page draw only while it has the turn. */
function turns() {
  const ask = window.requestAnimationFrame.bind(window), waiting = []
  let held = false
  window.requestAnimationFrame = (f) => ask((t) => (held ? waiting.push(f) : f(t)))
  window.__hold = (on) => { held = on; if (!on) for (const f of waiting.splice(0)) ask(f) }
  addEventListener('webglcontextlost', () => (window.__dark = true), true)
}
/** Runs in the page: one frame that counts, with and without trees. */
function meter() {
  const gl = document.querySelector('#space').getContext('webgl2'), pixel = new Uint8Array(4), scene = window.__scene
  const drain = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel) }
  const frame = () => new Promise((done) => {
    let start
    scene.onBeforeRenderObservable.addOnce(() => { drain(); start = performance.now() })
    scene.onAfterRenderObservable.addOnce(() => { drain(); done(performance.now() - start) })
  })
  window.__turn = async () => {
    const trees = scene.meshes.filter((m) => m.isVisible && /^(Grown trees|Woods \d|Canopy$|Fallen wood)/.test(m.name))
    window.__hold(false)
    await frame()
    const all = await frame()
    trees.forEach((m) => (m.isVisible = false))
    await frame()
    const none = await frame()
    trees.forEach((m) => (m.isVisible = true))
    window.__hold(true)
    return [all, none]
  }
  return { drawn: window.__woods?.drawn, wind: window.__light.frame.weather?.wind, snow: window.__light.frame.weather?.snowDepth, dark: !!window.__dark, card: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) }
}
const half = (l) => [...l].sort((a, b) => a - b)[l.length >> 1]
for (let round = 0; round < rounds; round++)
  for (const [place, at] of Object.entries(places)) {
    const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome', args: ['--mute-audio'] })
    try {
      const open = []
      for (const version of round % 2 ? [...versions].reverse() : versions) {
        const [name, port] = version.split('=')
        const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })
        await page.addInitScript(turns)
        page.on('pageerror', (e) => console.log(name, 'PAGEERROR', e.message.slice(0, 300)))
        await page.goto(`http://127.0.0.1:${port}/sandbox.html?flight=alpine&at=${at},300&quality=high`)
        await page.waitForSelector('#space[data-state=ready]', { timeout: 150000 })
        await page.waitForFunction(() => window.__dark || document.querySelector('[data-scenery]')?.dataset.scenery === 'whole', null, { timeout: 150000 })
        await page.evaluate(async () => {
          const engine = await import('/src/pkg/gravity.js')
          await engine.default()
          const { worldFor } = await import('/src/sandbox/simulation/worlds.ts')
          const { launchParameters } = await import('/src/sandbox/simulation/launch.ts')
          const world = JSON.stringify(worldFor(launchParameters(location.search).setup))
          const ground = (x, z) => {
            const [tx, tz] = [Math.floor(x / 512), Math.floor(z / 512)]
            const bytes = engine.ground_tile(world, 0, tx, tz)
            return new Float32Array(bytes.slice(12, 12 + 4 * 65 * 65).buffer)[Math.round(z / 8 - tz * 64) * 65 + Math.round(x / 8 - tx * 64)]
          }
          const eye = [-30, 1.8 + ground(-30, 24), 24], at = [-90, 6 + ground(-90, -40), -40]
          const put = (p) => {
            const m = window.__scene.transformNodes.find((n) => n.name.startsWith('Basin • ')).computeWorldMatrix(true).m
            return [0, 1, 2].map((i) => p[0] * m[i] + p[1] * m[4 + i] + p[2] * m[8 + i] + m[12 + i])
          }
          Object.defineProperty(window, '__lens', { configurable: true, get: () => ({ eye: put(eye), at: put(at), fov: 0.95 }) })
          window.__say = new BroadcastChannel('stage')
        })
        await page.waitForTimeout(6000)
        await page.evaluate(() => window.__hold(true))
        open.push({ name, page, sums: {} })
      }
      for (const [state, stage] of Object.entries(states)) {
        for (const o of open) {
          await o.page.evaluate((s) => (window.__say.postMessage(s), window.__hold(false)), stage)
          await o.page.waitForTimeout(5000)
          if (!round) await o.page.locator('#space').screenshot({ path: `${out}/${place}-${state}-${o.name}.jpg`, quality: 85, type: 'jpeg' }).catch(() => {})
          o.told = await o.page.evaluate(meter)
          await o.page.evaluate(() => window.__hold(true))
          o.all = []
          o.none = []
        }
        for (let i = 0; i < frames; i++)
          for (const o of i % 2 ? [...open].reverse() : open) {
            const [all, none] = await o.page.evaluate(() => window.__turn())
            o.all.push(all)
            o.none.push(none)
          }
        for (const o of open) {
          rows.push({ round, place, state, version: o.name, frame: +half(o.all).toFixed(2), without: +half(o.none).toFixed(2), trees: +half(o.all.map((a, i) => a - o.none[i])).toFixed(2), over: +half(o.all.map((a, i) => a - open.find((x) => x.name === versions[0].split('=')[0]).all[i])).toFixed(2), ...o.told })
          console.log(JSON.stringify(rows.at(-1)))
        }
      }
    } catch (e) {
      console.log(place, 'FAILED', e.message.slice(0, 300))
    }
    await browser.close()
  }
const middle = (l) => l.sort((a, b) => a - b)[l.length >> 1]
for (const place in places) for (const state in states) for (const v of versions.map((x) => x.split('=')[0])) {
  const own = rows.filter((r) => r.place === place && r.state === state && r.version === v && !r.dark)
  if (own.length) console.log('SUM', place, state, v, 'frame', middle(own.map((r) => r.frame)), 'trees', middle(own.map((r) => r.trees)), 'over the first', own.map((r) => r.over).join(' '))
}
writeFileSync(out + '/times.json', JSON.stringify(rows, null, 1))
