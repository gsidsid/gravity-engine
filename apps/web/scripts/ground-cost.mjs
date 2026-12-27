// What the ground costs in the running game: the time of a frame with its
// tiles and without them, taken in turns. For measuring only, not for main.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import fs from 'node:fs'
const [label, shots] = process.argv.slice(2)
const plan = JSON.parse(fs.readFileSync(new URL('./ground-cost.json', import.meta.url)))
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch(process.env.SOFT ? { executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
fs.mkdirSync(shots, { recursive: true })
for (const { flight, views } of plan) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.on('console', (m) => /ERROR:|context/.test(m.text()) && console.log(label, m.text().slice(0, 200)))
  try {
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/sandbox.html?flight=${flight}`)
    await page.waitForSelector('[data-scenery=whole]', { timeout: 240000 })
    await page.keyboard.press('h')
    await page.keyboard.press('p')
    await page.evaluate(() => {
      window.__weather = { time: 5 }
      const c = __scene.activeCamera
      c.targetScreenOffset.set(0, 0); c.targetScreenOffset.set = () => c.targetScreenOffset
    })
    for (const [name, x, z, up, dx, dy, dz] of views) {
      await page.evaluate(([x, z, up, dx, dy, dz]) => {
        const l = window.__lawn
        const eye = () => { const p = l.root.getAbsolutePosition(); return [p.x + x, p.y + l.height(x, z) + up, p.z + z] }
        window.__lens = { get eye() { return eye() }, get at() { const e = eye(); return [e[0] + dx, e[1] + dy, e[2] + dz] } }
        window.__light?.cut()
      }, [x, z, up, dx, dy, dz])
      const tiles = () => page.evaluate(() => __scene.meshes.filter((m) => /^Ground /.test(m.name) && m.isEnabled() && m.isVisible).map((m) => m.name).sort().join())
      let last = ''
      for (let k = 0; k < 12; k++) { await page.waitForTimeout(2500); const now = await tiles(); if (now === last) break; last = now }
      const out = await page.evaluate(async () => {
        const gl = document.querySelector('#space').getContext('webgl2'), pixel = new Uint8Array(4)
        const run = (ms) => new Promise((done) => {
          const times = [], start = performance.now(); let last = start
          const f = () => {
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
            const now = performance.now(); times.push(now - last); last = now
            now - start > ms ? done(times.sort((a, b) => a - b)[times.length >> 2]) : requestAnimationFrame(f)
          }
          requestAnimationFrame(f)
        })
        const mask = new Map(), got = [[], []]
        const show = (on) => { for (const m of __scene.meshes) if (/ecology$/.test(m.material?.name ?? '')) { if (!mask.has(m)) mask.set(m, m.layerMask); m.layerMask = on ? mask.get(m) : 0 } }
        for (let k = 0; k < 8; k++) { show(k % 2 === 0); await run(250); got[k % 2].push(await run(900)) }
        show(true)
        const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1]
        return [mid(got[0]), mid(got[1])]
      })
      await page.waitForTimeout(600)
      await page.screenshot({ path: `${shots}/${label}-${name}.jpg`, type: 'jpeg', quality: 88 })
      console.log(label, name, 'frame', out[0].toFixed(1), 'without', out[1].toFixed(1), 'ground', (out[0] - out[1]).toFixed(1))
    }
  } catch (e) { console.log(label, flight, 'FAILED', e.message.slice(0, 200)) }
  await page.close()
}
await browser.close(); await server.close(); process.exit(0)
