// From apps/web after a production build, run node scripts/flight-controls.mjs --help.
// Exercise the ordinary launcher and flight controls. RAF measures callback delivery.
import { observeCanvas, webGPUArgs } from './gpu-observer.mjs'
import { installGpuProfile } from './flight-gpu-profile.mjs'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const route = '?start=air&at=49.0764,-13.6179,135&heading=150&weather=35&time=12:45'
const usage = [
  'Hold Space and turn once via the normal sandbox controls.',
  'node scripts/flight-controls.mjs --dist dist --out artifacts/flight-controls \\',
  "  --query '" + route + "' \\",
  '  --seconds 25 --turn right --turn-ms 450 --width 1920 --height 1080 --dpr 1',
  'Try --turn left or --turn none and --turn-at SECONDS (default one third through).',
  'Add --profile for a main-thread V8 profile. Each run gets a fresh directory.',
  'Add --response to match trusted keyboard events, pilot steps, replies and WebGPU canvas submissions.',
].join('\n')
// Observe the adapter actually chosen for flight. Requesting a second
// adapter after launch could report a different device on a dual-GPU host.
// This function is serialized by Playwright before game scripts run.
export function observeGPU() {
  const state = window.__flightGPU = { devices: [], losses: [], errors: [], logicalCPUs: navigator.hardwareConcurrency }
  if (!navigator.gpu || typeof GPUAdapter === 'undefined') return
  const request = GPUAdapter.prototype.requestDevice
  GPUAdapter.prototype.requestDevice = async function (...args) {
    const device = await request.apply(this, args)
    const info = this.info ?? device.adapterInfo ?? {}
    // GPUSupportedFeatures is a set. Iteration order can differ across
    // identical requests in the same browser and would invalidate pairs.
    state.devices.push({
      vendor: info.vendor, architecture: info.architecture, description: info.description,
      device: info.device, fallback: info.isFallbackAdapter, features: [...device.features].sort(),
    })
    device.addEventListener('uncapturederror', e => {
      if (state.errors.length < 20) state.errors.push(e.error.message)
    })
    void device.lost.then(e => {
      if (e.reason !== 'destroyed') state.losses.push({
        t: performance.now(), type: 'webgpudevicelost', visible: document.visibilityState, message: e.message,
      })
    })
    return device
  }
}

const text = { type: 'string' }, flag = { type: 'boolean' }

export function options(args) {
  const { values: o } = parseArgs({ args, options: {
    dist: text, out: text, query: text, width: text, height: text, dpr: text,
    seconds: text, turn: text, 'turn-at': text, 'turn-ms': text, profile: flag, response: flag, help: flag,
  } })
  if (o.help) return
  const query = o.query ?? route
  const url = new URLSearchParams(query)
  const keys = ['start', 'at', 'heading', 'time', 'weather', 'day', 'stand']
  assert(query.startsWith('?') && !query.includes('#') && [...url.keys()].every(k =>
    keys.includes(k) && url.getAll(k).length === 1), 'Supply an ordinary air launch query')
  const { setup, problem } = launchParameters(query)
  assert(!problem && setup.start === 'air' && url.has('time') && url.has('heading'),
    problem || 'Set start=air, at, heading and local time')
  const width = +(o.width ?? 1920), height = +(o.height ?? 1080), dpr = +(o.dpr ?? 1)
  const seconds = +(o.seconds ?? 25), turn = o.turn ?? 'right'
  const turnAt = +(o['turn-at'] ?? seconds / 3), turnMs = +(o['turn-ms'] ?? 450)
  assert(Number.isInteger(width) && width >= 256 && Number.isInteger(height) && height >= 144 &&
    dpr >= 0.5 && dpr <= 4 && width * height * dpr ** 2 <= 3840 * 2160, 'Check viewport and DPR')
  assert(seconds >= 1 && seconds <= 300 && ['left', 'right', 'none'].includes(turn) &&
    turnAt >= 0 && turnMs > 0 && turnAt + turnMs / 1000 <= seconds, 'Check duration and turn')
  return {
    dist: resolve(root, o.dist ?? 'dist'), out: resolve(root, o.out ?? 'artifacts/flight-controls'),
    query, width, height, dpr, seconds, turnAt, turnMs, profile: !!o.profile, response: !!o.response,
    key: turn === 'none' ? null : turn === 'left' ? 'KeyA' : 'KeyD',
    expect: {
      start: 'air', globe: 'true', at: setup.place.join(','), heading: String(setup.heading),
      seed: String(setup.seed), noon: String(setup.noon), weather: setup.weather?.toString(),
    },
  }
}

