// Run against production builds. No readbacks, screenshots or queue waits while flying.
// npm run test:raysynapse -- --smoke
// node scripts/raysynapse-play.mjs --baseline ../../.local/control --repeat 2 --out ../../.local/play
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { observeCanvas, observeGPU, softwareWebGPU, webGPUArgs } from './gpu-observer.mjs'
import { observeCommands, report as controls } from './flight-controls.mjs'
import { pairs, pageFor } from './raysynapse-play-report.mjs'
import { pixelChanges, readPictures } from './raysynapse-stability.mjs'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'
import { frameRateSetting } from '../src/sandbox/renderer/presentation.ts'

const root = resolve(import.meta.dirname, '..')
export const routes = {
  station: 'flight=station',
  forest: 'flight=forest',
  dune: 'flight=dune',
  dustport: 'flight=dustport&stand=C4',
  ocean: 'start=air&at=-0.8,1.88,500&heading=278&time=09:00&weather=100',
  snowport: 'start=air&at=-71.1587,-144.3314,370&day=78&time=12:00&weather=90',
  night: 'flight=dustport&stand=C4&time=00:00&weather=0',
  entry: 'flight=entry',
  orbit: 'start=orbit&at=49.0764,-13.6179,200000&time=17:00',
  meadow: 'flight=meadow',
  marsh: 'flight=marsh',
  alpine: 'flight=alpine',
  spaceport: 'flight=spaceport',
  tanker: 'flight=spaceport&follow=tanker',
  ice: 'flight=ice',
  badlands: 'flight=badlands',
  cockpit: 'flight=station&camera=cockpit',
}

export function options(args) {
  const str = { type: 'string' }, flag = { type: 'boolean' }
  const { values: o } = parseArgs({ args, options: {
    dist: str, baseline: str, 'previous-release': str, out: str, scenes: str, repeat: str, width: str, height: str, dpr: str,
    seconds: str, warm: str, 'min-fps': str, 'max-p95': str, smoke: flag, checks: flag, 'checks-only': flag, stability: flag,
    'prefer-frame-rate': flag,
  } })
  const viewport = { width: +(o.width ?? 1280), height: +(o.height ?? 720) }
  const dpr = +(o.dpr ?? 1), repeat = +(o.repeat ?? 1), warm = +(o.warm ?? 2)
  const seconds = +(o.seconds ?? (o.smoke ? 2 : 8))
  const minFps = +(o['min-fps'] ?? 0), maxP95 = o['max-p95'] && +o['max-p95']
  // The island approach prepares the land shaders over open water,
  // before any live grass plot is available to bind its storage.
  const scenes = o.scenes?.split(',') ?? (o.smoke ? ['station', 'forest', 'dustport', 'ocean'] : Object.keys(routes))
  assert(scenes.every(name => Object.hasOwn(routes, name)) && new Set(scenes).size === scenes.length,
    'Choose comma-separated scenes from ' + Object.keys(routes).join(','))
  assert(Object.values(viewport).every(n => Number.isSafeInteger(n) && n > 0) && dpr >= .5 && dpr <= 4 &&
    viewport.width * viewport.height * dpr ** 2 <= 3840 * 2160, 'Check viewport and DPR')
  assert(Number.isSafeInteger(repeat) && repeat > 0 && warm >= 0 && warm <= 60 && seconds >= 1 && seconds <= 300,
    'Check repeat count, warmup and sample duration')
  assert(Number.isFinite(minFps) && minFps >= 0 && (maxP95 === undefined || Number.isFinite(maxP95) && maxP95 > 0))
  assert(!(o.baseline && o['previous-release']), 'Select one comparison')
  const reference = o.baseline ?? o['previous-release']
  assert(!o['checks-only'] || !(o.scenes || reference || o.repeat || o['min-fps'] || o['max-p95'] || o['prefer-frame-rate']),
    'Use --checks to combine checks and timing')
  return { dist: resolve(o.dist ?? join(root, 'dist')), baseline: reference && resolve(reference), out: o.out,
    run: { scenes: o['checks-only'] ? [] : scenes, repeat, viewport, dpr, seconds, warm, minFps, maxP95, stability: !!o.stability,
      wholeReleases: !!o['previous-release'], preferRate: !!o['prefer-frame-rate'],
      checks: !!(o.smoke || o.checks || o['checks-only']) } }
}

