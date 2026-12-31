// Inspect consecutive WebGPU swap images during real flight. Readbacks and
// viewport probes alter the workload. Never use this run for frame timing.
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { observeCanvas, observeGPU, softwareWebGPU, webGPUArgs } from './gpu-observer.mjs'
import { observeCommands } from './flight-controls.mjs'
import { assets, routes } from './raysynapse-play.mjs'
import { imageDifference } from './renderer-webgpu.mjs'

const root = resolve(import.meta.dirname, '..')
const desktop = { width: 1280, height: 720 }
const departure = 'start=landed&at=25.8012,36.3046,0&stand=P1&time=00:00&weather=0'
const cameras = {
  cockpit: ['KeyC', 1, 'cockpit'], chase: ['KeyC', 2, 'ship'],
  orbit: ['KeyM', 4, 'orbit'], return: ['Digit1', 2, 'ship'],
}
// First cross the native/reconstruction threshold, then change only
// density, then only CSS size. Odd dimensions exercise both row strides.
const displays = { retina: [1013, 577, 2], density: [1013, 577, 1], desktop: [1280, 720, 1] }

// Serialized into Chrome. Retain two neighbours and a handful of review
// pictures per action. Sample RGB before the DOM instruments are composited.
export function transitionPictures() {
  const width = 160, height = 90, steps = [], errors = []
  let older, previous, still, step, count = 0
  function problem(f, message) {
    if (errors.length < 8) errors.push(f.action + ' #' + f.id + ' ' + message)
  }
  function sample(f, bytes, stride, bgra) {
    const { w, h } = f
    const output = w + 'x' + h, reduced = Math.ceil(w * 67 / 100) + 'x' + Math.ceil(h * 67 / 100)
    const x = Math.ceil(w / 2), y = Math.ceil(h / 2)
    const half = Math.min(x, y) >= 400 && x * y >= 800 * 450 && f.grid === x + 'x' + y
    if (previous && f.id !== previous.id + 1) problem(f, 'missing submission')
    if (f.display !== output || f.grid !== f.viewport || (f.grid !== output && f.grid !== reduced && !half))
      problem(f, 'wrong grid ' + [output, f.display, f.grid, f.viewport].join('/'))
    count++
    if (step?.action !== f.action) {
      step = { action: f.action, frames: 0, grids: {}, moves: 0, repeats: 0, peak: -1, first: previous ?? f }
      steps.push(step)
    }
    step.frames++
    step.last = f
    step.grids[f.grid] = (step.grids[f.grid] ?? 0) + 1
    if (previous && f.level !== previous.level) step.moves++

    // A hard cut, new camera or change of sample grid breaks correspondence.
    // Otherwise count only large reversals between two agreeing neighbours.
    const matches = p => p && p.band === f.band && p.camera === f.camera && p.display === f.display && p.grid === f.grid
    const aligned = matches(older) && matches(previous)
    const runs = new Uint8Array(width)
    const rgb = f.rgb = new Uint8Array(width * height * 3)
    let delta = 0, varied = false, jumps = 0, run = 0, block = false, i = 0
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const j = Math.floor((y + .5) * h / height) * stride + 4 * Math.floor((x + .5) * w / width)
      let gap = 0, drift = 0, clipped = true
      for (let c = 0; c < 3; c++, i++) {
        const value = rgb[i] = bytes[j + (bgra ? 2 - c : c)]
        if (value !== rgb[c]) varied = true
        if (previous) {
          const mid = previous.rgb[i], diff = Math.abs(mid - value)
          if (mid > 2 && mid < 253) clipped = false
          delta += diff
          gap = Math.max(gap, diff)
        }
        if (aligned) drift = Math.max(drift, Math.abs(older.rgb[i] - value))
      }
      const jump = aligned && gap > 72 && drift <= 12
      if (jump) jumps++
      // Search for an 8x8 clipped region at any offset, including edges.
      run = jump && clipped ? (x ? run + 1 : 1) : 0
      runs[x] = run >= 8 ? runs[x] + 1 : 0
      if (runs[x] >= 8) block = true
    }
    // A black sky with a few stars is valid, even if our grid missed them.
    if (!varied) {
      still = f
      for (let y = 0; y < h && !varied; y++) for (let j = y * stride; j < y * stride + w * 4; j += 4) {
        if (bytes[j] !== bytes[0] || bytes[j + 1] !== bytes[1] || bytes[j + 2] !== bytes[2]) { varied = true; break }
      }
      if (!varied) problem(f, 'uniform picture')
    }
    if (jumps > width * height / 4 || block) problem(previous, 'one-frame flash or clipped block')
    if (!previous || delta || previous.display !== f.display) still = f
    const repeats = f.id - still.id
    step.repeats = Math.max(step.repeats, repeats)
    if (repeats >= 4 && (f.clock - still.clock > .12 || Math.abs(f.level - still.level) > .04))
      problem(f, 'stale picture during motion')
    const change = delta / rgb.length
    if (change > step.peak) {
      step.peak = change
      step.before = previous ?? f
      step.after = f
    }
    older = previous
    previous = f
  }
  function picture({ rgb, ...metadata }) {
    return { ...metadata, pixels: btoa(String.fromCharCode(...rgb)) }
  }
  return { sample, report: () => ({ width, height, count, errors,
    steps: steps.map(({ first, before, after, last, ...s }) => ({
      ...s, pictures: [first, before, after, last].map(picture),
    })) }) }
}

