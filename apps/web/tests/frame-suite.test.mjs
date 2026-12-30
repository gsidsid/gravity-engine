import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { frameCases } from '../scripts/frame-cases.mjs'
import { measurement, pair, runSuite } from '../scripts/frame-suite.mjs'
import { zoomPlan } from '../scripts/renderer-webgpu.mjs'
import { pathGrid } from '../src/sandbox/light/pathGrid.ts'

const jobs = frameCases()
const forest = jobs.find(j => j.id === 'low-forest')
const port = jobs.find(j => j.id === 'live-dustport')
const host = { cpu: 'Apple M1 (Virtual)', cores: 3, memory: 7 * 2 ** 30, browser: '159', load: [10] }
const device = () => ({ devices: [{ vendor: 'apple', fallback: false }], losses: [], errors: [] })

function replay() {
  const { speed, rate, seed, profile, steps, margin, site } = forest
  const path = Array.from({ length: steps + 1 }, (_, i) => ({ east: i * speed / rate, south: 0, up: 0, seconds: i / rate }))
  const zoomStops = zoomPlan(forest.zoom)
  const frames = [{ at: -1, ms: 100, frame: 0 }]
  const submissions = [{ t: 50, size: '300x150' }]
  for (const [i, at] of [0, 75, 150, 225, 300].entries()) {
    const zoomLeg = Math.min(3, i), level = zoomStops[zoomLeg].level
    const t = 100 + (i + 1) * 2000
    frames.push({ frame: i + 1, at, frameBeganMs: t - 20, ms: t - 10, fov: .73, level, zoomTarget: level,
      zoomLeg, distance: 50, width: 1280, internalHeight: 720, outputWidth: 1280, output: 720 })
    submissions.push({ t, size: '1280x720' })
  }
  return { site, host, path, frames, submissions, viewport: [1280, 720], baselineCpuPercent: 3, flightCpuPercent: 82,
    params: { speed, rate, seed, profile, steps, margin, zoomStops, cameraMode: 'chase', pixels: false, realtime: true, dpr: 1 },
    start: { backend: 'webgpu', mission: forest.mission }, device: device(),
    summary: { errors: [], canvas: { fps: 999 }, delivery: { problems: {} } } }
}

function launch() {
  return { duration: port.ms, host, results: [{ flight: port.site, errors: [], gpu: device(),
    start: { graphics: 'webgpu', mission: port.mission, output: [1280, 720] },
    loading: { times: { ready: 9876, whole: 10234 } }, reload: { ready: 3456 },
    animationCallbacks: { fps: 140 }, frames: { fps: 100 },
    sample: { setup: 'webgpu', submitted: 4, sizes: { '1280x720': 4 }, elapsed: 5000,
      intervals: [30, 45, 4000], begin: 1, end: 6, status: 'Flying' } }] }
}

test('counts canvas submissions inside the route and retains missed zoom and quality evidence', () => {
  const d = replay()
  const row = measurement(forest, d)
  assert.equal(row.status, 'measured')
  assert.equal(row.adapter, 'hardware')
  assert.equal(row.cadence.fps, .5)
  assert.equal(row.cadence.p95Ms, 2000)
  assert.equal(row.zoom.length, 4)
  assert.equal(row.host.cores, 3)
  assert.equal(row.speedMps, forest.speed)
  const traced = measurement(forest, { ...d, device: { ...d.device, uploads: { instrumented: true } } })
  assert.deepEqual(traced.warnings, ['instrumented upload trace'])
  assert.equal(traced.status, 'degraded')
  assert(pair(row, traced).excluded)
  assert.equal(measurement(forest, { ...d, diagnostic: { mode: 'gpu' } }).status, 'unqualified')
  d.frames[3].level = 1.85
  d.summary.delivery.problems['coarse terrain'] = { frames: 2 }
  const degraded = measurement(forest, d)
  assert.equal(degraded.status, 'degraded')
  assert.equal(degraded.zoom[2].reachedAt, null)
  assert.deepEqual(degraded.warnings, ['coarse terrain', 'zoom 3 close interrupted'])
  d.submissions.splice(2, 1)
  assert.equal(measurement(forest, d).status, 'unqualified')
})