// Include both boundaries. A stall on pressing or releasing thrust belongs to the flight.
// Each picture counts once even when a later overlay uses the same swap texture.
export function cadence(frames, start, end) {
  const first = frames.findLastIndex(({ t }) => t <= start)
  const last = frames.findIndex(({ t }) => t > end)
  assert(start < end && first >= 0 && last > first + 1, 'Need a canvas submission before, during and after the sample')
  const sizes = {}, intervals = []
  for (let i = first + 1; i <= last; i++) {
    const { t, size } = frames[i], delta = t - frames[i - 1].t
    assert(Number.isFinite(delta) && delta >= 0, 'Canvas times must be monotonic')
    intervals.push(delta)
    sizes[size] = (sizes[size] ?? 0) + 1
  }
  const elapsedMs = frames[last].t - frames[first].t, n = intervals.length
  const sorted = intervals.toSorted((a, b) => a - b)
  const q = p => sorted[Math.ceil(n * p) - 1]
  const tail = sorted.slice(-Math.ceil(n * .01))
  return { submissions: n, elapsedMs, fps: 1000 * n / elapsedMs,
    low1Fps: 1000 * tail.length / tail.reduce((a, b) => a + b), p50Ms: q(.5), p95Ms: q(.95), p99Ms: q(.99),
    worstMs: q(1), over25Ms: intervals.filter(ms => ms > 25).length, over50Ms: intervals.filter(ms => ms > 50).length,
    sizes, intervalsMs: intervals.map(ms => +ms.toFixed(3)) }
}

// Observe submitted command buffers, not just encoded passes or canvas attributes.
// The camera's native stage also draws indexed navigation lights when visible.
function observeRenderer() {
  if (!navigator.gpu) return
  const stats = window.flightGraph = { devices: 0, outputs: 0, complete: 0, indices: 0 }
  const request = GPUAdapter.prototype.requestDevice
  GPUAdapter.prototype.requestDevice = async function (...args) {
    const device = await request.apply(this, args)
    stats.devices++
    return device
  }
  const masks = new WeakMap(), begin = GPUCommandEncoder.prototype.beginRenderPass
  GPUCommandEncoder.prototype.beginRenderPass = function (desc) {
    const pass = begin.call(this, desc)
    const bit = desc.label === 'Opaque and transparent' || desc.label === 'Opaque' ? 1 :
      desc.label === 'Temporal resolve' ? 2 : desc.label === 'Output' ? 4 : 0
    if (bit) masks.set(this, (masks.get(this) ?? 0) | bit)
    if (bit === 1) {
      const draw = pass.drawIndexed
      pass.drawIndexed = function (...args) {
        stats.indices += args[0] * (args[1] ?? 1)
        return draw.apply(this, args)
      }
    }
    return pass
  }
  const finish = GPUCommandEncoder.prototype.finish
  GPUCommandEncoder.prototype.finish = function (...args) {
    const buffer = finish.apply(this, args)
    if (masks.has(this)) masks.set(buffer, masks.get(this))
    return buffer
  }
  const submit = GPUQueue.prototype.submit
  GPUQueue.prototype.submit = function (buffers) {
    submit.call(this, buffers)
    if (Array.isArray(buffers)) for (const buffer of buffers) {
      const mask = masks.get(buffer)
      if (mask & 4) stats.outputs++
      if (mask === 7) stats.complete++
    }
  }
}

