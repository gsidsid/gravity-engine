// Draws the same woods in several versions of the sandbox, in turn on one
// machine, under a staged gale with and without lying snow. Times whole frames
// with the graphics card drained before and after, with trees shown and hidden.
//   node scripts/trees-time.mjs OUT NAME=PORT [NAME=PORT ...]
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
const [out, ...versions] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const frames = 40, rounds = 4
const places = { bare: '-46.365,146.056', leafy: '61.1933,11.1491' }
const env = (snow) => ({ cloud: 0.6, precipitation: 0, rain_mm_h: 0, snow_mm_h: 0, visibility_m: 60000, dust_kg_m3: 0, temperature_k: snow ? 264 : 285, humidity: 0.5, wind_m_s: [24, 0, -12], steady_m_s: [24, 0, -12], ground_wind_m_s: [24, -12], transport_m: [500, 0, -250] })
const states = { gale: { env: env(0), ground: { wet: 0, water_mm: 0, snow_m: 0 } }, snow: { env: env(1), ground: { wet: 0, water_mm: 0, snow_m: 0.3 } } }
const rows = []
for (let round = 0; round < rounds; round++)
  for (const [place, at] of Object.entries(places))
    for (const version of round % 2 ? [...versions].reverse() : versions) {
      const [name, port] = version.split('=')
      const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome', args: ['--mute-audio'] })
      try {
        const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })
        await page.addInitScript(() => addEventListener('webglcontextlost', () => (window.__dark = true), true))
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
        for (const [state, stage] of Object.entries(states)) {
          await page.evaluate((s) => window.__say.postMessage(s), stage)
          await page.waitForTimeout(state === 'gale' ? 9000 : 5000)
          const r = await page.evaluate(async (frames) => {
            const gl = document.querySelector('#space').getContext('webgl2'), pixel = new Uint8Array(4), scene = window.__scene
            const drain = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel) }
            const frame = () => new Promise((done) => {
              let start
              scene.onBeforeRenderObservable.addOnce(() => { drain(); start = performance.now() })
              scene.onAfterRenderObservable.addOnce(() => { drain(); done(performance.now() - start) })
            })
            const middle = (l) => +[...l].sort((a, b) => a - b)[l.length >> 1].toFixed(2)
            for (let i = 0; i < 10; i++) await frame()
            const trees = scene.meshes.filter((m) => m.isVisible && /^(Grown trees|Woods \d|Canopy$|Fallen wood)/.test(m.name))
            const all = [], none = []
            for (let i = 0; i < frames; i++) {
              trees.forEach((m) => (m.isVisible = false)); await frame(); none.push(await frame())
              trees.forEach((m) => (m.isVisible = true)); await frame(); all.push(await frame())
            }
            const wind = window.__light.frame.weather?.wind
            return { frame: middle(all), without: middle(none), trees: middle(all.map((a, i) => a - none[i])), hidden: [...new Set(trees.map((m) => m.name))].join(','), drawn: window.__woods?.drawn, wind, dark: !!window.__dark, card: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) }
          }, frames)
          rows.push({ round, place, state, version: name, ...r })
          console.log(JSON.stringify(rows.at(-1)))
          if (!round) await page.locator('#space').screenshot({ path: `${out}/${place}-${state}-${name}.jpg`, quality: 85, type: 'jpeg' }).catch(() => {})
        }
      } catch (e) {
        console.log(name, place, 'FAILED', e.message.slice(0, 300))
      }
      await browser.close()
    }
const middle = (l) => l.sort((a, b) => a - b)[l.length >> 1]
for (const place in places) for (const state in states) for (const v of versions.map((x) => x.split('=')[0])) {
  const own = rows.filter((r) => r.place === place && r.state === state && r.version === v && !r.dark)
  if (own.length) console.log('SUM', place, state, v, 'frame', middle(own.map((r) => r.frame)), 'trees', middle(own.map((r) => r.trees)), 'each', own.map((r) => r.trees).join(' '))
}
writeFileSync(out + '/times.json', JSON.stringify(rows, null, 1))
