// Run after npm run build. Exercise the shipped World panel and game
// camera, without renderer hooks. Optional argv[2] saves the open report.
import { webGPUArgs } from './gpu-observer.mjs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const app = await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0,strictPort:true}})
let browser
try {
  browser = await chromium.launch({channel:process.env.GRAVITY_BROWSER, args: webGPUArgs()})
  const page = await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2})
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const base = new URL('/sandbox.html', app.resolvedUrls.local[0])
  const panel = page.getByRole('dialog', {name:'World'})
  const summary = panel.locator('.camera-report summary')
  await page.goto(base.href, {waitUntil:'domcontentloaded'})
  await summary.click()
  const build = await summary.innerText()
  assert.match(await panel.locator('.camera-report section').innerText(), /F2/)
  if (process.env.GRAVITY_SOURCE_REVISION)
    assert.ok(build.includes(process.env.GRAVITY_SOURCE_REVISION.slice(0,9)), build)
  base.search = '?start=landed&at=-10.5883,-99.8597,0&heading=255&weather=98&time=12:45'
  await page.goto(base.href, {waitUntil:'domcontentloaded'})
  const view = page.locator('#space[data-state=ready]')
  await view.waitFor({timeout:150000})
  const tilt = async y => {
    await page.mouse.move(780, 420)
    await page.mouse.down()
    await page.mouse.move(780, y, {steps:32})
    await page.mouse.up()
  }
  await tilt(665)
  await tilt(275)
  await page.keyboard.press('F2')
  await summary.click()
  const details = panel.locator('.camera-report section')
  await details.locator('dd').first().waitFor()
  const values = await details.evaluate(el => Object.fromEntries(
    Array.from(el.querySelectorAll('dt'), dt => [dt.textContent,dt.nextElementSibling.textContent])))
  const {internal,output} = await page.locator('#space').evaluate(c => ({
    internal:c.dataset.renderSize?.replace('x','×'),output:c.width+'×'+c.height,
  }))
  assert.ok(parseFloat(values['Draw rate']) > 0)
  assert.ok(parseFloat(values['1% low']) > 0 && parseFloat(values['1% low']) <= parseFloat(values['Draw rate']))
  assert.ok(parseFloat(values['Longest interval']) >= parseFloat(values['95th percentile']))
  assert.equal(values['Internal resolution'], internal)
  assert.equal(values['Output resolution'], output)
  assert.ok(values['Terrain coverage missing'])
  console.log(build, await details.innerText())
  if (process.argv[2]) await page.screenshot({path:process.argv[2]})
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({width, height:812})
    assert.ok(await details.evaluate(el => {
      const rect = el.getBoundingClientRect()
      return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && el.scrollWidth <= el.clientWidth
    }), 'Report does not fit at width '+width)
  }
  await page.setViewportSize({width:1440, height:900})
  const preferRate = details.getByRole('switch', {name:'Prefer frame rate'})
  assert.equal(await preferRate.getAttribute('aria-checked'), 'false')
  await preferRate.click()
  assert.equal(await preferRate.getAttribute('aria-checked'), 'true')
  const resume = async () => {
    await page.keyboard.press('Escape')
    await details.waitFor({state:'hidden'})
    assert.ok(await panel.isVisible())
    await page.keyboard.press('Escape')
    await panel.waitFor({state:'hidden'})
  }
  // The World display can resize while the game is stopped. Only the
  // first new flight picture should change the output dimensions.
  const resolution = () => view.evaluate(c => c.width+'×'+c.height)
  assert.equal(await resolution(),output)
  await resume()
  await page.waitForFunction(() => {
    const c = document.querySelector('#space')
    return c.width * c.height <= 1450000 && c.width * c.height >= 1440000
  })
  const reduced = await resolution()
  await page.keyboard.press('F2')
  await summary.click()
  assert.equal(await preferRate.getAttribute('aria-checked'), 'true')
  await preferRate.focus()
  await page.keyboard.press('Space')
  assert.equal(await preferRate.getAttribute('aria-checked'), 'false')
  assert.equal(await resolution(),reduced)
  await resume()
  await page.waitForFunction(expected => {
    const c = document.querySelector('#space')
    return c.width+'×'+c.height === expected
  }, output)
  console.log('Switched output', output, reduced, await resolution())
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await app.close()
}