test('live samples retain first load, reload, slow clock, actual submitted sizes and device loss', () => {
  const d = launch(), r = d.results[0]
  const row = measurement(port, d)
  assert.equal(row.status, 'measured')
  assert.equal(row.cadence.fps, .8)
  assert.equal(row.cadence.p95Ms, 4000)
  assert.equal(row.loading.whole, 10234)
  assert.equal(row.reload.ready, 3456)
  r.sample.sizes = { '640x360': 4 }
  r.sample.end = 3
  assert.equal(measurement(port, d).status, 'degraded')
  r.gpu.losses.push({ message: 'reset' })
  assert.equal(measurement(port, d).status, 'unqualified')
})

test('only a visible direct chart with completed draws qualifies for the separate UI check', () => {
  const all = frameCases({ suite: 'full' })
  const ship = all.find(j => j.id === 'live-raise')
  const chart = all.find(j => j.id === 'live-raise-plot')
  const d = launch(), r = d.results[0]
  r.start.mission = 'raise'
  r.flight = chart.site
  const { sample } = r
  Object.assign(sample, { submitted: 0, sizes: {}, intervals: [], start: 100,
    plot: { completed: [120, 155, 198], interrupted: false, size: [1280, 720] } })
  const checked = measurement(chart, d)
  assert.equal(checked.status, 'checked')
  assert.equal(checked.cadence, undefined)
  assert.equal(checked.plot.hz, .6)
  assert.equal(checked.plot.p95Ms, 43)
  assert.ok(pair(checked, checked).excluded)
  for (const update of [{ completed: [] }, { completed: [0, 150] }, { completed: [150, 150] },
    { completed: [150, 5101] }, { interrupted: true }, { size: [0, 0] }]) {
    const data = structuredClone(d)
    Object.assign(data.results[0].sample.plot, update)
    assert.equal(measurement(chart, data).status, 'unqualified')
  }
  sample.submitted = 1
  assert.equal(measurement(chart, d).status, 'unqualified')
  sample.submitted = 0
  r.flight = ship.site
  assert.equal(measurement(ship, d).status, 'unqualified')
  r.sample = launch().results[0].sample
  const row = measurement(ship, d)
  assert.equal(row.status, 'measured')
  assert.equal(row.cadence.fps, .8)
  assert.match(pair({ job: { id: 'live-raise', site: chart.site } }, row).excluded, /bFull11/)
})

test('pixel captures never qualify as timing and cannot reuse a timing recording', () => {
  const d = launch(), r = d.results[0]
  assert.equal(measurement(port, d, true).status, 'unqualified')
  delete r.sample
  r.pictures = { settled: {}, yaw7: {} }
  const row = measurement(port, d, true)
  assert.equal(row.status, 'captured')
  assert.equal(row.cadence, undefined)
  assert.equal(measurement(port, d).status, 'unqualified')
})

test('pairs exclude software, changed paths and CPU drift without adjusting FPS', () => {
  const a = measurement(forest, replay()), d = replay()
  const b = measurement(forest, d)
  assert.equal(pair(a, b).fpsPercent, 0)
  b.baselineCpuPercent = 25
  assert.match(pair(a, b).excluded, /CPU/)
  d.path[3].up++
  const rerouted = measurement(forest, d)
  assert.match(pair(a, rerouted).excluded, /different route, rerun the baseline/)
  assert.match(pair({ ...a, status: 'failed' }, rerouted).excluded, /rerun the baseline/)
  assert.equal(pair(rerouted, measurement(forest, d)).fpsPercent, 0)
  d.device.devices[0].fallback = true
  const software = measurement(forest, d)
  assert.equal(software.adapter, 'software')
  assert.match(pair(a, software).excluded, /hardware/)
  assert.equal(a.cadence.fps, .5)
})

