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
  assert.match(pair(a, measurement(forest, d)).excluded, /route/)
  d.device.devices[0].fallback = true
  const software = measurement(forest, d)
  assert.equal(software.adapter, 'software')
  assert.match(pair(a, software).excluded, /hardware/)
  assert.equal(a.cadence.fps, .5)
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
  d.start.count++
  assert.match(measurement(job, d, true).errors[0], /starting sample/)
  d.start.count--
  d.frames[13].jitter = d.frames[14].jitter
  assert.match(measurement(job, d, true).errors[0], /drift at frame 13/)
})