// Attach after observeCanvas and before the first input. Copy after the
// final overlay in this task. Start mapping immediately but score in submit
// order, including the old/new grids on either side of a resize.
function record(pictures) {
  const canvas = document.querySelector('#space'), main = document.querySelector('main.sandbox')
  const device = canvas.getContext('webgpu').getConfiguration().device
  const pool = [], start = window.__canvasFrames.length
  let pending = Promise.resolve(), inFlight = 0, failure, viewport
  const grids = new WeakMap(), encoder = GPUCommandEncoder.prototype
  const begin = encoder.beginRenderPass, finish = encoder.finish, submit = GPUQueue.prototype.submit
  encoder.beginRenderPass = function (descriptor) {
    const pass = begin.call(this, descriptor)
    if (descriptor.label === 'Opaque' || descriptor.label === 'Opaque and transparent') {
      // The first viewport is the planetary surface draw. The attachment
      // itself remains at output size even when reconstruction is active.
      const set = pass.setViewport.bind(pass)
      pass.setViewport = (x, y, w, h, ...rest) => {
        if (!grids.has(this)) grids.set(this, x || y ? 'offset' : w + 'x' + h)
        set(x, y, w, h, ...rest)
      }
    }
    return pass
  }
  encoder.finish = function (...args) {
    const command = finish.apply(this, args)
    if (grids.has(this)) grids.set(command, grids.get(this))
    return command
  }
  GPUQueue.prototype.submit = function (buffers) {
    viewport = Array.isArray(buffers) ? grids.get(buffers.find(b => grids.has(b))) : undefined
    return submit.call(this, buffers)
  }
  const watch = {
    action: 'ready',
    async stop() {
      delete window.__recordFlightImage
      encoder.beginRenderPass = begin
      encoder.finish = finish
      GPUQueue.prototype.submit = submit
      const count = window.__canvasFrames.length - start
      await pending
      for (const b of pool) b.destroy()
      if (failure) throw failure
      const result = pictures.report()
      if (!count || result.count !== count) throw Error('Incomplete swap image series')
      return result
    },
  }
  window.__recordFlightImage = (image, grid) => {
    const { width: w, height: h, format } = image, d = main.dataset
    const f = { id: window.__canvasFrames.length, action: watch.action, w, h, grid, viewport,
      display: canvas.width + 'x' + canvas.height, level: +d.navigation, band: d.band, camera: d.camera,
      clock: +d.clock, status: d.status, fuel: +d.fuel, clearance: +d.clearance }
    viewport = undefined
    queueMicrotask(() => {
      if (failure) return
      let buffer
      try {
        if (!['rgba8unorm', 'bgra8unorm'].includes(format)) throw Error('Unsupported format ' + format)
        if (++inFlight > 10) throw Error('Readback backlog exceeded 10 images')
        const stride = Math.ceil(w / 64) * 256, size = stride * h
        buffer = pool.pop()
        if (!buffer || buffer.size < size) {
          buffer?.destroy()
          buffer = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
        }
        const copy = device.createCommandEncoder()
        copy.copyTextureToBuffer({ texture: image }, { buffer, bytesPerRow: stride }, [w, h])
        device.queue.submit([copy.finish()])
        const mapped = buffer.mapAsync(GPUMapMode.READ).catch(e => { failure ??= e })
        pending = Promise.all([pending, mapped]).then(() => {
          if (!failure) pictures.sample(f, new Uint8Array(buffer.getMappedRange()), stride, format === 'bgra8unorm')
        }).catch(e => { failure ??= e }).finally(() => {
          buffer.unmap()
          pool.push(buffer)
          inFlight--
        })
      } catch (e) { buffer?.destroy(); failure ??= e }
    })
  }
  return watch
}