test('a host sampler interruption disqualifies either side without rewriting the browser stall', () => {
  // Copper scope75c. Compact the intervening frames, retaining the measured
  // window, all independent CPU ticks, and the last two canvas submissions.
  const d = replay()
  const timings = [
    [20710.2, 20722.7, 20722.7], [20731, 20751.6, 20752.1], [23277.4, 23295.5, 23295.6],
    [24428.4, 24454.8, 24455.2], [26755.2, 26782.4, 26782.5], [35203, 35313.7, 35314.3],
  ]
  for (const [i, [frameBeganMs, ms, t]] of timings.entries()) {
    Object.assign(d.frames[i], { frameBeganMs, ms })
    d.submissions[i].t = t
  }
  d.flightCpuPercent = 39.2
  d.cpu = [20931.9, 21183.9, 21434.9, 21697.9, 21950.9, 22202.9, 22469.9, 22729.9,
    23012.9, 23287.9, 35029.9, 35282.9].map(ms => ({ ms }))
  const row = measurement(forest, d)
  assert.equal(row.status, 'degraded')
  assert.equal(row.cpuCoverage.samples, 12)
  assert.equal(row.cpuCoverage.fromMs, 23287.9)
  assert.deepEqual(row.warnings, ['CPU sampler gap of 11742 ms'])
  assert.equal(row.flightCpuPercent, 39.2)
  assert.equal(row.cadence.worstMs.toFixed(1), '8531.8')
  d.cpu = Array.from({ length: 59 }, (_, i) => ({ ms: 20731 + i * 250 }))
  const steady = measurement(forest, d)
  assert.equal(steady.status, 'measured')
  assert.equal(steady.cpuCoverage.status, 'covered')
  assert.deepEqual(row.cadence, steady.cadence)
  assert.deepEqual(row.zoom, steady.zoom)
  assert.equal(pair(steady, steady).fpsPercent, 0)
  assert.match(pair(row, steady).excluded, /CPU sampler gap in baseline$/)
  assert.match(pair(steady, row).excluded, /CPU sampler gap in candidate$/)
  assert.match(pair(row, row).excluded, /baseline and candidate/)
})

test('live flights check CPU samples inside the browser interval, excluding loading and serialization', () => {
  const report = launch()
  const [flight] = report.results
  flight.sample.start = 32000
  flight.cpu = Array.from({ length: 23 }, (_, i) => ({ ms: 31750 + i * 250 }))
  const full = measurement(port, report)
  assert.equal(full.cpuCoverage.status, 'covered')
  assert.equal(full.cpuCoverage.samples, 21)
  flight.cpu.splice(1, 4)
  const missing = measurement(port, report)
  assert.equal(missing.cpuCoverage.status, 'incomplete')
  assert.equal(missing.cpuCoverage.gapMs, 1000)
  assert.deepEqual(missing.cadence, full.cadence)
  assert.ok(pair(full, missing).excluded)
})

test('CPU sampler coverage includes measured edges and distinguishes an absent recording', () => {
  const d = replay()
  const legacy = measurement(forest, d)
  assert.equal(legacy.cpuCoverage.status, 'unavailable')
  assert.equal(measurement(port, launch()).cpuCoverage.status, 'unavailable')
  const start = d.frames[1].frameBeganMs, end = d.frames.at(-1).ms
  const ticks = Array.from({ length: 32 }, (_, i) => ({ ms: start + (i + 1) * 250 }))
  d.cpu = [{ ms: -5000 }, ...ticks, { ms: end + 5000 }]
  const row = measurement(forest, d)
  assert.equal(row.cpuCoverage.samples, ticks.length)
  assert.equal(row.cpuCoverage.gapMs, 250)
  assert.equal(pair(row, legacy).fpsPercent, 0)
  for (const cpu of [ticks.slice(3), ticks.slice(0, -3), [ticks[0]], []]) {
    const partial = measurement(forest, { ...d, cpu })
    assert.equal(partial.cpuCoverage.status, 'incomplete')
    assert.deepEqual(partial.cadence, row.cadence)
  }
})

test('serial jobs retain failures, resume only completed recordings, and refuse stale builds', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'frame-suite-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const fixture = join(dir, 'fixture'), dist = join(dir, 'dist'), out = join(dir, 'out')
  for (const path of [fixture, dist]) {
    mkdirSync(path)
    writeFileSync(join(path, 'sandbox.html'), path)
  }
  const opts = { fixture, dist, out, only: 'low-forest,live-dustport', suite: 'smoke', timeout: '35' }
  const calls = []
  const record = async (args, path, timeout) => {
    assert.equal(timeout, 35)
    calls.push(args[4])
    if (calls.length === 1) return 'Timeout after 35s'
    if (args[4] === dist) writeFileSync(join(path, 'measurements.json'), JSON.stringify(launch()))
    else {
      mkdirSync(join(path, 'case'))
      writeFileSync(join(path, 'case', 'frames.json'), JSON.stringify(replay()))
    }
  }
  const first = await runSuite(opts, record)
  assert.deepEqual(calls, [fixture, dist])
  assert.equal(first.results[forest.id].status, 'failed')
  assert.match(first.results[forest.id].errors[0], /Timeout/)
  const next = await runSuite({ ...opts, resume: true }, record)
  assert.deepEqual(calls, [fixture, dist, fixture])
  assert.equal(next.results[forest.id].status, 'measured')
  assert.notEqual(first.results[forest.id].directory, next.results[forest.id].directory)
  const saved = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'))
  assert.equal(saved.results[port.id].cadence.fps, .8)
  writeFileSync(join(fixture, 'sandbox.html'), 'changed')
  await assert.rejects(runSuite({ ...opts, resume: true }, record), /fresh/)
})