// Reuse the trusted-input and worker-response checks from flight-controls. Keep animation
// callbacks separate so a callback with no new submission never pads the measured FPS.
function watchInput() {
  const events = [], samples = [], frames = [], main = document.querySelector('main.sandbox')
  let frame, previous, noNewPicture = 0
  function tick() {
    const count = window.__canvasFrames.length
    if (count === previous) noNewPicture++
    previous = count
    frames.push(performance.now())
    frame = requestAnimationFrame(tick)
  }
  function record(e) {
    const t = performance.now()
    events.push({ type: e.type, key: e.code, timeStamp: e.timeStamp, t, trusted: e.isTrusted,
      command: window.__flightCommands.length, visible: document.visibilityState })
    const { clock, attitude, status, burn, fuel } = main.dataset
    samples.push({ t, clock, attitude, status, burn, fuel })
    if (e.code !== 'Space') return
    if (e.type === 'keydown') frame = requestAnimationFrame(tick)
    else {
      cancelAnimationFrame(frame)
      window.releaseCommand = window.__flightCommands.length
    }
  }
  const types = ['keydown', 'keyup', 'visibilitychange']
  for (const type of types) window.addEventListener(type, record, true)
  return () => {
    for (const type of types) window.removeEventListener(type, record, true)
    return { events, samples, frames, noNewPicture, canvas: window.__canvasFrames,
      commands: window.__flightCommands, graph: window.flightGraph }
  }
}

function state() {
  const canvas = document.querySelector('#space'), flight = document.querySelector('main.sandbox').dataset
  const { mission, stand, clock, fuel, start, at, view, navigation, status, weather, rain, snow, clearance } = flight
  return { mission, stand, clock, fuel, start, at, view, navigation, status, weather, rain, snow, clearance, follow: flight.follow,
    canvas: { ...canvas.dataset }, output: [canvas.width, canvas.height], graphics: window.gpuProbe.info(),
    graph: { ...window.flightGraph } }
}

const button = (page, name) => page.getByRole('button', { name, exact: true })

// Device restoration is asynchronous. Its status panel may still be on
// screen when the replacement adapter is released by the test. A real
// fault should end the wait immediately so ready() can report its text.
export function launchSettled(root = document) {
  const fault = root.querySelector('.fault')
  if (fault) return fault.getAttribute('role') !== 'status'
  return !!(root.querySelector('#space[data-state=ready]') && root.querySelector('main.sandbox .hud:not([inert])'))
}

async function ready(page) {
  await page.waitForFunction(launchSettled, undefined, { timeout: 180000, polling: 150 })
  const failure = await page.locator('.fault').allInnerTexts()
  assert(!failure.length, failure.join(' '))
  await page.waitForFunction(() => window.__canvasFrames.length > 1)
  const start = await page.evaluate(state)
  assert.equal(start.canvas.graphics, 'webgpu')
  assert(softwareWebGPU || start.graphics.software === false, 'Expected a confirmed hardware adapter')
  return start
}

function verifyGraph(graph, before, pictures) {
  const complete = graph.complete - before.complete
  assert(complete > 0 && complete === graph.outputs - before.outputs, 'Incomplete native camera, temporal or output passes')
  assert.equal(complete, pictures, 'Native graph and submitted flight canvas counts differ')
  assert.equal(graph.devices, before.devices, 'Device replaced unexpectedly')
}

async function photograph(page, path) {
  // A visible HUD could make a black renderer look busy. Hide siblings only for the proof.
  const jpeg = await page.screenshot({ path, quality: 95, type: 'jpeg', timeout: 12000,
    style: 'main.sandbox > :not(#space) { visibility: hidden !important }' })
  const { default: sharp } = await import('sharp')
  const { channels } = await sharp(jpeg).stats()
  assert(channels.some(c => c.stdev > 1), 'Flight picture is blank')
  return channels.map(c => ({ mean: c.mean, stdev: c.stdev }))
}

async function difference(before, after) {
  const { default: sharp } = await import('sharp')
  const [a, b] = await Promise.all([before, after].map(file =>
    sharp(file).resize(320, 180, { fit: 'fill' }).raw().toBuffer()))
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i])
  return sum / a.length
}

async function pause(page) {
  assert.notEqual(await page.locator('main.sandbox').getAttribute('data-status'), 'Ended', 'Flight ended before capture')
  if (await button(page, 'Pause flight').count()) await page.keyboard.press('KeyP')
  await button(page, 'Resume flight').waitFor()
  const n = await page.evaluate(() => window.__canvasFrames.length)
  await page.waitForFunction(min => window.__canvasFrames.length >= min, n + 12)
  return page.evaluate(state)
}

