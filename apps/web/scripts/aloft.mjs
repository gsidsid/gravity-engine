// Clouds from the air and from orbit, at rest and in motion. Not for main.
//   node scripts/aloft.mjs OUT TAG WxH
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'
const [out = 'artifacts/clouds', tag = 'after', size = '1920x1080'] = process.argv.slice(2)
const dir = resolve(out),
  [width, height] = size.split('x').map(Number)
mkdirSync(dir, { recursive: true })
const server = await createServer({ logLevel: 'error', server: { port: 5431, strictPort: true, hmr: false, watch: null, fs: { strict: false } } })
await server.listen()
const browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome', args: ['--mute-audio'] })
const page = await browser.newPage({ viewport: { width, height } })
page.setDefaultTimeout(900000)
page.on('pageerror', (e) => console.log('page:', e.message.slice(0, 400)))
await page.goto('http://localhost:5431/sandbox.html?flight=alpine&quality=high')
await page.waitForFunction(() => document.querySelector('canvas[data-scenery=whole]'), null, { timeout: 300000 }).catch(() => console.log('not whole'))
await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)){visibility:hidden!important}' })
await page.evaluate(() => {
  for (const c of document.querySelectorAll('canvas')) if (!c.dataset.scenery) c.style.opacity = 0
})
const staged = { sky: { cloud: 0.45, base_m: 1400, top_m: 2600, kind: 'cumulus', clouds: { convection: 0.8, cirrus: 0.75, middle: { cover: 0.55, base_m: 4200, top_m: 4600, cell_m: 900, convection: 0.8 } } } }
// Name, place, where to look from there, metres in a frame, and the weather.
const views = [
  ['8km', [2000, 8500, 0], [6000, -2600, -9000], 5],
  ['8km-staged', [2000, 8500, 0], [6000, -2600, -9000], 5, staged],
  ['30km', [2000, 30000, 0], [60000, -30000, -90000], 60],
  ['planet', [0, 1.5e6, 0], [1e4, -1.5e6, -3e5], 120],
]
for (const [name, eye, way, step, weather] of views)
  for (const moving of [false, true]) {
    const data = await page.evaluate(
      ({ eye, way, step, weather, moving }) =>
        new Promise((done) => {
          window.__weather = weather
          let n = 0
          Object.defineProperty(window, '__lens', {
            configurable: true,
            get: () => {
              const [x, y, z] = [eye[0] + (moving ? (n - 90) * step : 0), eye[1], eye[2]]
              return { aloft: true, fov: 0.95, eye: [x, y, z], at: [x + way[0], y + way[1], z + way[2]] }
            },
          })
          const canvas = document.querySelector('canvas[data-scenery]')
          const seen = __scene.onAfterRenderObservable.add(() => {
            if (++n < (moving ? 90 : 240)) return
            __scene.onAfterRenderObservable.remove(seen)
            done(canvas.toDataURL('image/png'))
          })
        }),
      { eye, way, step, weather, moving },
    )
    writeFileSync(`${dir}/${name}-${moving ? 'moving' : 'rest'}-${tag}.png`, Buffer.from(data.split(',')[1], 'base64'))
    console.log(name, moving)
  }
await browser.close()
await server.close()
process.exit(0)
