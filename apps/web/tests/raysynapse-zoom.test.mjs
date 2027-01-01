// GRAVITY_BROWSER=chrome node tests/raysynapse-zoom.test.mjs --production [dist]
import assert from 'node:assert/strict'
import test from 'node:test'
import { resolve } from 'node:path'
import { observeCanvas, observeGPU, softwareWebGPU, webGPUArgs } from '../scripts/gpu-observer.mjs'

// A native frame can upload the same constants for more than one pass.
// Pair the last upload seen by the flight camera with a submitted picture.
// No screenshots, readbacks, or changes to the production app.
function observeHistory() {
  const write = GPUQueue.prototype.writeBuffer
  const records = window.flightHistory = []
  let latest, camera
  GPUQueue.prototype.writeBuffer = function (...args) {
    const [buffer, , data, start = 0] = args
    if (buffer.label === 'Frame constants') {
      // As in readLens(), Emdawn passes the Wasm heap as bytes.
      const frame = new Float32Array(data.buffer, data.byteOffset + start, 120)
      latest = { eye: [...frame.subarray(64,67)], weight: frame[100], age: frame[101],
        gain: frame[116], attachment: frame[119] }
    }
    if (latest && buffer.label === 'RaySynapse • planetary surfaces') {
      const surface = new Float32Array(data, start, 88)
      camera = { ...latest, near: surface[72], surfaceScale: surface[87] }
      latest = undefined
    }
    return write.apply(this, args)
  }
  window.__recordUploads = (_, state) => {
    if (state === 'ready') records.push(camera)
    camera = undefined
  }
}

function summarize(records) {
  assert(records.length > 2)
  let moves = 0, nearChanges = 0, resets = 0
  for (const [i, frame] of records.entries()) {
    assert(frame && Number.isInteger(frame.age) && frame.age >= 0 && frame.age < 1024 && frame.near > 0,
      'Missing flight camera')
    assert(frame.weight >= 0 && frame.weight < 1, 'Unexpected native history weight')
    assert(frame.gain > 0 && frame.attachment > 0)
    assert.equal(frame.surfaceScale, Math.fround(frame.gain * frame.attachment),
      'The custom surface diverged from the native exposed radiance')
    if (!frame.weight) {
      assert.equal(frame.age, 1, 'A new shot must start at sample one')
      resets++
    }
    if (!i) continue
    const previous = records[i-1]
    if (frame.weight) assert.equal(frame.age, (previous.age + 1) % 1024, 'Skipped native sample')
    if (Math.hypot(...frame.eye.map((v, j) => v - previous.eye[j])) > .01) moves++
    if (frame.near !== previous.near) nearChanges++
  }
  return { frames: records.length, moves, nearChanges, resets }
}

test('the zoom audit distinguishes a wrapped sample from a new shot', () => {
  const record = (age, weight = .88) => ({ age, weight, near: .12, eye: [1,2,3],
    gain: 2, attachment: .25, surfaceScale: .5 })
  const sequence = [record(1023), record(0), record(1), record(2), record(1,0)]
  assert.equal(summarize(sequence).resets, 1)
  assert.throws(() => summarize(sequence.slice(2).concat(record(4,0))))
  assert.throws(() => summarize(sequence.slice(2).concat(record(1))))
  assert.throws(() => summarize(sequence.slice(2).concat(record(1024))))
  assert.throws(() => summarize([{ ...sequence[0], surfaceScale: .25 }, ...sequence.slice(1)]), /radiance/)
})