async function pilot(page, run, row) {
  const monitor = await page.evaluateHandle(watchInput)
  const begin = performance.now(), duration = run.seconds * 1000
  await page.keyboard.down('Space')
  await wait(duration / 3)
  await page.keyboard.down('KeyD')
  await wait(Math.min(450, duration / 4))
  await page.keyboard.up('KeyD')
  await wait(Math.max(0, duration - (performance.now() - begin)))
  await page.keyboard.up('Space')
  await page.waitForFunction(() => window.releaseCommand !== undefined &&
    window.__flightCommands.slice(window.releaseCommand).some(c => c.throttle === 0 && c.next < window.__canvasFrames.length),
  null, { timeout: 5000, polling: 40 }).catch(() => row.errors.push('No pilot release observed'))
  const data = await monitor.evaluate(stop => stop())
  await monitor.dispose()
  const first = data.samples[0], last = data.samples.at(-1)
  row.timing = cadence(data.canvas, first.t, last.t)
  const input = controls({ ...data, config: { key: 'KeyD', response: true }, ready: { visible: 'visible' }, slow: [], errors: [] })
  row.input = { heldMs: input.elapsedMs, turn: input.turn, clockRate: input.clockRate, response: input.response, pilot: input.pilot,
    raf: input.rafCallbacks, callbacksWithoutNewPicture: data.noNewPicture }
  row.errors.push(...input.problems)
  assert(+last.fuel < +first.fuel, 'Thrust did not consume fuel')
  return data
}

// A manual thrust or turn immediately abandons the roadside camera.
// Follow a real vehicle through the active fleet instead. Confirm that
// the flight clock moves and the camera keeps its subject throughout.
async function track(page, run, row) {
  assert.equal(row.paused.follow, 'tanker')
  await page.keyboard.press('KeyP')
  await button(page, 'Pause flight').waitFor()
  const { first, last, lost } = await page.evaluate(async ms => {
    const main = document.querySelector('main.sandbox')
    const sample = () => ({ clock: +main.dataset.clock, follow: main.dataset.follow, t: performance.now() })
    const first = sample()
    let lost = false
    const camera = new MutationObserver(changes => {
      if (main.dataset.follow !== first.follow || changes.some(c => c.oldValue !== first.follow)) lost = true
    })
    camera.observe(main, { attributeFilter: ['data-follow'], attributeOldValue: true })
    await new Promise(resolve => setTimeout(resolve, ms))
    camera.disconnect()
    return { first, last: sample(), lost }
  }, run.seconds * 1000)
  assert.equal(first.follow, 'tanker')
  assert.equal(last.follow, 'tanker')
  assert(!lost, 'Tracking camera lost its subject during the sample')
  assert(last.clock > first.clock, 'Fleet was paused')
  await page.waitForFunction(t => window.__canvasFrames.at(-1)?.t > t, last.t)
  const data = await page.evaluate(() => ({ canvas: window.__canvasFrames, graph: window.flightGraph }))
  row.timing = cadence(data.canvas, first.t, last.t)
  row.input = { follow: first.follow, clockRate: 1000 * (last.clock - first.clock) / (last.t - first.t) }
  return data
}

