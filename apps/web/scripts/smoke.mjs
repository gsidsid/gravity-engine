// Opens Range 04 at a pad, enters and leaves the cockpit, climbs, and starts
// down on the automatic landing. It does not wait for the touchdown, which
// takes too long without a graphics card: tests/port-operations.test.mjs does.
// Run it before you merge a branch that joins several parts:
//   npm run smoke
// It fails on any page, shader or console error, a lost graphics context, and
// a clock or height that stands still. The view is tiny, so that it also runs
// without a graphics card. It says nothing about looks or speed.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { build, preview } from 'vite'

const root = resolve(import.meta.dirname, '..')
const outDir = await mkdtemp(join(tmpdir(), 'gravity-smoke-'))
const started = Date.now()
const errors = []
let step = 'build',
  server,
  browser
const say = (text) =>
  console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(6)} s  ${text}`)

try {
  await build({
    root,
    logLevel: 'error',
    build: { outDir, emptyOutDir: true, minify: false, reportCompressedSize: false },
  })
  say('built')
  server = await preview({
    root,
    logLevel: 'error',
    build: { outDir },
    preview: { host: '127.0.0.1', port: 0 },
  })
  const { GRAVITY_BROWSER: channel, GRAVITY_CHROME: executablePath } = process.env
  browser = await chromium.launch({
    ...(executablePath ? { executablePath } : { channel: channel ?? 'chrome' }),
    args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 160, height: 90 } })
  page.on('crash', () => errors.push('The page crashed'))
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.addInitScript(() =>
    addEventListener(
      'webglcontextlost',
      () => window.interrupted || console.error('Graphics context lost'),
      true,
    ),
  )

  // Waits for a condition on the flight's own numbers, and stops at the first error.
  const until = async (what, met, seconds = 90) => {
    step = what
    for (const end = Date.now() + seconds * 1000; ; await page.waitForTimeout(250)) {
      assert.deepEqual(errors, [], `Errors during "${what}"`)
      const now = await page.evaluate(() => {
        const main = document.querySelector('main')
        const fault = document.querySelector('[role=alert]')?.textContent
        const outcome = document.querySelector('.outcome')?.ariaLabel
        const scene = document.querySelector('#space')?.dataset.state
        return { ...main?.dataset, fault, outcome, scene }
      })
      assert.ok(!now.fault, `Fault during "${what}": ${now.fault}`)
      if (met(now)) {
        say(what)
        return now
      }
      assert.ok(Date.now() < end, `No "${what}" within ${seconds} s: ${JSON.stringify(now)}`)
    }
  }
  // Two drawn frames, so that a fault of the new view has shown itself.
  const drawn = () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    )

  const { port } = server.httpServer.address()
  await page.goto(`http://127.0.0.1:${port}/sandbox.html?flight=spaceport&stand=P1`)
  await until('scene ready', (s) => s.scene === 'ready', 240)

  for (let i = 0; i < 4 && (await page.locator('main').getAttribute('data-camera')) !== 'pilot'; i++) {
    await page.keyboard.press('c')
    await drawn()
  }
  await until('in the cockpit', (s) => s.camera === 'pilot')
  await drawn()
  await page.keyboard.press('c')
  await until('out of the cockpit', (s) => s.camera !== 'pilot')
  await drawn()

  const rest = await until('waiting', (s) => s.status === 'Paused')
  await page.keyboard.press('p')
  await until('clock runs', (s) => +s.clock > +rest.clock + 0.2)

  await page.keyboard.down('i')
  let low = Infinity
  const climbing = (s) => {
    low = Math.min(low, +s.clearance)
    return +s.clearance > low + 3
  }
  await until('climbing', climbing, 240)
  await page.keyboard.up('i')

  // Lost graphics come back with the whole scene. The flight waits meanwhile
  // and then goes on without a key press.
  const interrupt = () =>
    page.evaluate(() => {
      const lens = document.querySelector('#space').getContext('webgl2').getExtension('WEBGL_lose_context')
      window.interrupted = true
      addEventListener('webglcontextlost', () => setTimeout(() => lens.restoreContext(), 300), { capture: true, once: true })
      lens.loseContext()
    })
  // The engine runs at a few percent, so that the ship stays above its pad.
  await page.keyboard.press('x')
  await page.keyboard.press('Shift')
  await page.keyboard.press('Shift')
  await page.keyboard.press('Enter')
  await until('engine switched on', (s) => s.latched === 'true')
  await interrupt()
  const held = await until('graphics lost', (s) => s.scene !== 'ready' && s.status === 'Paused')
  await until('graphics back', (s) => s.scene === 'ready', 240)
  const on = await until('clock runs again', (s) => +s.clock > +held.clock + 0.2)
  assert.equal(on.latched, 'true', 'the engine went off with the graphics')
  await page.keyboard.press('Enter')
  await until('engine switched off', (s) => s.latched === 'false')

  // A flight that the pilot paused stays paused through the same loss.
  await page.keyboard.press('p')
  await until('paused by the pilot', (s) => s.status === 'Paused')
  await interrupt()
  const still = await until('graphics lost while paused', (s) => s.scene !== 'ready')
  await until('graphics back while paused', (s) => s.scene === 'ready', 240)
  for (let i = 0; i < 3; i++) await drawn()
  const kept = await until('still paused', (s) => s.scene === 'ready')
  assert.equal(kept.status, 'Paused')
  assert.equal(kept.clock, still.clock)
  await page.keyboard.press('p')
  await until('clock runs after the pause', (s) => +s.clock > +kept.clock + 0.2)

  // The panel is larger than this view, so the button is pressed directly.
  await page.locator('.approach-control').dispatchEvent('click')
  await until('landing on its own', (s) => s.approach === 'coupled')
  let top = 0
  await until(
    'coming down on its own',
    (s) => {
      assert.equal(s.approach, 'coupled')
      top = Math.max(top, +s.clearance)
      return +s.clearance < top - 2
    },
    240,
  )
  await drawn()
  assert.deepEqual(errors, [])
  say('Passed. The touchdown is not part of this check.')
} catch (fault) {
  console.error(`Failed at "${step}"`)
  for (const text of new Set(errors)) console.error(text.slice(0, 2000))
  console.error(fault.message)
  process.exitCode = 1
} finally {
  await browser?.close()
  await server?.close()
  await rm(outDir, { recursive: true, force: true })
}