// Serialized only for --response. The flight simulator accepts one step
// at a time. A landing notice can arrive before the step's actual reply.
export function observeCommands() {
  const commands = window.__flightCommands = []
  const send = Worker.prototype.postMessage, pending = new WeakMap()
  function reply({ data }) {
    const row = pending.get(this)
    if (!row || data?.kind === 'landing') return
    pending.set(this, null)
    row.reply = performance.now()
    row.kind = data?.kind
    row.next = window.__canvasFrames.length
  }
  Worker.prototype.postMessage = function (request, ...rest) {
    if (request?.kind !== 'pilot' || !(request.dt > 0)) return send.call(this, request, ...rest)
    if (!pending.has(this)) this.addEventListener('message', reply, true)
    const row = { at: performance.now(), turn: request.axes[1], throttle: request.throttle }
    send.call(this, request, ...rest)
    if (pending.get(this)) row.overlap = true
    pending.set(this, row)
    commands.push(row)
  }
}

// Direct launches reach their first interaction without the launcher's
// earlier audio gesture. Separate keypad handling from queue or worker delay.
function observeOpening() {
  const opening = window.__flightOpening = { audio: [] }
  if (PerformanceObserver.supportedEntryTypes.includes('first-input')) {
    new PerformanceObserver(list => {
      opening.firstInput = list.getEntries()[0].toJSON()
    }).observe({ type: 'first-input', buffered: true })
  }
  if (!window.AudioContext) return
  const contexts = new WeakMap()
  window.AudioContext = class extends AudioContext {
    constructor(...args) {
      const start = performance.now()
      super(...args)
      const row = { start, created: performance.now() }
      contexts.set(this, row)
      opening.audio.push(row)
    }
    resume() {
      const row = contexts.get(this)
      row.resume ??= performance.now()
      const result = super.resume()
      row.resumed ??= performance.now()
      return result
    }
  }
}

// The tick updates the view synchronously. Its next canvas submission is
// the first picture that could use it, not a physical display timestamp.
function responseDelays(keys, commands, canvas, problems) {
  if (commands.some(row => row.overlap)) problems.push('Overlapping pilot requests')
  return keys.map(({ key, type, t, command, timeStamp, trusted }, index) => {
    const down = type === 'keydown'
    const valid = row => key === 'Space' ? (down ? row.throttle > 0 : row.throttle === 0) :
      row.turn === (down ? (key === 'KeyA' ? 1 : -1) : 0)
    const next = keys.slice(index + 1).find(k => k.key === key)
    const row = commands.slice(command, next?.command).find(valid)
    const submitted = canvas[row?.next]?.t
    if (!trusted || !Number.isInteger(command) || command < 0 || row?.kind !== 'tick' ||
        !(t >= timeStamp && row.at >= t && row.reply >= row.at && submitted >= row.reply)) {
      problems.push('Missing pilot request, tick or submitted canvas for ' + key + ' ' + type)
      return { key, type, missing: true }
    }
    return { key, type, dispatchMs: t - timeStamp, requestMs: row.at - t,
      workerMs: row.reply - row.at, renderMs: submitted - row.reply,
      handlerToSubmitMs: submitted - t, eventToSubmitMs: submitted - timeStamp }
  })
}