async function fly(page, url, run, row, out, native) {
  row.query = routes[row.scene]
  const { setup, problem } = launchParameters(row.query)
  assert(!problem, problem)
  const launch = performance.now()
  await page.goto(url + '?' + row.query, { waitUntil: 'domcontentloaded' })
  const start = row.start = await ready(page)
  row.readyMs = performance.now() - launch
  assert.equal(start.mission, setup.mission)
  assert.equal(start.stand, setup.stand)
  assert.equal(start.start, setup.start)
  if (setup.place) assert.equal(start.at, setup.place.join(','))
  assert.equal(start.weather, setup.weather?.toString())
  assert.equal(start.graph.devices, 1, 'Expected one shared device')
  assert.equal(start.canvas.renderer === 'raysynapse', native, 'Unexpected renderer')
  if (run.preferRate && row.build === 'candidate')
    assert.equal(start.canvas.outputMode, 'rate', 'Candidate did not load Prefer frame rate')
  else assert.notEqual(start.canvas.outputMode, 'rate', 'Unexpected frame rate preference')
  if (row.scene === 'cockpit') assert.equal(start.navigation, '1.0000')
  if (row.scene === 'ocean') assert(+start.rain > 0, 'Rain was not active')
  if (row.scene === 'snowport') assert(+start.snow > 0, 'Snow was not active')
  const id = row.build + '-' + row.scene + '-' + row.round
  row.paused = await pause(page)
  await photograph(page, join(out, id + '-start.jpg'))
  row.initialImage = id + '-start.jpg'
  if (run.stability) {
    // Let the native jitter order and material resolution settle. Take
    // the sample before inputs, then release it before the timed warmup.
    const count = await page.evaluate(() => window.__canvasFrames.length)
    await page.waitForFunction(n => window.__canvasFrames.length >= n + 80, count)
    const [w, h] = row.paused.output
    const n = Math.min(15, Math.max(3, Math.floor(96 * 1024 ** 2 / (Math.ceil(w / 64) * 256 * h))))
    const monitor = await page.evaluateHandle(pixelChanges)
    try { row.stability = await monitor.evaluate(readPictures, n) }
    finally { await monitor.dispose() }
    assert(row.stability.brightest > row.stability.darkest, 'Uniform canvas during stability check')
  }
  await wait(run.warm * 1000)
  const before = await page.evaluate(() => ({ ...window.flightGraph, count: window.__canvasFrames.length }))
  const data = row.scene === 'tanker' ? await track(page, run, row) : await pilot(page, run, row)
  const { timing } = row
  row.end = await pause(page)
  row.channels = await photograph(page, join(out, id + '.jpg'))
  row.image = id + '.jpg'
  row.motionDifference = await difference(join(out, row.initialImage), join(out, row.image))
  assert(row.motionDifference > 0, 'No picture change during the flight')
  if (row.scene === 'tanker') assert.equal(row.end.follow, 'tanker')
  assert.equal(row.end.canvas.state, 'ready')
  if (native) {
    verifyGraph(data.graph, before, data.canvas.length - before.count)
    if (row.scene === 'station') assert(data.graph.indices > before.indices, 'No native forward geometry')
  }
  if (row.build === 'candidate') {
    if (timing.fps < run.minFps) row.errors.push('Below --min-fps')
    if (run.maxP95 !== undefined && timing.p95Ms > run.maxP95) row.errors.push('Above --max-p95')
  }
}

