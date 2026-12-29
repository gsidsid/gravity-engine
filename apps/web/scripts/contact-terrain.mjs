// Run after npm run build in apps/web. Inspect the linked ground programs
// of the production page, without injecting any shaders or editing the clock.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const routes = [
  ['meadow', '-10.5883,-99.8597', 255, 'warm'],
  ['woodland', '49.0764,-13.6179', 150, 'temperate'],
  ['marsh', '52.0689,-17.6629', 120, 'temperate'],
  ['snow', '81.75,54.68', 225, 'general'],
]
function watchContact() {
  const proto = WebGL2RenderingContext.prototype
  const { linkProgram, useProgram, drawElements } = proto
  const materials = new WeakMap(), bound = new WeakMap()
  const result = window.contactProof = { launch: {}, live: {}, losses: 0 }
  addEventListener('webglcontextlost', () => result.losses++, true)
  proto.linkProgram = function(program) {
    const fragment = this.getAttachedShaders(program)?.find(s => this.getShaderParameter(s, this.SHADER_TYPE) === this.FRAGMENT_SHADER)
    const source = fragment && this.getShaderSource(fragment)
    if (source && /^#define CONTACT_GROUND\b/m.test(source))
      materials.set(program, /^#define WARM_TILE\b/m.test(source) ? 'warm' :
        /^#define NO_GROUND_SNOW\b/m.test(source) ? 'temperate' : 'general')
    return linkProgram.call(this, program)
  }
  proto.useProgram = function(program) {
    bound.set(this, materials.get(program))
    return useProgram.call(this, program)
  }
  proto.drawElements = function(...args) {
    const kind = bound.get(this)
    if (kind && args[1] > 3) {
      const counters = this.canvas.dataset.state === 'ready' ? result.live : result.launch
      const layout = this.getParameter(this.DRAW_BUFFER3) === this.COLOR_ATTACHMENT3 ? 'camera' : 'cube'
      const key = kind + ' ' + layout
      counters[key] = (counters[key] || 0) + 1
    }
    return drawElements.apply(this, args)
  }
}

const app = await preview({ logLevel:'error', preview:{ host:'127.0.0.1', port:0, strictPort:true } })
let browser
try {
  browser = await chromium.launch({ channel:process.env.GRAVITY_BROWSER })
  for (const [name, location, heading, wanted] of routes) {
    const page = await browser.newPage({ viewport:{ width:1440, height:900 }, deviceScaleFactor:2 })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.addInitScript(watchContact)
    try {
      const path = '/sandbox.html?start=landed&at=' + location + ',0&heading=' + heading + '&weather=98&time=12:45'
      await page.goto(new URL(path, app.resolvedUrls.local[0]).href, { waitUntil:'domcontentloaded' })
      await page.waitForFunction(() => window.contactProof.losses || document.querySelector('#space[data-state=ready]'), null, { timeout:150000 })
      await page.waitForFunction(() => window.contactProof.losses ||
        Object.entries(window.contactProof.live).some(([k,n]) => k.endsWith(' camera') && n >= 20), null, { timeout:45000 })
      const { launch, live, losses } = await page.evaluate(() => window.contactProof)
      console.log(name, { launch, live, losses })
      assert.deepEqual(errors, [])
      assert.equal(losses, 0)
      assert.ok(live[wanted + ' camera'] >= 20, name + ' camera')
      for (const key of Object.keys(live)) {
        assert.equal(key.split(' ')[0], wanted, name + ' unexpected contact material')
        if (wanted !== 'general') {
          assert.ok(launch[wanted + ' camera'], name + ' cold camera pipeline')
          assert.ok(launch[wanted + ' cube'], name + ' cold cube pipeline')
        }
      }
    } finally {
      await page.close()
    }
  }
} finally {
  await browser?.close()
  await app.close()
}