async function controls(page, watch, mission) {
  async function settle() {
    const n = await page.evaluate(() => window.__canvasFrames.length)
    await page.waitForFunction(n => window.__canvasFrames.length >= n + 5, n)
  }
  const mark = action => watch.evaluate((w, name) => { w.action = name }, action)
  await settle()
  if (mission === 'dustport') {
    await mark('lift')
    await page.getByRole('button', { name: 'Lift off', exact: true }).click()
    await page.waitForFunction(() => {
      const d = document.querySelector('main.sandbox').dataset
      return +d.clock >= .6 && +d.clearance > 0
    }, null, { timeout: 90000 })
    return settle()
  }
  await mark('turn')
  const clock = await page.evaluate(() => +document.querySelector('main.sandbox').dataset.clock)
  await page.keyboard.down('Space')
  await page.keyboard.down('KeyD')
  try {
    await page.waitForFunction(t => +document.querySelector('main.sandbox').dataset.clock > t + .4 &&
      window.__flightCommands.some(c => c.turn === -1 && c.throttle > 0 && c.kind === 'tick' && c.next < window.__canvasFrames.length), clock)
  } finally {
    await page.keyboard.up('KeyD')
    await page.keyboard.up('Space')
  }
  await settle()
  for (const [name, [key, target]] of Object.entries(cameras)) {
    await mark(name)
    await page.keyboard.press(key)
    await page.waitForSelector('main[data-navigation="' + target.toFixed(4) + '"]')
    await settle()
  }
  const cdp = await page.context().newCDPSession(page)
  for (const [name, [width, height, deviceScaleFactor]] of Object.entries(displays)) {
    await mark(name)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false })
    await page.waitForFunction(([w, h, d]) => {
      const c = document.querySelector('#space')
      return c.width === w * d && c.height === h * d && devicePixelRatio === d
    }, [width, height, deviceScaleFactor])
    await settle()
  }
  await cdp.detach()
}

export function verifyTransitions(mission, { steps, width, height }) {
  const actions = mission === 'station' ? ['ready', 'turn', ...Object.keys(cameras), ...Object.keys(displays)] : ['ready', 'lift']
  assert.deepEqual(steps.map(s => s.action), actions, 'Missing active flight action')
  for (const step of steps) {
    const { action, pictures } = step, first = pictures[0], last = pictures.at(-1)
    assert(step.frames >= 5, 'Incomplete ' + action)
    const [w, h, dpr] = displays[action] ?? displays.desktop
    assert.equal(last.display, w * dpr + 'x' + h * dpr, 'Stale display after ' + action)
    if (action === 'ready') continue
    assert(!['Ended', 'Paused'].includes(last.status), 'Inactive during ' + action)
    if (action in displays) continue
    assert(last.clock > first.clock, 'Clock stopped during ' + action)
    const rgb = f => Buffer.from(f.pixels, 'base64')
    const change = imageDifference(rgb(first), rgb(last), width, height)
    step.changedOver16 = change.over16
    if (action in cameras) {
      const [, target, band] = cameras[action]
      assert.equal(last.level, target)
      assert.equal(last.band, band)
      assert(step.moves > 1 && change.over16 > .01, 'No visible camera transition at ' + action)
    } else {
      assert(first.fuel > last.fuel && change.meanAbsolute > 0, 'No visible burn during ' + action)
      if (action === 'lift') assert(first.clearance === 0 && last.clearance > 0, 'Failed to leave the stand')
    }
  }
}