async function expectFault(page, url, kind, row) {
  if (kind === 'unsupported') {
    await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  } else {
    // Reproduce a static host returning its app shell for a missing native binary.
    await page.route('**/assets/raysynapse-*.wasm*', route =>
      route.fulfill({ contentType: 'text/html', body: '<html></html>' }), { times: 1 })
  }
  await page.goto(url + '?' + routes.station, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#space[data-state=failed]', { timeout: 90000 })
  await button(page.locator('.fault'), 'Reload').waitFor()
  row.fault = (await page.locator('.fault').innerText()).replace(/http:\/\/127\.0\.0\.1:\d+\//g, '/')
  assert.match(row.fault, kind === 'unsupported' ? /WebGPU requires/i : /raysynapse.*wasm/i)
  assert.equal(await page.locator('.loading').count(), 0)
}

async function pictureAfter(page, before, count = 10) {
  await page.waitForFunction(target => window.flightGraph.complete >= target &&
    document.querySelector('#space[data-state=ready][data-renderer=raysynapse]'), before + count)
  return page.evaluate(state)
}

// Readback and destructive device-loss injection are deliberately outside timing.
async function exercise(page, url, row, out) {
  await expectFault(page, url, 'wasm', row)
  await button(page.locator('.fault'), 'Reload').click()
  const start = row.start = await ready(page)
  assert.equal(start.canvas.renderer, 'raysynapse')
  if (start.status !== 'Paused') await button(page, 'Pause flight').click()
  await button(page, 'Resume flight').waitFor()
  const initial = page.viewportSize()
  await page.setViewportSize({ width: 953, height: 537 })
  await page.waitForFunction(old => document.querySelector('#space').width !== old, start.output[0])
  row.resized = await pictureAfter(page, (await page.evaluate(state)).graph.complete)
  await photograph(page, join(out, 'tracking.jpg'))
  // A real drag must move a paused camera even though the worker state stays fixed.
  await page.mouse.move(478, 247)
  await page.mouse.down()
  await page.mouse.move(632, 318, { steps: 18 })
  await page.mouse.up()
  const moved = await pictureAfter(page, (await page.evaluate(state)).graph.complete, 12)
  assert.equal(moved.clock, row.resized.clock)
  await photograph(page, join(out, 'turned.jpg'))
  row.dragDifference = await difference(join(out, 'tracking.jpg'), join(out, 'turned.jpg'))
  assert(row.dragDifference > 1, 'No visible camera response to dragging')
  await page.keyboard.press('KeyF')
  await button(page, 'Cockpit').click()
  await page.waitForSelector('main[data-navigation="1.0000"]')
  const paused = row.cockpit = await pictureAfter(page, (await page.evaluate(state)).graph.complete, 20)
  await photograph(page, join(out, 'cockpit.jpg'))
  await page.evaluate(() => window.gpuProbe.interrupt())
  await page.waitForSelector('#space[data-state=lost]')
  await page.evaluate(() => window.gpuProbe.resume())
  await ready(page)
  const restored = row.restored = await pictureAfter(page, (await page.evaluate(state)).graph.complete, 20)
  assert.equal(restored.graph.devices, 2)
  for (const field of ['mission', 'clock', 'fuel', 'navigation', 'status', 'output'])
    assert.deepEqual(restored[field], paused[field], 'Lost ' + field + ' during device recovery')
  await photograph(page, join(out, 'restored.jpg'))
  row.restoreDifference = await difference(join(out, 'cockpit.jpg'), join(out, 'restored.jpg'))
  // Allow star shimmer, small blinkers and the temporal filter to restart. The paused
  // layout and light must still agree to within 3% of full scale, averaged over RGB.
  assert(row.restoreDifference < .03 * 255, 'Recovered cockpit image changed substantially')
  await page.setViewportSize(initial)
  await page.waitForFunction(old => document.querySelector('#space').width === old, start.output[0])
  row.views = {}
  for (const [key, selector] of [['v', 'main[data-direct-plot] .path-sequence'], ['m', 'main[data-navigation="4.0000"]'],
    ['3', '.yard'], ['4', '.record'], ['1', 'main[data-view=flight]']]) {
    await page.keyboard.press(key)
    await page.waitForSelector(selector)
    // The expanded planner intentionally suspends the 3D view and presents the plot directly.
    row.views[key] = key === 'v' ? await page.evaluate(state) :
      await pictureAfter(page, (await page.evaluate(state)).graph.complete, 3)
  }
  await page.keyboard.press('F2')
  const world = page.getByRole('dialog', { name: 'World' })
  await world.getByLabel('Destination').selectOption('copper-terminal')
  await button(world, 'Landed').click()
  await world.getByLabel('Stand').selectOption('P1')
  await world.getByLabel('Local time').fill('00:00')
  await world.getByLabel('Weather', { exact: true }).press('Home')
  await button(world, 'Jump to location').click()
  await page.waitForSelector('main[data-start=landed][data-stand=P1][data-mission=dustport]')
  const landed = row.landed = await ready(page)
  assert.equal(landed.weather, '0')
  assert.equal(landed.clearance, '0.000')
  await photograph(page, join(out, 'berth.jpg'))
  await button(page, 'Lift off').click()
  await page.waitForFunction(fuel => {
    const s = document.querySelector('main.sandbox').dataset
    return +s.fuel < +fuel && +s.clearance > 0 && +s.clock > 0 && s.status !== 'Ended'
  }, landed.fuel, { timeout: 90000 })
  row.liftoff = await pictureAfter(page, (await page.evaluate(state)).graph.complete)
  await photograph(page, join(out, 'liftoff.jpg'))
}

const hash = bytes => createHash('sha256').update(bytes).digest('hex')

// Workers share chunks with the client build. Changing, for example, the
// packing of a tree can move a dependency without changing the flight entry.
// Keep the original hash and the actual references alongside the comparison.
export function workerEntry(source) {
  const imports = []
  const body = source.replace(/\b(?:from\s*"|import\(`)(\.\/[\w.-]+)-([\w-]{8})\.js(?=["`])/g, (match, path, stamp) => {
    imports.push(path + '-' + stamp + '.js')
    return match.replace('-' + stamp + '.js', '.js')
  })
  return { code: hash(body), imports }
}

export async function assets(dist) {
  const paths = await readdir(join(dist, 'assets'))
  const result = {}
  for (const name of ['gravity_bg', 'flight.worker', 'sandbox', 'raysynapse']) {
    const ext = name === 'sandbox' || name === 'flight.worker' ? '.js' : '.wasm'
    const file = paths.find(f => f.startsWith(name + '-') && f.endsWith(ext))
    assert(file || name === 'raysynapse', 'Missing production asset ' + name)
    if (file) {
      const bytes = await readFile(join(dist, 'assets', file))
      result[name] = hash(bytes)
      if (name === 'flight.worker') result.entry = workerEntry(bytes.toString())
    }
  }
  return result
}

export function schedule({ scenes, repeat }, compare) {
  const plan = []
  for (let round = 1; round <= repeat; round++) {
    for (const [i, scene] of scenes.entries()) {
      const pair = compare ? ['baseline', 'candidate'] : ['candidate']
      if ((round + i) % 2 === 0) pair.reverse()
      for (const build of pair) plan.push({ round, scene, build })
    }
  }
  return plan
}

export function compareAssets({ baseline: a, candidate: b }, { wholeReleases }) {
  if (wholeReleases) {
    const changes = []
    if (a.gravity_bg !== b.gravity_bg) changes.push('simulation Wasm')
    if (a.entry.code !== b.entry.code) changes.push('flight worker code')
    else if (a['flight.worker'] !== b['flight.worker']) changes.push('worker imports')
    return 'Whole release comparison. Differences include gameplay, assets and rendering.' +
      (changes.length ? ' Changed ' + changes.join(' and ') + '.' : '')
  }
  assert.equal(a.gravity_bg, b.gravity_bg, 'Comparison requires the same simulation Wasm')
  assert.equal(a.entry.code, b.entry.code, 'Comparison requires the same flight worker entry code')
  if (a['flight.worker'] !== b['flight.worker'])
    return 'Simulation Wasm and worker entry code match. Shared dependency builds differ. See the asset hashes in report.json.'
}

async function play({ dist, baseline, out, run }) {
  const { chromium } = await import('playwright'), { preview } = await import('vite')
  const folder = resolve(out ?? join(root, '../../.local/raysynapse-play'))
  await mkdir(folder, { recursive: true })
  const dir = await mkdtemp(join(folder, 'flight-'))
  console.log('Flight evidence', dir)
  const report = { run, softwareRequested: softwareWebGPU, assets: { candidate: await assets(dist) }, results: [],
    metrics: 'Submitted distinct flight canvas images across the timed window. The tanker route tracks a service vehicle. Other routes apply thrust and turn. ' +
      'No OS scanout or pixel equality is inferred. 1% low is the reciprocal mean of the slowest 1% of intervals.' }
  assert(report.assets.candidate.raysynapse, 'Build the RaySynapse candidate before testing')
  if (run.preferRate) report.metrics += ' Candidate flights use Prefer frame rate.' +
    (baseline ? ' Baseline flights use the default detail setting.' : '')
  if (run.stability) report.metrics += ' Paused spikes count pixels at least 12/255 brighter or darker than both adjacent pictures, including rain, wind and other effects. Readbacks precede the timed warmup.'
  if (baseline) {
    report.assets.baseline = await assets(baseline)
    const note = compareAssets(report.assets, run)
    if (note) {
      report.metrics += ' ' + note
      console.log(note)
    }
  }
  const servers = {}, plan = schedule(run, !!baseline)
  if (run.checks) plan.push({ build: 'candidate', check: 'unsupported' }, { build: 'candidate', check: 'exercise' })
  let browser
  try {
    for (const [build, outDir] of Object.entries({ candidate: dist, baseline })) {
      if (outDir) servers[build] = await preview({ root, configFile: false, logLevel: 'error',
        build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
    }
    browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER ?? 'chrome',
      args: ['--mute-audio', '--disk-cache-size=10485760', ...webGPUArgs()] })
    report.browser = browser.version()
    for (const item of plan) {
      const row = { ...item, errors: [] }
      const url = new URL('sandbox.html', servers[row.build].resolvedUrls.local[0]).href
      const page = await browser.newPage({ viewport: row.check ? { width: 1280, height: 720 } : run.viewport,
        deviceScaleFactor: row.check ? 2 : run.dpr })
      const problem = error => {
        const message = String(error).split('\n')[0].replace(/(?:file:\/\/)?\/Users\/[^:]+/g, '[local file]')
          .replace(/http:\/\/127\.0\.0\.1:\d+\//g, '/').slice(0, 600)
        if (!row.errors.includes(message) && row.errors.length < 12) row.errors.push(message)
      }
      try {
        page.setDefaultTimeout(30000)
        page.on('pageerror', problem)
        page.on('crash', () => problem('Browser page crashed'))
        page.on('console', m => {
          if (m.type() === 'error' || /GPUValidationError|shader module is invalid|WebGPU device lost/i.test(m.text()))
            problem(m.text())
        })
        page.on('request', r => {
          if (/glslang|twgsl/i.test(r.url())) problem('Unexpected shader compiler request')
        })
        for (const probe of [observeGPU, observeCanvas, observeRenderer, observeCommands]) await page.addInitScript(probe)
        if (run.preferRate && row.build === 'candidate' && row.scene)
          await page.addInitScript(key => localStorage.setItem(key, '1'), frameRateSetting)
        if (row.check === 'unsupported') await expectFault(page, url, row.check, row)
        else if (row.check) await exercise(page, url, row, dir)
        else await fly(page, url, run, row, dir, !!report.assets[row.build].raysynapse)
      } catch (error) {
        problem(error)
        await page.screenshot({ path: join(dir, 'issue-' + report.results.length + '.jpg'),
          quality: 85, timeout: 5000 }).catch(() => {})
      } finally {
        await page.close().catch(problem)
        report.results.push(row)
        if (baseline) report.comparisons = pairs(report.results)
          .filter(pair => pair.delta).map(({ scene, round, delta }) => ({ scene, round, delta }))
        await writeFile(join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n')
        await writeFile(join(dir, 'index.html'), pageFor(report))
      }
      const time = row.timing
      console.log(row.build, row.check ?? row.scene, row.round ?? '',
        time ? [time.fps.toFixed(1), 'FPS', time.p95Ms.toFixed(1), 'ms p95', time.low1Fps.toFixed(1), '1% low'].join(' ') : '',
        row.errors.length ? row.errors : 'ok')
      if (row.errors.length) process.exitCode = 1
    }
  } finally {
    await Promise.all([browser?.close(), ...Object.values(servers).map(s => s.close())])
  }
}

if (import.meta.main) {
  if (process.argv.includes('--help')) console.log([
    'Run a production build via loopback in Chromium, defaulting to Chrome.',
    'node scripts/raysynapse-play.mjs [--dist dist] [--out DIR] [--baseline MATCHED_DIST | --previous-release OLD_DIST]',
    '  [--seconds 8] [--warm 2] [--repeat 1] [--width 1280 --height 720 --dpr 1]',
    '  [--scenes station,forest] [--min-fps N] [--max-p95 MS] [--checks] [--stability]',
    '  [--prefer-frame-rate] enables the frame rate preference in candidate flights only.',
    'Use --smoke for four short flights plus recovery and travel. Use --checks-only to skip timing.',
    'Use --baseline to isolate rendering. Use --previous-release to also measure changes to the simulation.',
    'The default run measures all scenes, without the recovery checks.',
    'Choose scenes from ' + Object.keys(routes).join(', '),
  ].join('\n'))
  else await play(options(process.argv.slice(2)))
}