// A pilot step can hold up the simulation even while the renderer keeps
// submitting pictures of the previous state. Include every request issued
// while Space was held, even one that returned after the key was released.
// Both timestamps are on the page, so these include message delivery.
function pilotTimings(keys, commands, problems) {
  const start = keys[0], end = keys.at(-1)
  const a = start?.command, b = end?.command
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b <= a || b > commands.length) {
    problems.push('Missing pilot timing interval')
    return
  }
  const held = commands.slice(a, b)
  if (held.some(({ at, kind, reply }) => kind !== 'tick' || !Number.isFinite(reply) ||
    !(at >= start.t && at <= end.t && reply >= at))) {
    problems.push('Incomplete pilot reply while holding thrust')
    return
  }
  const waits = held.map(row => row.reply - row.at)
  const sorted = waits.toSorted((x, y) => x - y)
  const peak = sorted.at(-1)
  return {
    count: waits.length, firstMs: waits[0], p95Ms: sorted[Math.ceil(.95 * waits.length) - 1],
    worstMs: peak, worstAtMs: held[waits.indexOf(peak)].at - start.t,
    over50Ms: waits.filter(ms => ms > 50).length,
  }
}

// Observe public UI state without changing the animation clock.
function observe() {
  const events = [], frames = [], samples = [], slow = []
  const now = () => performance.now()
  function sample() {
    const { clock, status, clearance, visibility, throttle, burn, attitude, fuel } =
      document.querySelector('main.sandbox').dataset
    const { state, renderSize, scenery, terrain } = document.querySelector('#space').dataset
    samples.push({ t: now(), clock, status, clearance, visibility, throttle, burn, attitude, fuel,
      state, renderSize, scenery, terrain })
  }
  let raf = 0, last = 0
  function frame() {
    const t = now()
    frames.push(t)
    if (t - last >= 250) { sample(); last = t }
    raf = requestAnimationFrame(frame)
  }
  function record(e) {
    events.push({ t: now(), timeStamp: e.timeStamp, command: window.__flightCommands?.length,
      type: e.type, key: e.code, trusted: e.isTrusted, visible: document.visibilityState })
    if (!e.type.startsWith('key') || e.repeat) return
    sample()
    if (e.code !== 'Space') return
    if (e.type === 'keydown') raf = requestAnimationFrame(frame)
    else {
      cancelAnimationFrame(raf)
      if (window.__flightCommands) window.__flightRelease = window.__flightCommands.length
    }
  }
  const types = ['keydown', 'keyup', 'visibilitychange']
  for (const name of types) window.addEventListener(name, record, true)
  const collect = list => { for (const entry of list) slow.push(entry.toJSON()) }
  const observer = PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')
    ? new PerformanceObserver(list => collect(list.getEntries())) : null
  observer?.observe({ type: 'long-animation-frame' })
  return () => {
    cancelAnimationFrame(raf)
    for (const name of types) window.removeEventListener(name, record, true)
    if (observer) collect(observer.takeRecords())
    observer?.disconnect()
    const start = samples[0]?.t, end = samples.at(-1)?.t
    const gpu = window.__flightGPU
    if (window.__commandTrace) gpu.trace = window.__commandTrace
    events.push(...gpu.losses)
    return { events, frames, samples, gpu, loafSupported: !!observer,
      commands: window.__flightCommands, canvas: window.__canvasFrames,
      opening: window.__flightOpening,
      loading: window.__flightOpening && slow.filter(e => e.startTime + e.duration <= start),
      slow: slow.filter(e => e.startTime + e.duration > start && e.startTime < end) }
  }
}

