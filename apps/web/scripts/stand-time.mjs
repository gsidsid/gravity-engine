// Time of a frame with and without the stands of grass, at two places.
import { createServer } from 'vite'
import { chromium } from 'playwright'
const label = process.argv[2]
const server = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
for (const at of ['46.6424,145.0388', '-7.7345,128.0668']) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.on('console', (m) => /ERROR:/.test(m.text()) && console.log(m.text().slice(0, 300)))
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/sandbox.html?flight=meadow&globe=1&at=${at}`)
  await page.waitForSelector('[data-scenery=whole]', { timeout: 400000 })
  await page.keyboard.press('h')
  await page.evaluate(() => {
    window.__weather = { time: 5 }
    const c = __scene.activeCamera
    c.targetScreenOffset.set(0, 0)
    const l = window.__lawn
    const eye = () => { const p = l.root.getAbsolutePosition(); return [p.x + 60, p.y + l.height(60, 60) + 3, p.z + 60] }
    window.__lens = { get eye() { return eye() }, get at() { const e = eye(); return [e[0] + 3, e[1] + 1, e[2] - 5] } }
  })
  await page.waitForTimeout(25000)
  const out = await page.evaluate(async () => {
    const gl = document.querySelector('#space').getContext('webgl2'), pixel = new Uint8Array(4)
    const run = (ms) => new Promise((done) => {
      const times = [], start = performance.now(); let last = start
      const f = () => {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        const now = performance.now(); times.push(now - last); last = now
        now - start > ms ? done(times.sort((a, b) => a - b)[times.length >> 1]) : requestAnimationFrame(f)
      }
      requestAnimationFrame(f)
    })
    const mesh = __scene.meshes.find((m) => m.name === 'Understory'), got = { on: [], off: [] }
    const mask = mesh.layerMask
    for (let k = 0; k < 8; k++) { mesh.layerMask = k % 2 ? 0 : mask; await run(400); got[k % 2 ? 'off' : 'on'].push((await run(2500)).toFixed(1)) }
    return `clumps ${mesh.forcedInstanceCount} on ${got.on} off ${got.off}`
  })
  console.log(label, at, out)
  await page.close()
}
await browser.close(); await server.close()
process.exit(0)
