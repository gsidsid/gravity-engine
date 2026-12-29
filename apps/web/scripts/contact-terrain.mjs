// Run after npm run build in apps/web. Inspect the linked ground programs
// of the production page, without injecting any shaders or editing the clock.
// With no arguments all routes run. Pass a name, e.g. meadow, for a single check.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { observeFlightGPU } from './flight-observer.mjs'

const routes = [
  ['meadow', '-10.5883,-99.8597', 255, 'warm'],
  ['woodland', '49.0764,-13.6179', 150, 'temperate'],
  ['marsh', '52.0689,-17.6629', 120, 'temperate'],
  ['snow', '81.75,54.68', 225, 'general'],
]
const selected = process.argv.slice(2)
for (const target of selected) assert(routes.some(([name]) => name === target), 'Unknown contact route ' + target)
const app = await preview({ logLevel:'error', preview:{ host:'127.0.0.1', port:0, strictPort:true } })
let browser
try {
  browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER ?? 'chromium',
    args: process.env.GRAVITY_SOFTWARE
      ? ['--enable-unsafe-webgpu', '--use-vulkan=swiftshader', '--enable-unsafe-swiftshader']
      : ['--enable-gpu'],
  })
  for (const [name, location, heading, wanted] of routes) {
    if (selected.length && !selected.includes(name)) continue
    const page = await browser.newPage({ viewport:{ width:1440, height:900 }, deviceScaleFactor:2 })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('crash', () => console.error(name, 'page crashed at', new Date().toISOString()))
    page.on('console', line => {
      if (line.type() === 'error' || /GPUDeviceLost|device lost|GPUValidationError/i.test(line.text()))
        console.error(name, new Date().toISOString(), line.text().slice(0, 500))
    })
    await page.addInitScript(observeFlightGPU, 'contact')
    try {
      const path = '/sandbox.html?start=landed&at=' + location + ',0&heading=' + heading + '&weather=98&time=12:45'
      await page.goto(new URL(path, app.resolvedUrls.local[0]).href, { waitUntil:'domcontentloaded' })
      await page.waitForFunction(() => window.contactProof.losses || window.contactProof.errors.length || document.querySelector('#space[data-state=ready]'), null, { timeout:150000 })
      await page.waitForFunction(() => window.contactProof.losses || window.contactProof.errors.length ||
        Object.entries(window.contactProof.live).some(([k,n]) => k.endsWith(' camera') && n >= 20), null, { timeout:45000 })
      await page.evaluate(() => window.drainContact?.())
      const proof = await page.evaluate(() => window.contactProof)
      const { launch, live, losses } = proof
      console.log(name, JSON.stringify(proof))
      assert.ok(proof.adapter, name + ' WebGPU device')
      assert.deepEqual(proof.errors, [])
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
    } catch (error) {
      const state = await page.evaluate(() => ({
        at: performance.now(), status: document.querySelector('#space')?.dataset.state,
        fault: document.querySelector('.fault')?.textContent, proof: window.contactProof,
      })).catch(() => null)
      console.error(name, 'failed', JSON.stringify({ state, errors }))
      throw error
    } finally {
      await page.close()
    }
  }
} finally {
  await browser?.close()
  await app.close()
}