export function report({ config, ready, events, samples, frames, slow, loafSupported, errors, commands, canvas }) {
  const problems = [...errors]
  const keys = events.filter(e => e.type.startsWith('key'))
  const expected = ['Space', ...(config.key ? [config.key] : [])]
  const sequence = [...expected.map(k => 'keydown' + k), ...expected.reverse().map(k => 'keyup' + k)]
  if (keys.length !== sequence.length || keys.some((e, i) => !e.trusted || e.type + e.key !== sequence[i]))
    problems.push('Missing or unexpected keyboard events')
  const [down, up] = keys.filter(e => e.key === config.key)
  const turn = down && up ? {
    heldMs: up.t - down.t,
    callbacks: frames.filter(t => t >= down.t && t < up.t).length,
    attitudeChanged: new Set(samples.filter(s => s.t >= down.t).map(s => s.attitude)).size > 1,
  } : null
  if (turn && (!turn.callbacks || !turn.attitudeChanged))
    problems.push('No observed turn. Increase --turn-ms for slow devices')
  const hidden = ready.visible !== 'visible' || events.some(e => e.visible !== 'visible')
  const losses = events.filter(e => e.type === 'webgpudevicelost').length
  if (hidden) problems.push('Page hidden during the run')
  if (losses) problems.push('WebGPU device lost')
  const first = samples[0], last = samples.at(-1)
  const elapsedMs = last?.t - first?.t, clockSeconds = last?.clock - first?.clock
  if (!(elapsedMs > 0 && clockSeconds > 0 && samples.some(s => +s.burn > 0)))
    problems.push('No observed forward burn and advancing clock')
  if (samples.some(s => s.status === 'Ended')) problems.push('Flight ended before release')
  if (frames.length < 2) problems.push('Insufficient RAF callbacks')
  const gaps = frames.slice(1).map((t,i) => t - frames[i]).sort((a,b) => a-b)
  const quantile = q => gaps[Math.ceil(q * gaps.length) - 1] ?? null
  const scripts = slow.flatMap(e => e.scripts ?? []).sort((a,b) => b.duration - a.duration)
  const response = config.response ? responseDelays(keys, commands ?? [], canvas ?? [], problems) : undefined
  const pilot = config.response ? pilotTimings(keys, commands ?? [], problems) : undefined
  return {
    problems, hidden, losses, turn, elapsedMs, clockSeconds, response, pilot,
    clockRate: elapsedMs > 0 ? 1000 * clockSeconds / elapsedMs : null,
    rafCallbacks: frames.length, rafPerSecond: elapsedMs > 0 ? 1000 * frames.length / elapsedMs : null,
    waitForFirstMs: frames.length ? frames[0] - first.t : null,
    waitAfterLastMs: frames.length ? last.t - frames.at(-1) : null,
    gapsMs: { p50: quantile(.5), p95: quantile(.95), p99: quantile(.99), max: quantile(1),
      over50: gaps.filter(n => n > 50).length, over100: gaps.filter(n => n > 100).length },
    longAnimationFrames: loafSupported ? slow.length : null, slowestScripts: scripts.slice(0, 8),
    note: config.response
      ? 'RAF counts callbacks. Response ends at the first submitted canvas after the matching pilot tick. Verify presentation separately.'
      : 'RAF counts callback delivery. Verify presentation and visual completeness separately.',
  }
}

