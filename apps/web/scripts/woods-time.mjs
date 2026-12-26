// Draws the same wooded views in several versions of the sandbox, in turn on one
// machine, and times whole frames with the graphics card drained before and after.
//   node scripts/woods-time.mjs OUT NAME=PORT [NAME=PORT ...]
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
const [out, ...versions] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const [width, height] = (process.env.SIZE ?? '1600x900').split('x').map(Number)
const frames = Number(process.env.FRAMES ?? 60),
  rounds = Number(process.env.ROUNDS ?? 2),
  settle = Number(process.env.SETTLE ?? 45000)
const pages = [
  {
    query: 'flight=dune&at=-38.621013,-64.958604&quality=high',
    views: [
      { name: 'dune', eye: [0, -310, 0], at: [300, -420, 180], fov: 0.6 },
      { name: 'wood', eye: [0, -310, 0], at: [300, -420, 180], fov: 0.15 },
    ],
  },
]
const browser = await chromium.launch({
  channel: process.env.GRAVITY_BROWSER ?? 'chrome',
  ...(process.env.GRAVITY_CHROME && { channel: undefined, executablePath: process.env.GRAVITY_CHROME }),
  args: (process.env.GRAVITY_ARGS ?? '--mute-audio').split(' '),
})
const rows = []
for (let round = 0; round < rounds; round++)
  for (const job of pages)
    for (const version of round % 2 ? [...versions].reverse() : versions) {
      const [name, port] = version.split('=')
      const page = await browser.newPage({ viewport: { width, height } })
      const began = Date.now()
      let where = 'loading'
      await page.exposeFunction('__told', (what) => console.log(name, 'round', round, 'GRAPHICS', what, 'after', Date.now() - began, 'ms, in', where))
      await page.addInitScript(() => {
        for (const kind of ['webglcontextlost', 'webglcontextrestored'])
          addEventListener(kind, () => { window.__lost = true; window.__told(kind) }, true)
      })
      page.on('pageerror', (e) => console.log(name, 'PAGEERROR', e.message.slice(0, 300)))
      try {
        await page.goto(`http://127.0.0.1:${port}/sandbox.html?${job.query}`)
        await page.waitForSelector('#space[data-state=ready]', { timeout: 120000 })
        // The ship falls until the flight is paused, and the views hang from it.
        await page.keyboard.press('p')
        await page.waitForFunction(() => document.querySelector('[data-scenery]')?.dataset.scenery === 'whole', null, { timeout: 180000 })
        for (const view of job.views) {
          where = view.name
          await page.evaluate((v) => {
            const place = (p) => {
              const m = window.__light.frame.site?.computeWorldMatrix(true).m
              if (!m) return p
              return [0, 1, 2].map((i) => p[0] * m[i] + p[1] * m[4 + i] + p[2] * m[8 + i] + m[12 + i])
            }
            Object.defineProperty(window, '__lens', { configurable: true, get: () => ({ eye: place(v.eye), at: place(v.at), fov: v.fov }) })
          }, view)
          await page.waitForTimeout(2000)
          let settled = true
          await page
            .waitForFunction(() => { const t = window.__tiles?.(); return !t || !(t.stale || t.waiting || t.wanted) }, null, { timeout: settle, polling: 500 })
            .catch(() => (settled = false))
          const r = await page.evaluate(async (frames) => {
            const gl = document.querySelector('#space').getContext('webgl2'),
              pixel = new Uint8Array(4),
              scene = window.__scene
            const drain = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel) }
            const frame = () => new Promise((done) => {
              let start
              scene.onBeforeRenderObservable.addOnce(() => { drain(); start = performance.now() })
              scene.onAfterRenderObservable.addOnce(() => { drain(); done(performance.now() - start) })
            })
            const middle = (l) => +l.sort((a, b) => a - b)[l.length >> 1].toFixed(2)
            for (let i = 0; i < 10; i++) await frame()
            // Trees shown and hidden in turn, so that a drifting machine counts for both.
            const trees = scene.meshes.filter((m) => m.isVisible && /^(Grown trees|Woods \d|Canopy$|Fallen wood)/.test(m.name))
            const all = [], bare = []
            for (let i = 0; i < frames; i++) {
              trees.forEach((m) => (m.isVisible = false))
              await frame()
              bare.push(await frame())
              trees.forEach((m) => (m.isVisible = true))
              await frame()
              all.push(await frame())
            }
            const best = Math.min(...all)
            return { frame: middle(all), best: +best.toFixed(2), worst: +Math.max(...all).toFixed(2), withoutTrees: middle(bare), hidden: [...new Set(trees.map((m) => m.name))].join(','), drawn: window.__woods?.drawn, card: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) }
          }, frames)
          r.lost = await page.evaluate(() => !!window.__lost)
          r.clearance = await page.evaluate(() => document.querySelector('[data-clearance]')?.dataset.clearance)
          rows.push({ round, view: view.name, version: name, settled, ...r })
          console.log(JSON.stringify(rows.at(-1)))
          if (!round) await page.locator('#space').screenshot({ path: `${out}/${view.name}-${name}.jpg`, quality: 85, type: 'jpeg' }).catch(() => {})
        }
      } catch (e) {
        console.log(name, job.query, 'FAILED', e.message.slice(0, 300))
      }
      await page.close()
    }
writeFileSync(out + '/times.json', JSON.stringify(rows, null, 1))
await browser.close()
