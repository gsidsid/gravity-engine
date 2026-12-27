// A film from 3 to 12.5 km and back, over the place where the ground gives way to the planet. Not for main.
//   node scripts/climb.mjs OUT WxH
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'
const [out = 'artifacts/clouds/climb', size = '1280x720'] = process.argv.slice(2)
const dir = resolve(out),
  [width, height] = size.split('x').map(Number)
mkdirSync(dir, { recursive: true })
const server = await createServer({ logLevel: 'error', server: { port: 5431, strictPort: true, hmr: false, watch: null, fs: { strict: false } } })
await server.listen()
const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome', args: ['--mute-audio'] })
const page = await browser.newPage({ viewport: { width, height } })
page.setDefaultTimeout(900000)
page.on('console', (m) => /^at |rror/.test(m.text()) && console.log(m.text().slice(0, 300)))
page.on('pageerror', (e) => console.log('page:', e.message.slice(0, 400)))
await page.goto('http://localhost:5431/sandbox.html?flight=alpine&quality=high')
await page.waitForFunction(() => document.querySelector('canvas[data-scenery=whole]'), null, { timeout: 300000 }).catch(() => console.log('not whole'))
await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)){visibility:hidden!important}' })
await page.evaluate(() => {
  for (const c of document.querySelectorAll('canvas')) if (!c.dataset.scenery) c.style.opacity = 0
})
await page.exposeFunction('__keep', (n, data) => writeFileSync(`${dir}/${String(n).padStart(4, '0')}.jpg`, Buffer.from(data.split(',')[1], 'base64')))
const film = {
  frames: 720, between: 2, settle: 200, way: [6000, -9000],
  weather: { sky: { cloud: 0.45, base_m: 1400, top_m: 2600, kind: 'cumulus', clouds: { convection: 0.8, cirrus: 0.75, middle: { cover: 0.55, base_m: 4200, top_m: 4600, cell_m: 900, convection: 0.8 } } } },
  keys: [[0.0, 900, 3000, -1400, -900], [0.153, 1600, 5000, -2300, -1100], [0.307, 2200, 8800, -3300, -1200], [0.46, 2600, 12500, -4000, -3800], [0.54, 2600, 12500, -4000, -3800], [0.693, 2200, 8800, -3300, -1200], [0.847, 1600, 5000, -2300, -1100], [1.0, 900, 3000, -1400, -900]],
}
const ms = await page.evaluate(
  (v) =>
    new Promise((done) => {
      window.__weather = v.weather
      const total = v.frames * v.between
      let n = -v.settle, t0
      const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
      const at = (k) => {
        const u = Math.min(1, Math.max(0, k / (total - 1))), K = v.keys
        let i = 0
        while (i < K.length - 2 && K[i + 1][0] <= u) i++
        const t = (u - K[i][0]) / (K[i + 1][0] - K[i][0]), g = (j) => K[Math.min(K.length - 1, Math.max(0, j))]
        return [1, 2, 3, 4].map((c) => spline(g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c], t))
      }
      const told = setInterval(() => console.log('at', n), 5000)
      Object.defineProperty(window, '__lens', { configurable: true, get: () => { const [x, y, z, t] = at(n); return { aloft: true, fov: 0.95, eye: [x, y, z], at: [x + v.way[0], y + t, z + v.way[1]] } } })
      const canvas = document.querySelector('canvas[data-scenery]')
      const seen = __scene.onAfterRenderObservable.add(() => {
        if (n === 0) t0 = performance.now()
        if (n >= 0 && n % v.between === 0) __keep(n / v.between, canvas.toDataURL('image/jpeg', 0.94))
        if (++n < total) return
        __scene.onAfterRenderObservable.remove(seen)
        setTimeout(() => done((performance.now() - t0) / total), 3000)
      })
    }),
  film,
)
console.log(ms.toFixed(0), 'ms a frame')
await browser.close()
await server.close()
process.exit(0)