async function fly(config) {
  const { chromium } = await import('playwright')
  const { preview } = await import('vite')
  await mkdir(config.out, { recursive: true })
  const dir = await mkdtemp(join(config.out, 'flight-'))
  const save = (file, data) => writeFile(join(dir, file), JSON.stringify(data, null, 2))
  console.log('Flight evidence', dir)
  const data = { config, errors: [] }
  let browser, observer, server
  try {
    server = await preview({ configFile: false, root, logLevel: 'error',
      build: { outDir: config.dist }, preview: { host: '127.0.0.1', port: 0 } })
    browser = await chromium.launch({ channel: process.env.GRAVITY_BROWSER || 'chromium',
      args: webGPUArgs() })
    const page = await browser.newPage({ viewport: { width: config.width, height: config.height },
      deviceScaleFactor: config.dpr })
    await page.addInitScript(observeGPU)
    if (config.response) {
      await page.addInitScript(observeCanvas)
      await page.addInitScript(observeCommands)
      await page.addInitScript(observeOpening)
    }
    if (process.env.GRAVITY_GPU_TRACE === 'timeline') await page.addInitScript(installGpuProfile, 'timeline')
    page.on('pageerror', e => data.errors.push(e.message))
    const session = await page.context().newCDPSession(page)
    await session.send('Performance.enable', { timeDomain: 'threadTicks' })
    const metrics = async () => Object.fromEntries((await session.send('Performance.getMetrics'))
      .metrics.filter(m => m.name.endsWith('Duration') || m.name === 'ThreadTime').map(m => [m.name, m.value]))
    data.url = 'http://127.0.0.1:' + server.httpServer.address().port + '/sandbox.html' + config.query
    data.chrome = browser.version()
    await page.goto(data.url, { waitUntil: 'domcontentloaded' })
    observer = await page.evaluateHandle(observe)
    await page.waitForFunction(() => document.querySelector('#space[data-state=ready]') &&
      document.querySelector('main.sandbox .hud:not([inert])'), null, { timeout: 240000, polling: 200 })
    const ready = data.ready = await page.evaluate(() => {
      const canvas = document.querySelector('#space'), stats = window.__flightGPU
      const adapter = stats.devices.at(-1)
      const gpu = adapter && [adapter.vendor, adapter.architecture, adapter.description].filter(Boolean).join(' ')
      return { ms: performance.now(), dpr: devicePixelRatio, visible: document.visibilityState,
        gpu, adapter, logicalCPUs: stats.logicalCPUs, size: [canvas.width, canvas.height],
        state: { ...document.querySelector('main.sandbox').dataset }, scene: { ...canvas.dataset } }
    })
    assert.equal(ready.scene.graphics, 'webgpu')
    assert(ready.adapter, 'No WebGPU device was observed')
    for (const [field, value] of Object.entries(config.expect))
      assert.equal(ready.state[field], value, 'Unexpected launch ' + field)
    assert(Math.abs(ready.dpr - config.dpr) < 1e-5, 'Unexpected device pixel ratio')
    if (config.profile) {
      await session.send('Profiler.enable')
      await session.send('Profiler.start')
    }
    const before = await metrics()
    await page.keyboard.down('Space')
    const start = performance.now()
    if (config.key) {
      await wait(Math.max(0, config.turnAt * 1000 - (performance.now() - start)))
      await page.keyboard.down(config.key)
      await wait(config.turnMs)
      await page.keyboard.up(config.key)
    }
    await wait(Math.max(0, config.seconds * 1000 - (performance.now() - start)))
    await page.keyboard.up('Space')
    const after = await metrics()
    data.threadSeconds = Object.fromEntries(Object.keys(before).map(k => [k, after[k] - before[k]]))
    const profile = config.profile && await session.send('Profiler.stop')
    // The last release ends the RAF sample. Allow its asynchronous pilot
    // reply to reach the next canvas without extending that timed sample.
    if (config.response) await page.waitForFunction(() =>
      window.__flightRelease != null && window.__flightCommands.slice(window.__flightRelease).some(row =>
        row.throttle === 0 && row.next < window.__canvasFrames.length),
      null, { polling: 50, timeout: 5000 }).catch(error => data.errors.push(error.message))
    Object.assign(data, await observer.evaluate(stop => stop()))
    data.errors.push(...data.gpu.errors)
    observer = null
    if (profile) await save('main.cpuprofile', profile.profile)
    const summary = report(data)
    await save('summary.json', summary)
    console.log(ready.gpu, summary.rafCallbacks, 'RAF callbacks over', summary.elapsedMs, 'ms',
      summary.clockSeconds, 'simulation seconds', summary.note)
    if (summary.response) console.table(summary.response)
    if (summary.problems.length) { console.error(summary.problems); process.exitCode = 1 }
  } catch (error) {
    data.errors.push(String(error))
    if (observer) Object.assign(data, await observer.evaluate(stop => stop()).catch(() => ({})))
    throw error
  } finally {
    await Promise.all([save('flight.json', data), browser?.close(), server?.close()])
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = options(process.argv.slice(2))
  if (config) await fly(config)
  else console.log(usage)
}