async function flight(page, url, row) {
  const issue = e => row.errors.push(String(e).split('\n')[0].slice(0, 400))
  page.on('pageerror', issue)
  page.on('crash', () => issue('Page crash'))
  page.on('console', m => {
    if (m.type() === 'error' || /GPUValidationError|shader module is invalid|WebGPU device lost/i.test(m.text())) issue(m.text())
  })
  for (const hook of [observeCanvas, observeGPU, observeCommands]) await page.addInitScript(hook)
  await page.goto(url + '?' + row.query, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('.fault') ||
    document.querySelector('#space[data-state=ready]') && document.querySelector('main.sandbox .hud:not([inert])'),
  null, { timeout: 180000 })
  assert.deepEqual(await page.locator('.fault').allInnerTexts(), [])
  await page.locator('#space[data-graphics=webgpu][data-renderer=raysynapse]').waitFor()
  const main = page.locator('main.sandbox')
  assert.equal(await main.getAttribute('data-mission'), row.mission)
  if (row.mission === 'dustport') assert.equal(await main.getAttribute('data-stand'), 'P1')
  row.graphics = await page.evaluate(() => window.gpuProbe.info())
  assert(softwareWebGPU || row.graphics.software === false, 'Expected hardware WebGPU')
  const pictures = await page.evaluateHandle(transitionPictures)
  const watch = await pictures.evaluateHandle(record)
  try { await controls(page, watch, row.mission) }
  finally {
    row.sample = await watch.evaluate(w => w.stop())
    row.errors.push(...row.sample.errors)
  }
  verifyTransitions(row.mission, row.sample)
  assert.deepEqual(await page.locator('.fault').allInnerTexts(), [])
}

// Rows follow the action order in report.json. Keep both neighbours of
// the largest change, alongside the entry and exit for that action.
async function sheet(folder, row) {
  const { default: sharp } = await import('sharp')
  const { width, height, steps } = row.sample
  const tiles = steps.flatMap((s, y) => s.pictures.map((f, x) => {
    const input = Buffer.from(f.pixels, 'base64')
    delete f.pixels
    return { input, raw: { width, height, channels: 3 }, top: y * height, left: x * width }
  }))
  row.sheet = row.mission + '.png'
  await sharp({ create: { width: width * 4, height: height * steps.length, channels: 3, background: 'black' } })
    .composite(tiles).png().toFile(join(folder, row.sheet))
}

async function run({ dist = join(root, 'dist'), out = join(root, '../../.local/raysynapse-transitions') }) {
  const { chromium } = await import('playwright'), { preview } = await import('vite')
  const report = { assets: await assets(dist), results: [] }
  assert(report.assets.raysynapse, 'Build the RaySynapse release first')
  await mkdir(out, { recursive: true })
  const folder = await mkdtemp(join(out, 'flight-'))
  console.log('Transition evidence', folder)
  const server = await preview({ root, configFile: false, logLevel: 'error',
    build: { outDir: resolve(dist) }, preview: { host: '127.0.0.1', port: 0 } })
  let browser
  try {
    browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome',
      args: ['--mute-audio', '--disk-cache-size=10485760', ...webGPUArgs()] })
    report.browser = browser.version()
    const url = new URL('sandbox.html', server.resolvedUrls.local[0]).href
    for (const [mission, query] of [['station', routes.station], ['dustport', departure]]) {
      const row = { mission, query, errors: [] }
      const page = await browser.newPage({ viewport: desktop, deviceScaleFactor: 1, reducedMotion: 'no-preference' })
      try { await flight(page, url, row) }
      catch (e) { row.errors.push(String(e)) }
      finally { await page.close() }
      if (row.sample) await sheet(folder, row)
      report.results.push(row)
      await writeFile(join(folder, 'report.json'), JSON.stringify(report, null, 2) + '\n')
      console.log(mission, row.sample?.count ?? 0, 'submitted images', row.errors.length ? row.errors : 'ok')
      if (row.errors.length) process.exitCode = 1
    }
  } finally {
    await Promise.all([browser?.close(), server.close()])
  }
}

if (import.meta.main) {
  const str = { type: 'string' }
  const { values } = parseArgs({ options: { dist: str, out: str, help: { type: 'boolean' } } })
  if (values.help) console.log([
    'node scripts/raysynapse-transitions.mjs [--dist dist] [--out DIR]',
    'Check real production WebGPU swap images in Chrome. Build first. No FPS measurements.',
    'Station turn, cockpit, chase, orbit and return, then midnight Dustport lift-off.',
    'Uses 1280x720 DPR 1 and resizes the live station view to 1013x577 at DPR 2 and 1 before returning.',
    'Each image sheet shows entry, largest change (two frames), and exit per action.',
  ].join('\n'))
  else await run(values)
}