const production = process.argv.indexOf('--production')
if (production >= 0) test('history follows the active flight rig through drag, cockpit and orbital zoom', { timeout: 240000 }, async t => {
  const { preview } = await import('vite')
  const { chromium } = await import('playwright')
  const root = resolve(import.meta.dirname, '..')
  const server = await preview({
    root, configFile: false, logLevel: 'error',
    build: { outDir: resolve(process.argv[production + 1] ?? resolve(root, 'dist')) },
    preview: { host: '127.0.0.1', port: 0 },
  })
  t.after(() => server.close())
  const browser = await chromium.launch({
    channel: process.env.GRAVITY_BROWSER, headless: !process.env.GRAVITY_HEADED, args: webGPUArgs(),
  })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' })
  const errors = []
  page.on('console', entry => entry.type() === 'error' && errors.push(entry.text()))
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(observeGPU)
  await page.addInitScript(observeCanvas)
  await page.addInitScript(observeHistory)
  await page.goto(new URL('/sandbox.html?flight=station', server.resolvedUrls.local[0]).href)
  await page.waitForSelector('#space[data-renderer=raysynapse][data-state=ready]', { timeout: 120000 })
  await page.waitForSelector('.hud:not([inert])', { state: 'attached' })
  if (!softwareWebGPU) assert.equal(await page.evaluate(() => window.gpuProbe.info().software), false)

  const button = name => page.getByRole('button', { name, exact: true })
  const count = () => page.evaluate(() => window.flightHistory.length)
  const shots = {}
  async function take(name, frames, act = async () => {}) {
    const start = await count()
    await act()
    await page.waitForFunction(n => window.flightHistory.length >= n, await count() + frames)
    shots[name] = summarize(await page.evaluate(i => window.flightHistory.slice(i), start))
  }
  if (await button('Resume flight').count()) await page.keyboard.press('KeyP')
  await button('Pause flight').waitFor()
  await take('live', 36)
  await page.keyboard.press('KeyP')
  await button('Resume flight').waitFor()
  await take('drag', 18, async () => {
    await page.mouse.move(390,320)
    await page.mouse.down()
    await page.mouse.move(790,465,{steps:24})
    await page.mouse.up()
  })
  await take('recenter', 20, () => page.keyboard.press('KeyF'))
  for (const [name, target] of [['cockpit', 1], ['ship', 2]]) {
    await take(name, 6, async () => {
      await button('Cockpit').click()
      await page.waitForSelector('main[data-navigation="' + target.toFixed(4) + '"]')
    })
  }
  await take('wheel', 54, async () => {
    await page.mouse.move(470,375)
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 100)
  })
  await take('orbit', 3, async () => {
    await button('Orbit').click()
    await page.waitForFunction(() => +document.querySelector('main').dataset.navigation > 3.66)
  })
  await take('return', 3, async () => {
    await button('Flight').click()
    await page.waitForFunction(() => +document.querySelector('main').dataset.navigation < 2.3)
  })
  console.table(shots)
  assert.deepEqual(errors, [])
  assert(shots.live.resets < 3, 'Continuous sunlight restarted accumulation')
  assert(shots.recenter.resets >= 1, 'Recenter reused a distant view')
  for (const key of ['drag','cockpit','ship','wheel','orbit','return']) {
    const { moves, resets, nearChanges } = shots[key]
    assert(moves > 4, key + ' did not move the eye')
    if (key === 'orbit' || key === 'return') assert(nearChanges > 3, 'The lens did not traverse the orbit ramp')
    assert(resets < .6 * moves, key + ' repeatedly lost history during a smooth move')
  }

  // The orbital rig stays at unity. Also observe a dark ground view
  // through several frames of native histogram feedback and motion.
  await page.goto(new URL('/sandbox.html?flight=spaceport&follow=tanker', server.resolvedUrls.local[0]).href)
  await page.waitForSelector('#space[data-renderer=raysynapse][data-state=ready]', { timeout: 120000 })
  if (await button('Resume flight').count()) await page.keyboard.press('KeyP')
  await button('Pause flight').waitFor()
  await take('tanker', 72)
  const gains = await page.evaluate(() => window.flightHistory.slice(-24).map(frame => frame.gain))
  assert.equal(await page.locator('main.sandbox').getAttribute('data-follow'), 'tanker')
  assert(gains.every(g => g >= .999 && g <= 2.101), 'Daylight exposure out of bounds')
  assert(gains.some(g => g > 1.05), 'The exposure audit did not exercise a non-unity gain')
  t.diagnostic('Tanker gain range ' + Math.min(...gains).toFixed(3) + ' to ' + Math.max(...gains).toFixed(3))
  assert.deepEqual(errors, [])
})
