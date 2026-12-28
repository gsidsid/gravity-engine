// Drive the production bundle and the WebAssembly worker through the same
// controls as a pilot. Screens and failed runs stay in ignored artifacts/.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { runBrowser } from './browser.mjs'
import { equipment } from '../src/sandbox/avionics/vehicle.ts'

const clearance = (height) => (height - equipment('kestrel').gear.supportM).toFixed(3)

await runBrowser(
  async ({ page, url }) => {
    page.setDefaultTimeout(45000)
    const root = page.locator('main.sandbox')
    const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
    const click = (name) => button(name).click()
    const key = (k) => page.keyboard.press(k)
    // The ground shows first. Pictures wait for its plants and port as well.
    const ready = () => page.waitForSelector('#space[data-state=ready]:not([data-scenery=loading])')
    const field = (name) => root.getAttribute('data-' + name)
    const number = async (name) => Number(await field(name))
    const wait = (key, value) =>
      page.waitForFunction(([k, v]) => document.querySelector('main')?.dataset[k] === v, [key, value])
    const below = (key, value) =>
      page.waitForFunction(
        ([k, v]) => Number(document.querySelector('main').dataset[k]) < v,
        [key, value],
      )
    const above = (key, value) =>
      page.waitForFunction(
        ([k, v]) => Number(document.querySelector('main').dataset[k]) > v,
        [key, value],
      )
    const settle = () =>
      page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
          ),
      )
    const shot = async (name) => {
      await page.mouse.move(2, 2)
      await settle()
      const file = 'artifacts/sandbox-' + name + '.jpg'
      const raw = await page.screenshot({ path: file, type: 'jpeg', quality: 94 })
      const { width, height } = page.viewportSize()
      const { data, info } = await sharp(raw)
        .extract({
          left: Math.floor(width * 0.18),
          top: Math.floor(height * 0.26),
          width: Math.floor(width * 0.64),
          height: Math.floor(height * 0.44),
        })
        .raw()
        .toBuffer({ resolveWithObject: true })
      const { channels } = await sharp(data, { raw: info }).stats()
      assert.ok(
        channels.slice(0, 3).some((c) => c.max > 90 && c.stdev > 6),
        name + ' missing 3D content',
      )
    }
    const controlsFit = async () => {
      await settle()
      const clipped = await page
        .locator(
          '.time button,.choose,.instruments button,.throttle,.guidance button,.sequence button,.altimeter,.world-start button,.world-jump',
        )
        .evaluateAll((nodes) =>
          nodes
            .filter((n) => {
              const b = n.getBoundingClientRect()
              return (
                b.width &&
                b.height &&
                getComputedStyle(n).visibility !== 'hidden' &&
                (b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1)
              )
            })
            .map((n) => n.getAttribute('aria-label') || n.textContent),
        )
      assert.deepEqual(clipped, [], 'Clipped controls at ' + JSON.stringify(page.viewportSize()))
    }
    const wheel = async (delta, level) => {
      await page.mouse.move(500, 350)
      // Each band now has independent zoom travel plus a detent, and
      // momentum from one crossing must not activate another one.
      const arrive = async stop => {
        const from = await number('navigation')
        const clicks = from===2 ? (stop===1?11:20) : 6
        for(let i=0;i<clicks;i++)await page.mouse.wheel(0,Math.sign(delta)*120)
        await wait('navigation',stop.toFixed(4))
      }
      if(level===2&&await number('navigation')===0)await arrive(1)
      await arrive(level)
    }
    const instrument = async (label) => {
      await click('Instruments')
      await click(label)
    }
    const checkpointData = async () => {
      const saved = page.waitForEvent('download')
      await instrument('Download checkpoint')
      const data = JSON.parse(await readFile(await (await saved).path(), 'utf8'))
      await key('Escape')
      return data
    }
    async function launch(label, mission, height) {
      if(mission==='entry'||mission==='station'){
        await page.goto(url+'/sandbox.html?flight='+mission)
      } else {
        await click('World')
        const panel = page.getByRole('dialog',{name:'World'})
        await panel.getByLabel('Destination').selectOption({label})
        await panel.getByRole('button',{name:'Airborne'}).click()
        if(height)await panel.getByLabel('Height',{exact:true}).fill(String(height))
        await panel.getByRole('button',{name:'Jump to location'}).click()
      }
      await wait('mission', mission)
      await page.locator('.loading').waitFor({ state: 'detached' })
      await ready()
      await wait('view', 'flight')
      await settle()
    }
    const center = async (loc) => {
      const box = await loc.boundingBox()
      assert.ok(box, 'Missing handle')
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    const at = () => center(page.locator('#node .origin'))
    async function pull(name, side, i) {
      await page.locator('#node .origin').waitFor()
      const origin = await at(),
        p = await center(button(name + ' ' + side))
      await page.mouse.move(p.x, p.y)
      await page.mouse.down()
      await page.mouse.move(p.x + (p.x - origin.x) * 0.63, p.y + (p.y - origin.y) * 0.63, { steps: 6 })
      await page.mouse.up()
      const val = Number((await field('dv')).split(',')[i])
      assert.ok(side === 'positive' ? val > 0 : val < 0, name + ' incorrect drag polarity')
    }
    const executable = async (label) => {
      await page.locator('button[aria-label="' + label + '"]:enabled').waitFor()
    }
    const external = [],
      sound = new Set()
    page.on('request', (request) => {
      const u = new URL(request.url())
      if (['https:', 'http:'].includes(u.protocol) && u.origin !== url) external.push(u.origin)
    })
    page.on('response', (reply) => {
      if (reply.ok() && reply.url().endsWith('.mp3')) sound.add(reply.url())
    })
    // The page builds its view again after the browser took its graphics away,
    // so that alone would pass. Any logged error fails the run.
    await page.addInitScript(() =>
      addEventListener(
        'webglcontextlost',
        () => {
          const { mission, view } = document.querySelector('main')?.dataset ?? {}
          console.error(`Graphics context lost: flight ${mission}, view ${view}`)
        },
        true,
      ),
    )
    await page.goto(url + '/sandbox.html?flight=station', { waitUntil: 'domcontentloaded' })
    await ready()
    await above('clock', 0)
    await page.evaluate(() => document.fonts.ready)
    await shot('flight')
    await controlsFit()
    assert.equal(await field('mission'), 'station')
    assert.equal(await field('pod'), 'freight')
    await click('Pause flight')
    await wait('status', 'Paused')
    const fuel = await number('fuel')
    assert.equal(fuel, 8000)
    await click('Switch tracking target')
    await wait('camera', 'station')
    await shot('station')
    await click('Switch tracking target')
    await wait('camera', 'track')
    await instrument('Save checkpoint')
    const checkpoint = await field('clock'),
      pose = await field('attitude')
    const restore = async () => {
      await instrument('Restore checkpoint')
      await wait('clock', checkpoint)
      await wait('status', 'Paused')
      await wait('attitude', pose)
      await wait('navigation', '2.0000')
    }
    await click('Instruments')
    await click('Mute sound')
    await click('Enable sound')
    await key('Escape')
    await key('Shift')
    await above('throttle', 65)
    await key('Control')
    await key('z')
    await wait('throttle', '100')
    for (const direction of ['w', 's', 'q', 'e', 'a', 'd']) {
      const start = await number('rcs')
      await page.keyboard.down(direction)
      await below('rcs', start - 0.015)
      if (direction === 'w') await shot('thrusters')
      await page.keyboard.up(direction)
    }
    assert.notEqual(await field('attitude'), pose)
    assert.equal(await number('fuel'), fuel)
    await page.keyboard.down('Space')
    await wait('status', 'Thrusting')
    await below('fuel', fuel - 10)
    await shot('thrust')
    await page.keyboard.up('Space')
    await wait('status', 'Coasting')
    await key('x')
    await wait('throttle', '0')
    await instrument('Mute sound')
    await key('Escape')
    assert.equal(sound.size, 5, 'local cockpit stems')
    await restore()
    console.log('Body axes, main engine, local audio and checkpoint passed')

    await wheel(-490, 1)
    await root.locator('.stick').waitFor()
    await wait('camera', 'pilot')
    await page.waitForSelector('main[data-projected]')
    await shot('cockpit')
    // Verify four interior points and the centre against the rendered physical displays.
    const verifyGlass = async (hasCue) => {
      const regions = await page.evaluate((hasCue) => {
        const panel = document.querySelector('main')
        const keys = ['throttle', 'stick', 'valve', 'assist']
        if (hasCue) keys.push('align')
        return keys.map((name) => {
          const target = document.querySelector('.' + name)
          const r = target.getBoundingClientRect()
          const variable = name === 'valve' ? 'engine' : name
          const error = Math.max(
            ...['left', 'top', 'width', 'height'].map((k, i) =>
              Math.abs(
                r[k] -
                  parseFloat(panel.style.getPropertyValue('--' + variable + '-' + k)) *
                    0.01 *
                    (i % 2 ? innerHeight : innerWidth),
              ),
            ),
          )
          const inside = [
            [0.5, 0.5],
            [0.22, 0.23],
            [0.78, 0.77],
            [0.78, 0.23],
            [0.22, 0.77],
          ].every(([u, v]) =>
            target.contains(document.elementFromPoint(r.x + r.width * u, r.y + r.height * v)),
          )
          return { name, inside, error }
        })
      }, hasCue)
      for (const r of regions) assert.ok(r.inside && r.error < 0.15, JSON.stringify(r))
    }
    await verifyGlass(false)
    const b = await page.locator('.throttle').boundingBox()
    for (const fraction of [0.15, 0.5, 0.85]) {
      await page.mouse.click(b.x + b.width / 2, b.y + b.height * fraction)
      assert.ok(Math.abs(100 - 100 * fraction - (await number('throttle'))) < 2)
    }
    await wheel(-490, 0)
    await wait('view', 'local')
    // Move a knot in the chart plane and use its stem for the third axis.
    // This exercises the same projected handles as a real pointer.
    const shift = async (name, dx, dy) => {
      // A new knot is drawn at an old place for one frame.
      await settle()
      const p = await center(button(name))
      await page.mouse.move(p.x, p.y)
      await page.mouse.down()
      await page.mouse.move(p.x + dx, p.y + dy, { steps: 6 })
      await page.mouse.up()
      await settle()
    }
    const point = page.locator('#maneuver-path [data-position]').first()
    const xyz = async () => (await point.getAttribute('data-position')).split(',').map(Number)
    await executable('Execute Maneuver')
    await click('Insert before waypoint 1')
    await wait('maneuver', 'draft')
    const initialXYZ = await xyz()
    await shift('Waypoint 1', -44, 30)
    const middle = await xyz()
    assert.ok(initialXYZ[0] !== middle[0] && initialXYZ[2] !== middle[2])
    assert.equal(initialXYZ[1], middle[1])
    await shift('Waypoint 1 height', 0, -90)
    const raised = await xyz()
    assert.ok(raised[1] > middle[1])
    assert.deepEqual([raised[0], raised[2]], [middle[0], middle[2]])
    await click('Expand route details')
    await page.getByLabel('Exact speed', { exact: true }).fill('18.4')
    await key('Enter')
    await click('Collapse route details')
    await executable('Execute Maneuver')
    assert.equal(await point.getAttribute('data-speed'), '18.4')
    assert.equal(await field('clock'), checkpoint)
    await shot('spline')
    await click('Execute Maneuver')
    await wait('maneuver', 'active')
    await wait('navigation', '1.0000')
    await above('clock', Number(checkpoint) + 0.1)
    await page.keyboard.down('q')
    await wait('program', 'none')
    await wait('maneuver', 'none')
    await page.keyboard.up('q')
    await restore()
    await wheel(-490, 1)
    await wheel(-490, 0)
    await wait('view', 'local')
    assert.equal(await page.locator('#node [data-arm]').count(), 0)
    assert.equal(await button('Single impulse').count(), 0)
    await click('Orbit target')
    await wait('maneuver', 'draft')
    await executable('Execute Maneuver')
    await shot('maneuver')
    await click('Execute Maneuver')
    await wait('navigation', '1.0000')
    await wait('maneuver', 'active')
    await wheel(490, 2)
    await wait('maneuver', 'active')
    await above('clock', Number(checkpoint) + 0.1)
    await page.keyboard.down('w')
    await wait('maneuver', 'none')
    await wait('program', 'none')
    await page.keyboard.up('w')
    assert.ok(await number('fuel') <= fuel)
    await restore()
    console.log('Projected glass, station-relative plotting, live clock and manual takeover passed')

    // Keep the node in the same place under three-axis edits and queued previews.
    await wheel(490, 3)
    await wait('band', 'ship')
    await wheel(490, 4)
    await wait('view', 'map')
    await page.locator('#node .origin').waitFor()
    await settle()
    const origin = await at()
    await pull('Prograde', 'positive', 0)
    await pull('Radial', 'negative', 1)
    await pull('Normal', 'positive', 2)
    const throttle = page.getByLabel('Burn throttle')
    for (const percent of [61, 14, 37, 49, 51, 60, 83, 100]) {
      await throttle.fill(String(percent))
      const p = await at()
      assert.ok(Math.hypot(origin.x - p.x, origin.y - p.y) < 0.25, 'camera moved during preview')
    }
    await executable('Execute burn')
    await shot('plan')
    assert.equal(await field('clock'), checkpoint)
    assert.equal(await number('fuel'), fuel)
    const epoch = await number('epoch')
    await page.mouse.move(origin.x, origin.y)
    await page.mouse.down()
    await page.mouse.move(origin.x + 96, origin.y + 76, { steps: 8 })
    await page.mouse.up()
    assert.notEqual(await number('epoch'), epoch)
    await click('Clear burn')
    await click('Prograde positive')
    await click('Load on navball')
    await wait('program', 'manual')
    await wait('navigation', '2.0000')
    await above('remaining', 9)
    await click('Cancel maneuver')
    await wait('program', 'none')
    console.log('Exterior dolly, orbital drag, fixed preview camera and navball handoff passed')

    await click('Shipyard')
    await wait('view', 'hangar')
    await click('Sensor array')
    await page.getByLabel('Propellant load').fill('3500')
    await wait('pod', 'survey')
    const span = page.locator('.loft-field[data-field=span]')
    const stock = await span.getAttribute('aria-valuenow')
    await span.press('ArrowLeft')
    const changed = await span.getAttribute('aria-valuenow')
    assert.notEqual(stock, changed)
    await click('Undo airframe change')
    assert.equal(await span.getAttribute('aria-valuenow'), stock)
    await click('Redo airframe change')
    await shot('shipyard')
    await click('Launch vehicle')
    await wait('view', 'flight')
    await wait('fuel', '3500.000000')
    const custom = await checkpointData()
    assert.equal(custom.pod, 'survey')
    assert.equal(custom.hull.span, Number(changed))
    assert.equal(custom.station.time_s, custom.craft.time_s)
    await click('World')
    await page.waitForFunction(() => document.querySelector('.world-sphere canvas')?.width > 64)
    await controlsFit()
    await shot('picker')
    await key('Escape')
    await launch('Estuary', 'marsh', 89.5)
    const seed = await number('seed')
    assert.ok(Number.isInteger(seed))
    assert.equal(new URL(page.url()).searchParams.get('seed'), String(seed))
    await page.waitForSelector('#space[data-surface=marsh][data-detail=true]')
    await wait('status', 'Paused')
    const survey = await checkpointData()
    assert.equal(survey.seed, seed)
    assert.deepEqual(survey.hull, custom.hull)
    await wheel(-490, 1)
    await page.waitForSelector('#radar[data-relief=pass]', { state: 'attached' })
    await shot('estuary')
    await wheel(-490, 0)
    await wait('view', 'local')
    await wheel(980, 2)
    await wait('view', 'flight')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await ready()
    await wait('seed', String(seed))
    await restore()
    assert.equal(await number('fuel'), fuel)
    const original = await checkpointData()
    assert.equal(original.mission, 'station')
    assert.equal(original.station.time_s, original.craft.time_s)
    assert.equal(original.craft.time_s.toFixed(5), checkpoint)
    console.log('Airframe edits, deterministic flight links, terrain and checkpoint export passed')

    await launch('Copper terminal', 'dustport', 105)
    await wait('clearance', clearance(105))
    await page.waitForSelector('#radar[data-relief=descent]', { state: 'attached' })
    await shot('terminal')
    await wheel(-490, 1)
    await verifyGlass(true)
    await wheel(-490, 0)
    await wait('view', 'local')
    await shot('landing-scan')
    await wheel(980, 2)
    // A fitted Kestrel otherwise brakes and hovers before impact.
    await wait('flight', 'active')
    await key('j')
    await wait('flight', 'off')
    await click('Resume flight')
    await below('clearance', 95)
    await page.getByRole('status', { name: 'Impact' }).waitFor()
    await click('Restart flight')
    await wait('status', 'Paused')
    await wait('clearance', clearance(105))
    await launch('Island coast', 'meadow')
    await page.waitForSelector('#space[data-surface=meadow]')
    assert.equal(await field('at'),'-800000,1880000')
    assert.equal(await field('globe'),'true')
    assert.equal(await field('heading'),'278')
    await shot('ocean')
    // Keep exercising the point landing range as a replay-only fixture.
    await page.goto(url+'/sandbox.html?flight=landing&globe=0')
    await ready()
    await wait('clearance', clearance(190))
    await shot('pad')
    await launch('Re-entry', 'entry')
    await above('temperature', 305)
    await key('Period')
    await key('Period')
    await above('temperature', 850)
    await key('p')
    await shot('entry')
    await click('Shipyard')
    await page.getByLabel('Shield mass').fill('0')
    await click('Launch vehicle')
    await wait('status', 'Coasting')
    await key('Period')
    await key('Period')
    await key('Period')
    await page.getByRole('status', { name: 'Hull failure' }).waitFor()
    await shot('failure')
    console.log('Vertical clearance, impact, reset, sea and atmospheric heating passed')
    await click('Thermal lab')
    await page.getByLabel('Entry timeline').waitFor()
    await shot('lab')
    await page.getByLabel('Ablator mass').fill('0')
    await click('Run entry')
    await page.locator('.entry-data small').filter({ hasText: /^0 kg/ }).waitFor()
    await page.getByLabel('Entry timeline').fill('155')
    await page.getByText('Feed lost', { exact: true }).waitFor()
    await page.getByLabel('Entry timeline').fill('0')
    await page.getByText('Feed intact', { exact: true }).waitFor()
    await click('Fly entry')
    await wait('mission', 'entry')
    await launch('Station', 'station')
    // Exercise the live state/panel race on every run. Use GRAVITY_STRESS=1
    // when investigating intermittent failures across many transitions.
    const openings = process.env.GRAVITY_STRESS === '1' ? 12 : 4
    for (let i = 0; i < openings; i++) {
      await key('v')
      await wait('view', 'local')
      await button('Execute Maneuver').waitFor()
      await key('v')
      await wait('view', 'flight')
      await settle()
    }
    await key('1')
    await wait('navigation', '2.0000')
    await click('Pause flight')
    for (const [width, height] of [
      [1280, 720],
      [1920, 1080],
      [2000, 840],
    ]) {
      await page.setViewportSize({ width, height })
      await controlsFit()
      await wheel(-490, 1)
      await controlsFit()
      await wheel(490, 2)
    }
    assert.deepEqual(external, [], 'Unexpected network access')
    console.log('Desktop sandbox passed with production workers and offline assets')
  },
  { built: true, width: 1440, height: 900, serveDir: process.env.GRAVITY_SANDBOX_DIST },
)