test('visual pacing cannot be used as a cadence test', async () => {
  await assert.rejects(runSuite({out:'unused', 'pace-visual':true}), /only with --visual/)
})

test('visual flight aligns the Halton cycle and catches a wrong sample between two full-size plates', () => {
  const job = frameCases({ visual: true }).find(j => j.id === forest.id)
  assert(job.args.includes('--align-phase') && !forest.args.includes('--align-phase'))
  const d = replay()
  Object.assign(d.params, { pixels: true, realtime: false, align: true })
  d.frames = Array.from({ length: job.steps + 2 }, (_, i) => {
    const { jx, jy } = pathGrid(i)
    const at = i - 1, sim = d.path[at]?.seconds ?? 0
    return { ...d.frames[1 + Math.min(3, Math.floor(i / 75))], frame: i, at, sim, animation: sim,
      phase: i % 32, film: 64 + i, jitter: [jx, jy] }
  })
  Object.assign(d.start, { count: 64, film: 64, jitter: d.frames[0].jitter })
  d.plates = job.args[job.args.indexOf('--plates') + 1].split(',').map(at => ({ at: +at, name: 'waypoint-' + at + '.png' }))
  const first = { rows: { 4: { tested: 12, short: 9 } },
    shortGroups: { '4:0:0': 2, '4:0:1': 3, '4:1:0': 1, '4:1:1': 2, '4:2:1': 1 },
    splits: {
      '4:0:0': { target: true, visited: 4, sent: 1, queued: 1 },
      '4:0:1': { target: true, visited: 4, queued: 1 },
      '4:1:0': { target: false, balanced: true },
      '4:1:1': { target: true, visited: 0, range: 500, radius: 300 },
    } }
  d.frames[0].grid = first // preflight
  d.frames[1].grid = first
  d.frames[2].grid = { rows: { 4: { tested: 8, short: 2 } } }
  const row = measurement(job, d, true)
  assert.equal(row.status, 'captured')
  assert.deepEqual(row.terrain, { measured: 2, unavailable: job.steps - 1,
    metres: { 4: { tested: 20, short: 11,
      reasons: { unknown: 3, inFlight: 2, queued: 3, balancing: 1, adaptive: 2 } } } })
  d.terrainError = { sampled: 10, unknown: 1, over1: 0 }
  d.summary.delivery.problems = { 'visible coarse terrain': { frames: 2 } }
  const graded = measurement(job,d,true)
  assert.deepEqual(graded.terrain.displacement,d.terrainError)
  assert.equal(graded.status,'degraded')
  const paced = { ...job, args: [...job.args, '--pace-visual'] }
  assert.match(measurement(paced,d,true).errors[0], /pace mode/)
  d.params.paceVisual = true
  for (const f of d.frames) f.frameBeganMs = 400 + 1000*f.sim + (f.at === 111 ? 6 : 0)
  const capture = measurement(paced,d,true)
  assert.deepEqual(capture.visualTiming,{elapsedMs:10000,lateMs:6})
  assert.equal(capture.cadence,undefined)
  assert.deepEqual(capture.warnings,graded.warnings)
  d.frames[40].frameBeganMs -= 8
  assert.match(measurement(paced,d,true).errors[0], /visual pace at waypoint 39/)
  delete d.frames[40].frameBeganMs
  assert.match(measurement(paced,d,true).errors[0], /visual pace at waypoint 39/)
  delete d.params.paceVisual
  d.terrainError.sampled--
  assert.match(measurement(job,d,true).errors[0], /Missing terrain displacement/)
  delete d.terrainError
  d.start.count++
  assert.match(measurement(job, d, true).errors[0], /starting sample/)
  d.start.count--
  d.frames[13].jitter = d.frames[14].jitter
  assert.match(measurement(job, d, true).errors[0], /drift at frame 13/)
})
