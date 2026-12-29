// Real cockpit, Babylon projection and live worker. Run using the shared
// browser queue with an output directory and optionally one or more cases.
import { webGPUArgs } from './gpu-observer.mjs'
import { resolve } from 'node:path'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { largeText, unreachable } from '../tests/reader.ts'

const output = resolve(process.argv[2] ?? 'artifacts/local-nav')
const tests = process.argv.slice(3)
const run = tests.length
  ? tests
  : ['station', 'guidance', 'numeric', 'orbit', 'snowport', 'dustport', 'touchdown', 'access']
await mkdir(output, { recursive: true })
const server = await createServer({
  root: resolve(import.meta.dirname, '..'),
  cacheDir: resolve(output, 'vite'),
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
  logLevel: 'error',
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER ?? 'chrome',
    args: ['--mute-audio', ...webGPUArgs()],
  })
  const errors = []
  const desktop = { width: 1440, height: 900 }
  const page = await browser.newPage({ viewport: desktop })
  page.setDefaultTimeout(24000)
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (s) => {
    if (s.type() === 'error') {
      console.error(s.text())
      errors.push(s.text())
    }
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const get = (name) => page.getByLabel(name, { exact: true })
  const click = async (name) => {
    await button(name).click()
    await settle()
  }
  const settle = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
        ),
    )
  const ready = async () => {
    await page.waitForSelector('.path-sequence[data-ready=true]')
    await settle()
  }
  const wait = (key, value) =>
    page.waitForFunction(([k, v]) => document.querySelector('main')?.dataset[k] === v, [key, value])
  const field = (key) => page.locator('main').getAttribute('data-' + key)
  const point = page.locator('#maneuver-path [data-position]').first()
  const xyz = async () => (await point.getAttribute('data-position')).split(',').map(Number)
  const enter = async (name, v, key = 'Enter') => {
    await get(name).fill(String(v))
    await page.keyboard.press(key)
    await settle()
  }
  const shot = async (name) => {
    await page.mouse.move(2, 2)
    await settle()
    await page.screenshot({ path: resolve(output, name + '.jpg'), type: 'jpeg', quality: 95 })
    console.log(
      name,
      await field('navigation'),
      (await page.locator('.path-report').allTextContents()).join(' '),
    )
  }
  async function drag(x, y, dx, dy) {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx, y + dy, { steps: 5 })
    await page.mouse.up()
    await settle()
  }
  async function shift(name, dx, dy) {
    const el = button(name)
    const [x, y, offset, hit] = await el.evaluate((n) => {
      const rect = n.getBoundingClientRect(),
        x = rect.x + rect.width / 2,
        y = rect.y + rect.height / 2
      const m = new DOMMatrix(getComputedStyle(n).transform)
      return [x, y, Math.hypot(x - m.e, y - m.f), n.contains(document.elementFromPoint(x, y))]
    })
    assert.ok(hit && offset < 1, name + ' at ' + [x, y, offset, hit])
    await drag(x, y, dx, dy)
  }
  async function launch(mission) {
    await page.setViewportSize(desktop)
    await page.goto(server.resolvedUrls.local[0] + 'sandbox.html?flight=' + mission)
    await page.waitForSelector('#space[data-state=ready]')
    if ((await field('status')) !== 'Paused') await page.keyboard.press('p')
    await wait('status', 'Paused')
    await page.keyboard.press('v')
    await wait('navigation', '0.0000')
    await ready()
    return await field('clock')
  }
  async function reachable() {
    const blocked = await page
      .locator(
        '.path-sequence button,.path-sequence input,.scope-controls button,.scope-controls input',
      )
      .evaluateAll((nodes) => {
        const blocked = []
        for (const n of nodes) {
          if (n.offsetWidth === 0 || n.disabled) continue
          n.scrollIntoView({ block: 'nearest' })
          const b = n.getBoundingClientRect()
          if (!n.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)))
            blocked.push(n.ariaLabel)
        }
        return blocked
      })
    assert.deepEqual(blocked, [])
  }
  for (const test of run.filter((test) => test !== 'access')) {
    try {
      const time = await launch(
        test === 'touchdown'
          ? 'dustport'
          : ['numeric', 'guidance', 'orbit'].includes(test)
            ? 'station'
            : test,
      )
      if (test === 'touchdown') {
        const inspector = page.locator('.path-sequence')
        assert.equal(await inspector.getAttribute('data-vehicle'), 'kestrel')
        await click('Expand route details')
        assert.match(await inspector.innerText(), /lift/i)
        assert.ok(await button('Execute Maneuver').isEnabled())
        const fuel = Number(await field('fuel'))
        await shot('landing-plan')
        await click('Execute Maneuver')
        await wait('maneuver', 'active')
        await wait('navigation', '1.0000')
        await page.waitForFunction(
          (t) => Number(document.querySelector('main').dataset.clock) > t,
          +time + 5,
          { timeout: 60000 },
        )
        await shot('landing-flare')
        await page.getByRole('status', { name: 'Touchdown' }).waitFor({ timeout: 110000 })
        assert.ok(Number(await field('fuel')) < fuel)
        await shot('touchdown')
      } else if (test === 'station') {
        await shot('station')
        await reachable()
        assert.ok(await button('Execute Maneuver').isEnabled())
        await click('Insert before waypoint 1')
        const [x, y, z] = await xyz()
        await shift('Waypoint 1', -44, 30)
        const middle = await xyz()
        assert.ok(x !== middle[0] && y === middle[1] && z !== middle[2])
        await shift('Waypoint 1 height', 0, -90)
        const raised = await xyz()
        assert.ok(raised[1] > y && raised[0] === middle[0] && raised[2] === middle[2])
        await click('Expand route details')
        await enter('Exact speed', 18.4)
        await click('Collapse route details')
        await ready()
        await shot('spline')
        assert.equal(await field('clock'), time)
        assert.equal(await point.getAttribute('data-speed'), '18.4')
        assert.ok(await button('Execute Maneuver').isEnabled())
        await click('Execute Maneuver')
        await wait('maneuver', 'active')
        await wait('navigation', '1.0000')
        await page.waitForFunction(
          (t) => Number(document.querySelector('main').dataset.clock) > +t + 0.18,
          time,
        )
        await shot('flight')
        assert.equal(await page.locator('#wake').getAttribute('data-indication'), 'maneuver')
        await page.keyboard.down('q')
        await wait('program', 'none')
        await wait('maneuver', 'none')
        await page.keyboard.up('q')
      } else if (test === 'guidance') {
        await page.setViewportSize({ width: 1280, height: 720 })
        await settle()
        await reachable()
        await shot('station-720')
        await page.setViewportSize(desktop)
        await settle()
        await click('Execute Maneuver')
        await wait('maneuver', 'active')
        await wait('navigation', '1.0000')
        for (const seconds of [2.4, 6.5]) {
          await page.waitForFunction(
            (t) => Number(document.querySelector('main').dataset.clock) > t,
            +time + seconds,
          )
          await shot('guide-' + seconds)
          assert.equal(await page.locator('#wake').getAttribute('data-indication'), 'maneuver')
        }
        await page.keyboard.down('q')
        await wait('program', 'none')
        await page.keyboard.up('q')
      } else if (test === 'numeric') {
        await click('Expand route details')
        await click('Constrain arrival attitude')
        await enter('Arrival bank', 45)
        await ready()
        assert.ok(await button('Execute Maneuver').isEnabled())
        await shot('locked')
        await click('Constrain arrival attitude')
        await enter('East velocity', 2)
        await enter('North velocity', -1)
        await enter('Up velocity', 1.2)
        await enter('East velocity', 9, 'Escape')
        for (const [axis, v] of [
          ['East', '2'],
          ['North', '-1'],
          ['Up', '1.2'],
        ]) {
          assert.equal(await get(axis + ' velocity').inputValue(), v)
        }
        await click('Front view, east and height')
        const original = await xyz()
        await shift('Waypoint 1', -31, -24)
        const a = await xyz()
        assert.ok(a[0] < original[0] && a[1] > original[1] && a[2] === original[2])
        await click('Side view, north and height')
        await shift('Waypoint 1', 18, 19)
        const b = await xyz()
        assert.ok(a[0] === b[0] && a[1] > b[1] && a[2] > b[2])
        await click('Top view, east and north')
        await shift('Waypoint 1', -23, 15)
        const c = await xyz()
        assert.ok(b[0] > c[0] && b[1] === c[1] && b[2] < c[2])
        await enter('Leg duration', 1)
        await ready()
        await shot('infeasible')
        assert.ok(await button('Execute Maneuver').isDisabled())
        assert.equal(await field('clock'), time)
      } else if (test === 'orbit') {
        assert.equal(await page.locator('#node [data-arm]').count(), 0)
        assert.equal(await button('Single impulse').count(), 0)
        await click('Orbit target')
        assert.equal(await get('Orbit radius').inputValue(), '300')
        await click('Reverse orbit direction')
        await click('Repeat')
        assert.equal(await button('Repeat').getAttribute('aria-pressed'), 'false')
        await ready()
        await shot('circle')
        assert.ok(await button('Execute Maneuver').isEnabled())
        await click('Reset route')
        await ready()
        assert.equal(await get('Orbit radius').count(), 0)
        assert.equal(await field('clock'), time)
      } else {
        await shot(test)
        assert.ok(
          await button('Execute Maneuver').isEnabled(),
          'Surface trial must meet the real pilot limits',
        )
        await click('Adjust scan altitude')
        const original = Number(await get('Reference height').inputValue())
        await click('Ship')
        await page.waitForFunction(
          (v) => Number(document.querySelector('#radar').dataset.level) > v + 2,
          original,
        )
        const high = Number(await get('Reference height').inputValue())
        await click('Ground')
        await page.waitForFunction(
          (v) => Number(document.querySelector('#radar').dataset.level) < v - 2,
          high,
        )
        const low = Number(await get('Reference height').inputValue())
        assert.ok(low < high, 'Expected a lower ground return')
        await enter('Exact reference height', Math.round((low + high) / 2))
        await page.waitForFunction(
          ([a, b]) => {
            const value = Number(document.querySelector('[aria-label="Reference height"]').value)
            return value > a && value < b
          },
          [low, high],
        )
        await shot(test + '-slice')
        await click('Close altitude controls')
        const before = await get('Scan radius').innerText()
        await page.mouse.move(440, 360)
        await page.keyboard.down('Alt')
        await page.mouse.wheel(0, 170)
        await page.keyboard.up('Alt')
        await page.waitForFunction(
          (v) => document.querySelector('[aria-label="Scan radius"]').innerText !== v,
          before,
        )
        const grip = button('Waypoint 1'),
          start = await grip.boundingBox()
        await page.keyboard.down('Shift')
        await drag(284, 334, 78, 52)
        await page.keyboard.up('Shift')
        const finish = await grip.boundingBox()
        assert.ok(Math.abs(finish.x - start.x) < 2 && Math.abs(finish.y - start.y) < 2, 'Release returns to ship')
        assert.equal(await field('clock'), time)
        await click('Fit route')
        await page.setViewportSize({ width: 393, height: 852 })
        await settle()
        await shot(test + '-phone')
        await reachable()
        await click('Expand route details')
        await reachable()
        await shot(test + '-phone-expanded')
      }
      console.log('PASS', test)
    } catch (e) {
      console.error('FAIL', test, e)
      errors.push(test + ' • ' + e.message)
      await shot(test + '-failure').catch(() => {})
    }
  }
  if (run.includes('access')) {
    await browser.close()
    browser = undefined
    await largeText(desktop, async (large) => {
      large.setDefaultTimeout(30000)
      await large.goto(server.resolvedUrls.local[0] + 'sandbox.html?flight=station')
      await large.waitForSelector('#space[data-state=ready]')
      if ((await large.locator('main').getAttribute('data-status')) !== 'Paused')
        await large.keyboard.press('p')
      await large.keyboard.press('v')
      await large.waitForSelector('main[data-navigation="0.0000"] .path-sequence[data-ready=true]')
      for (const viewport of [desktop, { width: 1280, height: 720 }]) {
        await large.setViewportSize(viewport)
        await large.evaluate(() => document.fonts.ready)
        await large.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        )
        const failures = await unreachable(
          large,
          '.path-sequence :is(button,input), .scope-controls :is(button,input)',
        )
        await large.screenshot({
          path: resolve(output, 'large-' + viewport.width + '.jpg'),
          type: 'jpeg',
          quality: 95,
        })
        if (failures.length) errors.push('Text zoom ' + viewport.width + ' ' + failures.join(', '))
        console.log(
          'Text zoom',
          viewport.width,
          failures.length ? 'blocked ' + failures.join(', ') : 'passed',
        )
      }
    })
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
